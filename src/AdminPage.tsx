import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, BarChart3, Check, ClipboardList, LockKeyhole, LogOut, Package, RefreshCw, ShieldCheck, Users, X } from 'lucide-react';
import AdminManager from './AdminManager';
import { supabase } from '@/lib/supabase';

type AdminCounts = {
  products: number;
  orders: number;
  enquiries: number;
  reviews: number;
};

type AdminPageProps = {
  onBack: () => void;
};

const emptyCounts: AdminCounts = { products: 0, orders: 0, enquiries: 0, reviews: 0 };

export default function AdminPage({ onBack }: AdminPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sessionReady, setSessionReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [counts, setCounts] = useState<AdminCounts>(emptyCounts);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCounts = useCallback(async () => {
    if (!supabase) return;
    const [products, orders, enquiries, reviews] = await Promise.all([
      supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_published', true),
      supabase.from('orders').select('id', { count: 'exact', head: true }),
      supabase.from('business_enquiries').select('id', { count: 'exact', head: true }),
      supabase.from('reviews').select('id', { count: 'exact', head: true }),
    ]);
    if ([products.error, orders.error, enquiries.error, reviews.error].some(Boolean)) {
      setError('Some dashboard totals could not be loaded.');
      return;
    }
    setCounts({ products: products.count ?? 0, orders: orders.count ?? 0, enquiries: enquiries.count ?? 0, reviews: reviews.count ?? 0 });
  }, []);

  const resolveSession = useCallback(async (nextSession: { user: { id: string } } | null) => {
    if (!supabase) return;
    setIsSignedIn(Boolean(nextSession));
    if (!nextSession) {
      setIsAdmin(false);
      setLoading(false);
      setSessionReady(true);
      return;
    }

    const { data, error: profileError } = await supabase.from('profiles').select('role').eq('id', nextSession.user.id).maybeSingle();
    if (profileError) {
      setError('We could not confirm this account’s administrator access.');
      setIsAdmin(false);
    } else {
      setIsAdmin(data?.role === 'admin');
      if (data?.role === 'admin') await loadCounts();
    }
    setLoading(false);
    setSessionReady(true);
  }, [loadCounts]);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      setSessionReady(true);
      return;
    }

    let active = true;
    const loadSession = async () => {
      const { data } = await client.auth.getSession();
      if (!active) return;
      await resolveSession(data.session);
    };

    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      window.setTimeout(() => {
        if (!active) return;
        void resolveSession(nextSession);
      }, 0);
    });

    void loadSession();
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [resolveSession]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!supabase) return;
    setError('');
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) setError('The email or password could not be verified.');
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  if (!sessionReady || loading) return <AdminShell onBack={onBack}><div className="admin-loading"><RefreshCw size={22} className="spin" /> Loading secure workspace</div></AdminShell>;

  if (!supabase) return <AdminShell onBack={onBack}><div className="admin-message"><LockKeyhole size={28} /><h1>Admin access is not connected yet.</h1><p>Connect the secure workspace before publishing product data, pricing, or customer records.</p></div></AdminShell>;

  if (!isSignedIn) return <AdminShell onBack={onBack}><div className="admin-login"><div className="admin-login-mark"><ShieldCheck size={23} /></div><span className="admin-kicker">INJ EXPORTS · PRIVATE WORKSPACE</span><h1>Welcome back.</h1><p>Sign in with a provisioned administrator account to manage verified storefront information.</p><form onSubmit={signIn}><label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Password<input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>{error && <div className="admin-error"><X size={14} />{error}</div>}<button className="button button-dark" type="submit">Sign in securely <LockKeyhole size={16} /></button></form><button className="admin-back" onClick={onBack}><ArrowLeft size={15} /> Return to storefront</button></div></AdminShell>;

  if (!isAdmin) return <AdminShell onBack={onBack}><div className="admin-message"><LockKeyhole size={28} /><h1>Access is restricted.</h1><p>This account is signed in, but it has not been granted administrator access.</p><button className="button button-dark" onClick={signOut}>Sign out <LogOut size={15} /></button></div></AdminShell>;

  return <AdminShell onBack={onBack}><div className="admin-dashboard"><header className="admin-dashboard-header"><div><span className="admin-kicker">INJ EXPORTS · ADMIN</span><h1>Control the verified story.</h1><p>Publish only the product, nutrition, pricing and policy information that has been approved.</p></div><div className="admin-header-actions"><button className="admin-back" onClick={onBack}><ArrowLeft size={15} /> Storefront</button><button className="admin-signout" onClick={signOut}><LogOut size={15} /> Sign out</button></div></header><div className="admin-status"><Check size={15} /> Secure administrator session active <span>·</span> Public claims remain unpublished until approved</div><section className="admin-stat-grid">{[["Published products", counts.products, Package], ["Orders", counts.orders, ClipboardList], ["B2B enquiries", counts.enquiries, Users], ["Reviews", counts.reviews, BarChart3]].map(([label, value, Icon]) => { const StatIcon = Icon as typeof Package; return <article className="admin-stat" key={label as string}><StatIcon size={19} /><span>{label as string}</span><strong>{value as number}</strong></article>; })}</section><AdminManager /></div></AdminShell>;
}

function AdminShell({ onBack, children }: { onBack: () => void; children: ReactNode }) {
  return <div className="admin-shell"><div className="admin-topbar"><button className="admin-brand" onClick={onBack}><img src="/inj-logo.webp" alt="INJ EXPORTS" /><span>Private workspace</span></button><span className="admin-secure"><ShieldCheck size={14} /> Protected access</span></div><main>{children}</main></div>;
}
