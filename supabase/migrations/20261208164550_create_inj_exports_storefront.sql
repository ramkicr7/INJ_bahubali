/*
# Create INJ EXPORTS storefront foundation

1. New Tables
- `profiles` stores authenticated account roles for future admin access.
- `products` stores public product content, pricing, availability, ingredients, allergens, precautions, and publication state.
- `product_variants` stores configurable pack sizes and bundle pricing.
- `product_images` stores approved product media references.
- `nutrition_facts` stores nutrition values with a publication flag and source note.
- `orders` stores customer checkout records and order lifecycle status.
- `order_items` stores the products and prices captured at checkout.
- `payments` stores provider references and verified payment state.
- `customer_addresses` stores delivery details attached to an order.
- `coupons` stores administrator-controlled discount codes.
- `business_enquiries` stores hospital, pharmacy, distributor, and wholesaler leads.
- `reviews` stores customer feedback pending administrator moderation.
- `translations` stores reviewed multilingual content.
- `site_settings` stores configurable public business and commerce settings.
- `legal_policies` stores publication-controlled legal pages.

2. Security
- RLS is enabled on every table.
- Public visitors can read only published public content.
- Public visitors can submit a business enquiry but cannot read or change enquiries.
- Orders, payments, addresses, reviews, translations, and settings are restricted to authenticated administrators or server-side service role access.
- Administrator checks use a security-definer helper with a fixed search path.
- Grants are limited to the operations required by each public or authenticated flow.

3. Important Notes
- Prices, inventory, product claims, nutrition, legal text, and registrations remain unpublished until an administrator verifies them.
- Payment creation and verification must be performed by a server-side payment function before an order is marked paid.
- Customer order records are not exposed to the public browser role.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  role text NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  mrp numeric(12,2),
  selling_price numeric(12,2),
  currency text NOT NULL DEFAULT 'INR',
  inventory integer,
  availability text NOT NULL DEFAULT 'enquiry' CHECK (availability IN ('available', 'out_of_stock', 'enquiry')),
  ingredients text,
  allergens text,
  precautions text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  label text NOT NULL,
  pack_size text,
  price numeric(12,2),
  mrp numeric(12,2),
  inventory integer,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  alt_text text,
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nutrition_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  nutrient text NOT NULL,
  amount text NOT NULL,
  serving_note text,
  source_note text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_email text,
  customer_phone text NOT NULL,
  notes text,
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  shipping_amount numeric(12,2) NOT NULL DEFAULT 0,
  discount_amount numeric(12,2) NOT NULL DEFAULT 0,
  total_amount numeric(12,2) NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'INR',
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'authorized', 'paid', 'failed', 'refunded')),
  order_status text NOT NULL DEFAULT 'pending' CHECK (order_status IN ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  variant_label text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL DEFAULT 0,
  line_total numeric(12,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'razorpay',
  provider_order_id text,
  provider_payment_id text,
  signature_verified boolean NOT NULL DEFAULT false,
  amount numeric(12,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'authorized', 'captured', 'failed', 'refunded')),
  webhook_event_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  house_or_flat text NOT NULL,
  street_address text NOT NULL,
  area text,
  city text NOT NULL,
  state text NOT NULL,
  pin_code text NOT NULL,
  country text NOT NULL DEFAULT 'India',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('fixed', 'percentage')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value >= 0),
  max_uses integer,
  used_count integer NOT NULL DEFAULT 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.business_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  organization_name text NOT NULL,
  category text NOT NULL CHECK (category IN ('hospital', 'pharmacy', 'distributor', 'wholesaler')),
  phone text NOT NULL,
  email text,
  city_state text NOT NULL,
  expected_quantity text,
  additional_requirements text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'closed')),
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text text NOT NULL,
  customer_photo_url text,
  is_verified_purchase boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  language_code text NOT NULL,
  content_key text NOT NULL,
  content_value text NOT NULL,
  review_status text NOT NULL DEFAULT 'draft' CHECK (review_status IN ('draft', 'reviewed', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (language_code, content_key)
);

CREATE TABLE IF NOT EXISTS public.site_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text NOT NULL UNIQUE,
  setting_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_public boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.legal_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS product_variants_product_id_idx ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS product_images_product_id_idx ON public.product_images(product_id);
CREATE INDEX IF NOT EXISTS nutrition_facts_product_id_idx ON public.nutrition_facts(product_id);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS payments_order_id_idx ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS business_enquiries_status_idx ON public.business_enquiries(status);
CREATE INDEX IF NOT EXISTS reviews_product_id_idx ON public.reviews(product_id);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_policies ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.products, public.product_variants, public.product_images, public.nutrition_facts, public.reviews, public.site_settings, public.legal_policies TO anon, authenticated;
GRANT INSERT ON public.business_enquiries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles, public.products, public.product_variants, public.product_images, public.nutrition_facts, public.orders, public.order_items, public.payments, public.customer_addresses, public.coupons, public.business_enquiries, public.reviews, public.translations, public.site_settings, public.legal_policies TO authenticated;
GRANT ALL ON public.products, public.product_variants, public.product_images, public.nutrition_facts, public.orders, public.order_items, public.payments, public.customer_addresses, public.coupons, public.business_enquiries, public.reviews, public.translations, public.site_settings, public.legal_policies TO service_role;

DROP POLICY IF EXISTS "Public can read published products" ON public.products;
CREATE POLICY "Public can read published products" ON public.products FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
CREATE POLICY "Admins can insert products" ON public.products FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update products" ON public.products;
CREATE POLICY "Admins can update products" ON public.products FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published variants" ON public.product_variants;
CREATE POLICY "Public can read published variants" ON public.product_variants FOR SELECT TO anon, authenticated USING ((is_published = true AND EXISTS (SELECT 1 FROM public.products WHERE products.id = product_variants.product_id AND products.is_published = true)) OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert variants" ON public.product_variants;
CREATE POLICY "Admins can insert variants" ON public.product_variants FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update variants" ON public.product_variants;
CREATE POLICY "Admins can update variants" ON public.product_variants FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published images" ON public.product_images;
CREATE POLICY "Public can read published images" ON public.product_images FOR SELECT TO anon, authenticated USING ((is_published = true AND EXISTS (SELECT 1 FROM public.products WHERE products.id = product_images.product_id AND products.is_published = true)) OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert images" ON public.product_images;
CREATE POLICY "Admins can insert images" ON public.product_images FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update images" ON public.product_images;
CREATE POLICY "Admins can update images" ON public.product_images FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published nutrition" ON public.nutrition_facts;
CREATE POLICY "Public can read published nutrition" ON public.nutrition_facts FOR SELECT TO anon, authenticated USING ((is_published = true AND EXISTS (SELECT 1 FROM public.products WHERE products.id = nutrition_facts.product_id AND products.is_published = true)) OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert nutrition" ON public.nutrition_facts;
CREATE POLICY "Admins can insert nutrition" ON public.nutrition_facts FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update nutrition" ON public.nutrition_facts;
CREATE POLICY "Admins can update nutrition" ON public.nutrition_facts FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Visitors can submit business enquiries" ON public.business_enquiries;
CREATE POLICY "Visitors can submit business enquiries" ON public.business_enquiries FOR INSERT TO anon, authenticated WITH CHECK (char_length(full_name) BETWEEN 2 AND 120 AND char_length(organization_name) BETWEEN 2 AND 160 AND char_length(phone) BETWEEN 7 AND 30);
DROP POLICY IF EXISTS "Admins can read enquiries" ON public.business_enquiries;
CREATE POLICY "Admins can read enquiries" ON public.business_enquiries FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can update enquiries" ON public.business_enquiries;
CREATE POLICY "Admins can update enquiries" ON public.business_enquiries FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published reviews" ON public.reviews;
CREATE POLICY "Public can read published reviews" ON public.reviews FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert reviews" ON public.reviews;
CREATE POLICY "Admins can insert reviews" ON public.reviews FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update reviews" ON public.reviews;
CREATE POLICY "Admins can update reviews" ON public.reviews FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read public settings" ON public.site_settings;
CREATE POLICY "Public can read public settings" ON public.site_settings FOR SELECT TO anon, authenticated USING (is_public = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert settings" ON public.site_settings;
CREATE POLICY "Admins can insert settings" ON public.site_settings FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update settings" ON public.site_settings;
CREATE POLICY "Admins can update settings" ON public.site_settings FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Public can read published legal policies" ON public.legal_policies;
CREATE POLICY "Public can read published legal policies" ON public.legal_policies FOR SELECT TO anon, authenticated USING (is_published = true OR public.is_admin());
DROP POLICY IF EXISTS "Admins can insert legal policies" ON public.legal_policies;
CREATE POLICY "Admins can insert legal policies" ON public.legal_policies FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update legal policies" ON public.legal_policies;
CREATE POLICY "Admins can update legal policies" ON public.legal_policies FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can read profiles" ON public.profiles;
CREATE POLICY "Admins can read profiles" ON public.profiles FOR SELECT TO authenticated USING (public.is_admin() OR id = auth.uid());
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid() OR public.is_admin()) WITH CHECK (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admins can read orders" ON public.orders;
CREATE POLICY "Admins can read orders" ON public.orders FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert orders" ON public.orders;
CREATE POLICY "Admins can insert orders" ON public.orders FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
CREATE POLICY "Admins can update orders" ON public.orders FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can read order items" ON public.order_items;
CREATE POLICY "Admins can read order items" ON public.order_items FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert order items" ON public.order_items;
CREATE POLICY "Admins can insert order items" ON public.order_items FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can read payments" ON public.payments;
CREATE POLICY "Admins can read payments" ON public.payments FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert payments" ON public.payments;
CREATE POLICY "Admins can insert payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can read customer addresses" ON public.customer_addresses;
CREATE POLICY "Admins can read customer addresses" ON public.customer_addresses FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert customer addresses" ON public.customer_addresses;
CREATE POLICY "Admins can insert customer addresses" ON public.customer_addresses FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can read coupons" ON public.coupons;
CREATE POLICY "Admins can read coupons" ON public.coupons FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert coupons" ON public.coupons;
CREATE POLICY "Admins can insert coupons" ON public.coupons FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update coupons" ON public.coupons;
CREATE POLICY "Admins can update coupons" ON public.coupons FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can read translations" ON public.translations;
CREATE POLICY "Admins can read translations" ON public.translations FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins can insert translations" ON public.translations;
CREATE POLICY "Admins can insert translations" ON public.translations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins can update translations" ON public.translations;
CREATE POLICY "Admins can update translations" ON public.translations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
