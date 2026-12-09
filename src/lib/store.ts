import { useEffect, useState } from 'react';
import { supabase } from './supabase';

export type Variant = { id: string; label: string; pack_size: string | null; price: number | null; mrp: number | null; inventory: number | null };
export type Product = {
  id: string; name: string; description: string | null; availability: string;
  ingredients: string | null; allergens: string | null; precautions: string | null;
  product_variants: Variant[];
  product_images: { image_url: string; alt_text: string | null }[];
  nutrition_facts: { nutrient: string; amount: string; serving_note: string | null }[];
  reviews: { id: string; customer_name: string; rating: number; review_text: string }[];
};
export type Policy = { policy_key: string; title: string; body: string };
export type Commerce = { enabled: boolean; seller: string; shipping_amount: number; states: string[] };
export type Contact = { email?: string; phone?: string; whatsapp?: string; hours?: string; facebook?: string; instagram?: string; linkedin?: string };
export type CartLine = { id: string; quantity: number };

export const money = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
export const attribution = () => {
  if (localStorage.getItem('inj-consent') !== 'yes') return {};
  const query = new URLSearchParams(window.location.search);
  const keys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid'];
  const current = Object.fromEntries(keys.flatMap((key) => query.has(key) ? [[key, query.get(key)!.slice(0, 200)]] : []));
  if (Object.keys(current).length) sessionStorage.setItem('inj-attribution', JSON.stringify(current));
  return JSON.parse(sessionStorage.getItem('inj-attribution') ?? '{}');
};

export async function requestStore<T>(body: object): Promise<T> {
  if (!supabase) throw new Error('The store is currently unavailable.');
  const { data, error } = await supabase.functions.invoke('store', { body });
  if (error) {
    const response = error.context instanceof Response ? await error.context.json().catch(() => null) : null;
    throw new Error(response?.error ?? 'The store is currently unavailable. Please try again.');
  }
  return data as T;
}

export function useStore() {
  const [product, setProduct] = useState<Product | null>(null);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void Promise.all([
      supabase.from('products').select('id,name,description,availability,ingredients,allergens,precautions,product_variants(id,label,pack_size,price,mrp,inventory),product_images(image_url,alt_text),nutrition_facts(nutrient,amount,serving_note),reviews(id,customer_name,rating,review_text)')
        .eq('slug', 'inj-calcium-booster').eq('is_published', true)
        .eq('product_variants.is_published', true).eq('product_images.is_published', true).eq('nutrition_facts.is_published', true)
        .eq('reviews.is_published', true).eq('reviews.is_verified_purchase', true).limit(12, { referencedTable: 'reviews' })
        .order('sort_order', { referencedTable: 'product_images' }).maybeSingle(),
      supabase.from('site_settings').select('setting_key,setting_value').eq('is_public', true),
      supabase.from('legal_policies').select('policy_key,title,body').eq('is_published', true).order('title'),
    ]).then(([catalogue, config, legal]) => {
      if (!active) return;
      setProduct(catalogue.data);
      setPolicies(legal.data ?? []);
      setSettings(Object.fromEntries((config.data ?? []).map(({ setting_key, setting_value }) => [setting_key, setting_value])));
    });
    return () => { active = false; };
  }, []);
  return { product, policies, settings };
}

