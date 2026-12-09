import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { supabase } from './lib/supabase';
import { money, requestStore } from './lib/store';

type Field = { key: string; label: string; type?: 'number' | 'boolean' | 'text' | 'json' | 'media' };
type Row = Record<string, unknown> & { id: string };
const text = (key: string, label: string): Field => ({ key, label });
const field = (key: string, label: string, type: Field['type']): Field => ({ key, label, type });
const published = field('is_published', 'Published', 'boolean');
const sections: Record<string, { label: string; fields: Field[]; primary: string; product?: boolean; existing?: boolean }> = {
  products: { label: 'Product', primary: 'name', fields: [text('name', 'Product name'), text('slug', 'Slug'), text('description', 'Approved description'),
    text('availability', 'Availability (available, out_of_stock, enquiry)'), text('ingredients', 'Approved ingredients'),
    text('allergens', 'Approved allergens'), text('precautions', 'Approved precautions'), published] },
  product_variants: { label: 'Packs & bundles', primary: 'label', product: true, fields: [text('label', 'Pack label'), text('pack_size', 'Pack size'),
    field('price', 'Selling price in INR', 'number'), field('mrp', 'MRP in INR', 'number'), field('inventory', 'Inventory', 'number'), published] },
  product_images: { label: 'Product photographs', primary: 'alt_text', product: true, fields: [field('image_url', 'Photograph URL or upload', 'media'),
    text('alt_text', 'Alternative text'), field('sort_order', 'Display order', 'number'), published] },
  nutrition_facts: { label: 'Nutrition declarations', primary: 'nutrient', product: true, fields: [text('nutrient', 'Nutrient'), text('amount', 'Verified amount'),
    text('serving_note', 'Serving basis (prepared serving or powder only)'), text('source_note', 'Internal source note'), published] },
  orders: { label: 'Orders', primary: 'order_number', existing: true, fields: [text('order_status', 'Fulfilment status'), text('tracking_number', 'Tracking number')] },
  business_enquiries: { label: 'Enquiries', primary: 'organization_name', existing: true, fields: [text('status', 'Follow-up status (new, contacted, qualified, closed)'), text('admin_notes', 'Internal notes')] },
  coupons: { label: 'Coupons', primary: 'code', fields: [text('code', 'Code'), text('discount_type', 'Type (fixed or percentage)'),
    field('discount_value', 'Discount value', 'number'), field('max_uses', 'Maximum uses', 'number'), text('starts_at', 'Starts at (ISO date/time)'), text('ends_at', 'Ends at (ISO date/time)'), field('is_active', 'Active', 'boolean')] },
  reviews: { label: 'Review moderation', primary: 'customer_name', existing: true, fields: [published] },
  site_settings: { label: 'Site settings', primary: 'setting_key', fields: [text('setting_key', 'Setting key'),
    field('setting_value', 'Setting value (JSON)', 'json'), field('is_public', 'Public', 'boolean')] },
  legal_policies: { label: 'Legal policies', primary: 'title', fields: [text('policy_key', 'Policy key'), text('title', 'Title'), text('body', 'Approved policy'), published] },
  translations: { label: 'Translations', primary: 'content_key', fields: [text('language_code', 'Language code'), text('content_key', 'Content key'),
    text('content_value', 'Translation'), text('review_status', 'Review status (draft, reviewed, published)')] },
};

function exportOrders(rows: Row[]) {
  const columns = ['order_number', 'created_at', 'customer_name', 'customer_email', 'customer_phone', 'total_amount', 'payment_status', 'order_status', 'tracking_number'];
  const cell = (value: unknown) => {
    const raw = String(value ?? '');
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
    return '"' + safe.replace(/"/g, '""') + '"';
  };
  const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => cell(row[key])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'inj-orders.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdminManager() {
  const [table, setTable] = useState('products');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [product, setProduct] = useState<string>();
  const [draft, setDraft] = useState<Partial<Row>>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [metrics, setMetrics] = useState<{ revenue: number; successful: number; pending: number; sales: number }>();
  const loadVersion = useRef(0);
  const section = sections[table];
  const load = useCallback(async () => {
    if (!supabase) return;
    const version = ++loadVersion.current;
    const selection = table === 'orders' ? '*,order_items(*),customer_addresses(*),payments(status,provider_order_id,provider_payment_id)' : '*';
    const [result, catalogue] = await Promise.all([
      supabase.from(table).select(selection, { count: 'exact' }).order('id').range(page * 20, page * 20 + 19),
      supabase.from('products').select('id').eq('slug', 'inj-calcium-booster').maybeSingle(),
    ]);
    if (version !== loadVersion.current) return;
    setProduct(catalogue.data?.id);
    if (result.error) { setNotice(result.error.message); return; }
    setRows((result.data ?? []) as unknown as Row[]);
    setTotal(result.count ?? 0);
  }, [table, page]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.rpc('store_admin_totals').then(({ data }) => { if (active && data) setMetrics(data); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !draft || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const data = Object.fromEntries(section.fields.map(({ key, type }) => {
        const value = draft[key];
        if (type === 'boolean') return [key, value === true];
        if (type === 'number') return [key, value === '' || value == null ? null : Number(value)];
        if (type === 'json') return [key, JSON.parse(String(value ?? '{}'))];
        return [key, typeof value === 'string' && value.trim() ? value.trim() : null];
      }));
      if (section.product) {
        if (!product) throw new Error('Create the product with slug inj-calcium-booster first.');
        data.product_id = product;
      }
      if (table === 'nutrition_facts' && data.is_published && !data.serving_note) throw new Error('Add the verified serving basis before publishing.');
      const query = supabase.from(table);
      const result = draft.id ? await query.update(data).eq('id', draft.id).select('id').single() : await query.insert(data).select('id').single();
      if (result.error) throw result.error;
      setDraft(undefined);
      await load();
      setNotice('Saved.');
    } catch (error) {
      setNotice((error as Error).message);
    } finally { setBusy(false); }
  }

  async function upload(file: File, key: string) {
    if (!supabase) return;
    const ext = { 'image/webp': 'webp', 'image/avif': 'avif', 'image/png': 'png', 'image/jpeg': 'jpg' }[file.type];
    if (!ext || file.size > 8_000_000) { setNotice('Choose a WebP, AVIF, PNG or JPEG file under 8 MB.'); return; }
    setBusy(true);
    const bucket = supabase.storage.from('store-media');
    const { data, error } = await bucket.upload(crypto.randomUUID() + '.' + ext, file);
    if (error) setNotice(error.message);
    else setDraft((current) => ({ ...current, [key]: bucket.getPublicUrl(data.path).data.publicUrl }));
    setBusy(false);
  }

  async function download() {
    if (!supabase) return;
    setBusy(true);
    try {
      const orders: Row[] = [];
      for (let start = 0; ; start += 200) {
        const result = await supabase.from('orders').select('*').order('id').range(start, start + 199);
        if (result.error) throw result.error;
        orders.push(...result.data);
        if (result.data.length < 200) break;
      }
      exportOrders(orders);
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(false); }
  }

  async function uploadInvoice(file: File, order: Row) {
    if (!supabase) return;
    if (file.type !== 'application/pdf' || file.size > 8_000_000) {
      setNotice('Choose a PDF invoice under 8 MB.');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      const path = order.id + '/' + crypto.randomUUID() + '.pdf';
      const { error: uploadError } = await supabase.storage.from('store-invoices').upload(path, file);
      if (uploadError) throw uploadError;
      const { error } = await supabase.from('orders').update({ invoice_path: path }).eq('id', order.id);
      if (error) throw error;
      setDraft((current) => ({ ...current, invoice_path: path }));
      await load();
      setNotice('Invoice attached.');
    } catch (error) { setNotice((error as Error).message); }
    finally { setBusy(false); }
  }

  async function downloadInvoice(path: string) {
    if (!supabase) return;
    const { data, error } = await supabase.storage.from('store-invoices').download(path);
    if (error) { setNotice(error.message); return; }
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'invoice.pdf';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="admin-manager">
    {metrics && <div className="admin-stat-grid">
      <article className="admin-stat"><span>Verified INR revenue</span><strong>{money(metrics.revenue)}</strong></article>
      <article className="admin-stat"><span>Successful payments</span><strong>{metrics.successful}</strong></article>
      <article className="admin-stat"><span>Pending orders</span><strong>{metrics.pending}</strong></article>
      <article className="admin-stat"><span>Paid packs sold</span><strong>{metrics.sales}</strong></article>
    </div>}
    <nav aria-label="Management sections">{Object.entries(sections).map(([key, value]) => <button key={key} aria-pressed={key === table}
      onClick={() => {
        if (key === table) return;
        loadVersion.current++;
        setTable(key); setDraft(undefined); setNotice(''); setRows([]); setPage(0); setTotal(0);
      }} disabled={busy}>{value.label}</button>)}</nav>
    <div className="admin-manager-heading"><h2>{section.label}</h2>
      {!section.existing && <button className="button button-dark" onClick={() => setDraft(table === 'products' ? { name: 'INJ Calcium Booster', slug: 'inj-calcium-booster', availability: 'enquiry' } : {})}>Add record</button>}
      {table === 'orders' && <button className="button button-dark" disabled={busy} onClick={() => void download()}>Export orders CSV</button>}
    </div>
    {notice && <p role="status">{notice}</p>}
    {draft ? <form className="admin-edit-form" onSubmit={save}>
      {section.existing && <details open><summary>Record details</summary><pre>{JSON.stringify(draft, null, 2)}</pre></details>}
      {table === 'orders' && draft.id && <>
        <label>Attach approved invoice PDF<input type="file" accept="application/pdf" disabled={busy}
          onChange={(event) => { if (event.target.files?.[0]) void uploadInvoice(event.target.files[0], draft as Row); }} /></label>
        {typeof draft.invoice_path === 'string' && <button type="button" onClick={() => void downloadInvoice(String(draft.invoice_path))}>Download attached invoice</button>}
      </>}
      {section.fields.map(({ key, label, type }) => <label key={key}>{label}
        {type === 'boolean' ? <input type="checkbox" checked={draft[key] === true} onChange={(event) => setDraft({ ...draft, [key]: event.target.checked })} />
          : type === 'number' ? <input type="number" min="0" step={key === 'inventory' || key === 'sort_order' || key === 'max_uses' ? '1' : '0.01'} value={String(draft[key] ?? '')} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
            : <textarea rows={type === 'json' || key === 'body' ? 7 : 2} value={type === 'json' && typeof draft[key] !== 'string' ? JSON.stringify(draft[key] ?? {}, null, 2) : String(draft[key] ?? '')}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />}
        {type === 'media' && <input type="file" accept="image/webp,image/avif,image/png,image/jpeg" disabled={busy}
          onChange={(event) => { if (event.target.files?.[0]) void upload(event.target.files[0], key); }} />}
      </label>)}
      <div className="purchase-controls"><button className="button button-dark" disabled={busy} type="submit">Save changes</button>
        {table === 'translations' && !draft.id && <button type="button" disabled={busy || !draft.language_code || !draft.content_key} onClick={async () => {
          setBusy(true);
          setNotice('');
          try {
            const result = await requestStore<{ translation: string; id?: string; cached?: boolean }>({
              action: 'translate', source: draft.content_key, language: draft.language_code,
            });
            if (result.cached || !result.id) {
              setDraft(undefined);
              setNotice('A translation already exists. Open its record to review it.');
            } else setDraft({ ...draft, id: result.id, content_value: result.translation, review_status: 'draft' });
            await load();
          } catch (error) { setNotice((error as Error).message); }
          finally { setBusy(false); }
        }}>Draft with AI</button>}
        <button type="button" disabled={busy} onClick={() => setDraft(undefined)}>Cancel</button></div>
    </form> : <><ul className="admin-records">{rows.map((row) => <li key={row.id}>
      <button onClick={() => setDraft(table === 'site_settings' ? { ...row, setting_value: JSON.stringify(row.setting_value, null, 2) } : row)}>
        {String(row[section.primary] || row.id)} <span>{String(row.order_status ?? row.status ?? (row.is_published === true ? 'Published' : ''))}</span>
      </button></li>)}</ul>{!rows.length && <p>No records found.</p>}
      {total > 20 && <div className="purchase-controls"><button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} of {Math.ceil(total / 20)}</span><button disabled={(page + 1) * 20 >= total} onClick={() => setPage(page + 1)}>Next</button></div>}</>}
  </section>;
}

