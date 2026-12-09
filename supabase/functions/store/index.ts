import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (key: string) => Deno.env.get(key) ?? '';
const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const origin = env('STORE_ORIGIN');
const cors = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const razorKey = env('RAZORPAY_KEY_ID');
const razorSecret = env('RAZORPAY_KEY_SECRET');

async function signed(raw: string, signature: string, secret: string) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(signature.match(/../g)!, (hex) => parseInt(hex, 16));
  return crypto.subtle.verify('HMAC', key, bytes, encoder.encode(raw));
}

async function gateway(path: string, body?: object) {
  if (!razorKey || !razorSecret) throw new Error('Online payments are currently unavailable.');
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Basic ' + btoa(razorKey + ':' + razorSecret), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('Payment service unavailable. Please try again.');
  return response.json();
}

async function capture(payment: { id: string; order_id: string; status: string; currency: string; amount: number }, event: string | null) {
  if (payment.status !== 'captured' || payment.currency !== 'INR') return false;
  const { data, error } = await db.rpc('store_capture', {
    gateway_order: payment.order_id, gateway_payment: payment.id, paise: payment.amount, event_id: event,
  });
  if (error) throw new Error('Payment confirmation is pending.');
  return data === true;
}

const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function campaign(input: Record<string, unknown> | undefined) {
  return Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid']
    .map((key) => [key, clean(input?.[key], 200)]).filter(([, value]) => value));
}

async function notify(email: string, subject: string, message: string, eventId: string) {
  const apiKey = env('RESEND_API_KEY');
  const sender = env('STORE_EMAIL_FROM');
  if (!email || !apiKey || !sender) return;
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Idempotency-Key': eventId },
      body: JSON.stringify({ from: sender, to: [email], subject, text: message }),
      signal: AbortSignal.timeout(5000),
    });
  } catch { console.error('Store email delivery unavailable', eventId); }
}

async function afterPurchase(providerOrder: string) {
  const { data: ref } = await db.from('payments').select('order_id').eq('provider_order_id', providerOrder).maybeSingle();
  if (!ref) return;
  const { data: order } = await db.from('orders').select('order_number,customer_email,total_amount,attribution,created_at').eq('id', ref.order_id).maybeSingle();
  if (!order) return;
  const jobs = [notify(order.customer_email, 'INJ EXPORTS order confirmed',
    'Payment confirmed for order ' + order.order_number + '. Total: INR ' + order.total_amount +
    '. Track your order: ' + origin + '/#order=' + ref.order_id, 'purchase-' + order.order_number)];
  const pixel = env('META_PIXEL_ID');
  const token = env('META_ACCESS_TOKEN');
  const graphVersion = env('META_GRAPH_VERSION');
  if (order.attribution?.marketing === true && token && /^\d+$/.test(pixel) && /^v\d+\.\d+$/.test(graphVersion)) {
    // Use the consented click identifier only. Keep contact and delivery details out of analytics.
    const click = clean(order.attribution.fbclid, 200);
    if (click) jobs.push(fetch('https://graph.facebook.com/' + graphVersion + '/' + pixel + '/events', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ data: [{
        event_name: 'Purchase', event_id: order.order_number, event_time: Math.floor(Date.now() / 1000),
        action_source: 'website', event_source_url: origin,
        user_data: { fbc: 'fb.1.' + new Date(order.created_at).getTime() + '.' + click },
        custom_data: { value: order.total_amount, currency: 'INR', content_ids: ['inj-calcium-booster'], content_type: 'product' },
      }] }),
    }).then((response) => { if (!response.ok) console.error('Meta purchase delivery unavailable'); }).catch(() => { console.error('Meta purchase delivery unavailable'); }));
  }
  await Promise.allSettled(jobs);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return reply({ error: 'Method unavailable.' }, 405);
  if (request.headers.get('origin') && request.headers.get('origin') !== origin) return reply({ error: 'Origin denied.' }, 403);
  try {
    const raw = await request.text();
    if (raw.length > 32000) return reply({ error: 'Request too large.' }, 413);
    const webhook = request.headers.get('x-razorpay-signature');
    if (webhook !== null) {
      if (!await signed(raw, webhook, env('RAZORPAY_WEBHOOK_SECRET'))) return reply({ error: 'Invalid signature.' }, 401);
      const event = JSON.parse(raw);
      if (event.event === 'payment.captured') {
        const payment = event.payload?.payment?.entity;
        if (!payment || !await capture(payment, request.headers.get('x-razorpay-event-id'))) return reply({ error: 'Payment confirmation pending.' }, 503);
        await afterPurchase(payment.order_id);
      }
      return reply({ received: true });
    }

    const input = JSON.parse(raw);
    const action = clean(input.action, 20);
    if (!['translate','enquiry','quote','create','review','verify','status'].includes(action)) {
      return reply({ error: 'Action unavailable.' }, 400);
    }
    const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'unknown';
    const { data: allowed } = await db.rpc('store_limit', { bucket_key: action + ':' + ip, max_hits: action === 'enquiry' ? 12 : 60 });
    if (!allowed) return reply({ error: 'Please wait before trying again.' }, 429);

    if (action === 'translate') {
      const token = request.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
      const { data: identity } = token ? await db.auth.getUser(token) : { data: null };
      const admin = identity?.user && await db.from('profiles').select('role').eq('id', identity.user.id).maybeSingle();
      if (!admin || admin.data?.role !== 'admin') return reply({ error: 'Administrator access is required.' }, 403);
      const languages: Record<string, string> = { ta: 'Tamil', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada' };
      const language = clean(input.language, 2);
      const source = clean(input.source, 4000);
      if (!Object.hasOwn(languages, language) || !source) return reply({ error: 'Choose a supported language and an approved phrase.' }, 400);
      const { data: existing } = await db.from('translations').select('content_value').eq('language_code', language).eq('content_key', source).maybeSingle();
      if (existing) return reply({ translation: existing.content_value, cached: true });
      const { data: approved } = await db.from('site_settings').select('setting_value').eq('setting_key', 'translation_sources').maybeSingle();
      if (!Array.isArray(approved?.setting_value) || !approved.setting_value.includes(source)) {
        return reply({ error: 'Add this public storefront phrase to the approved translation sources first.' }, 400);
      }
      const apiKey = env('OPENAI_API_KEY');
      const model = env('OPENAI_TRANSLATION_MODEL');
      if (!apiKey || !model) return reply({ error: 'AI translation is not configured.' }, 503);
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ model, store: false, max_output_tokens: 2500,
          instructions: 'Translate the supplied public storefront text into ' + languages[language] +
            '. Return only the translation. Preserve brand names, registration numbers, amounts, medical terminology and measurement units. Preserve the claim strength and add no facts.',
          input: source }),
      });
      if (!response.ok) return reply({ error: 'The translation provider is currently unavailable.' }, 503);
      const result = await response.json();
      const translated = result.output?.flatMap((message: { content?: { type: string; text?: string }[] }) => message.content ?? [])
        .filter((part: { type: string }) => part.type === 'output_text').map((part: { text: string }) => part.text).join('').trim();
      if (result.status !== 'completed' || !translated) return reply({ error: 'The provider returned an incomplete translation.' }, 503);
      const { data: saved, error } = await db.from('translations').upsert({
        language_code: language, content_key: source, content_value: translated, review_status: 'draft',
      }, { onConflict: 'language_code,content_key', ignoreDuplicates: true }).select('id').maybeSingle();
      if (error) return reply({ error: 'Unable to save the draft translation.' }, 503);
      return reply({ translation: translated, id: saved?.id });
    }


    if (action === 'enquiry') {
      const category = clean(input.category, 20);
      const full_name = clean(input.full_name, 120);
      const organization_name = category === 'retail' ? 'Retail customer' : clean(input.organization_name, 160);
      const phone = clean(input.phone, 30);
      const email = clean(input.email, 254);
      const city_state = clean(input.city_state, 160);
      if (!['retail','hospital','pharmacy','distributor','wholesaler'].includes(category) ||
          full_name.length < 2 || organization_name.length < 2 || city_state.length < 2 ||
          !/^\+?[\d ()-]{7,30}$/.test(phone) || (email && !emailPattern.test(email))) {
        return reply({ error: 'Check your contact details and try again.' }, 400);
      }
      const { data: entry, error } = await db.from('business_enquiries').insert({
        category, full_name, organization_name, phone, email: email || null, city_state,
        expected_quantity: clean(input.expected_quantity, 100), additional_requirements: clean(input.additional_requirements, 1500),
        attribution: campaign(input.attribution),
      }).select('id').single();
      if (entry) await notify(env('STORE_ADMIN_EMAIL'), 'New INJ EXPORTS enquiry',
        'A new ' + category + ' enquiry is available in the private admin dashboard.', 'enquiry-' + entry.id);
      return error ? reply({ error: 'Unable to save your enquiry.' }, 503) : reply({ received: true });
    }

    if (action === 'quote' || action === 'create') {
      const lines = input.lines;
      const address = Object.fromEntries(['name','phone','email','house','street','area','city','state','pin','notes']
        .map((key) => [key, clean(input.address?.[key], key === 'notes' ? 1000 : 254)]));
      if (!Array.isArray(lines) || lines.length < 1 || lines.length > 20 || lines.some((line) =>
        !line || !uuidPattern.test(line.id) || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99
      ) || !/^[1-9]\d{5}$/.test(address.pin)) return reply({ error: 'Check your cart and delivery PIN code.' }, 400);
      const intent = clean(input.requestId, 36);
      if (action === 'create' && !uuidPattern.test(intent)) return reply({ error: 'Invalid checkout session.' }, 400);
      const intentHash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(intent));
      const receipt = 'INJ-' + Array.from(new Uint8Array(intentHash).slice(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
      async function existingOrder() {
        const { data } = await db.from('orders').select('id,total_amount,payment_method,payment_status,order_status,payments(provider_order_id)').eq('order_number', receipt).maybeSingle();
        if (!data) return null;
        return { token: data.id, orderNumber: receipt, gatewayOrder: data.payments?.[0]?.provider_order_id ?? null,
          amount: Math.round(data.total_amount * 100), key: data.payment_method === 'cod' ? null : razorKey,
          complete: data.payment_status === 'paid' || data.order_status !== 'pending' };
      }
      if (action === 'create') {
        const existing = await existingOrder();
        if (existing) return reply(existing);
      }
      const coupon = clean(input.coupon, 40);
      const { data: quote, error } = await db.rpc('store_quote', { lines, coupon_code: coupon, destination: address.state });
      if (error) return reply({ error: error.code === 'P0001' ? error.message : 'Checkout is currently unavailable.' }, 400);
      const summary = { subtotal: quote.subtotal, shipping: quote.shipping, discount: quote.discount, total: quote.total, seller: quote.seller, cod: quote.cod };
      if (action === 'quote') return reply(summary);
      if (!address.name || !address.house || !address.street || !address.city || !address.area ||
        !/^[6-9]\d{9}$/.test(address.phone) || !emailPattern.test(address.email)) {
        return reply({ error: 'Complete the required checkout fields.' }, 400);
      }
      if (Math.round(quote.total * 100) !== input.expectedPaise) return reply({ error: 'Your total changed. Review your order again.' }, 409);
      const amount = Math.round(quote.total * 100);
      const cod = input.method === 'cod';
      if (cod && !quote.cod) return reply({ error: 'Cash on delivery is unavailable.' }, 400);
      const provider = cod ? null : await gateway('orders', { amount, currency: 'INR', receipt });
      const result = await db.rpc('store_order', { receipt, gateway_order: provider?.id ?? null, lines,
        coupon_code: coupon, address, expected: quote, campaign: { ...campaign(input.attribution), marketing: input.marketing === true } });
      if (result.error) {
        const existing = await existingOrder();
        if (existing) return reply(existing);
        return reply({ error: result.error.code === 'P0001' ? result.error.message : 'Unable to create the order.' }, 409);
      }
      if (cod) await notify(address.email, 'INJ EXPORTS order confirmed',
        'Order ' + receipt + ' was confirmed for cash on delivery. Total: INR ' + quote.total +
        '. Track your order: ' + origin + '/#order=' + result.data, 'cod-' + receipt);
      return reply({ token: result.data, orderNumber: receipt, gatewayOrder: provider?.id ?? null, amount, key: cod ? null : razorKey });
    }

    if (action === 'review') {
      const token = clean(input.token, 36);
      const name = clean(input.name, 80);
      const review = clean(input.review, 1500);
      const rating = input.rating;
      if (!uuidPattern.test(token) || name.length < 2 || review.length < 10 ||
        !Number.isInteger(rating) || rating < 1 || rating > 5) return reply({ error: 'Complete the review fields.' }, 400);
      const { data: order } = await db.from('orders').select('payment_status,order_status,order_items(product_id)').eq('id', token).maybeSingle();
      const product = order?.order_items?.[0]?.product_id;
      if (!product || order.payment_status !== 'paid' || order.order_status !== 'delivered') {
        return reply({ error: 'Reviews are available for delivered, paid orders.' }, 403);
      }
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
      const purchase_hash = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const { error } = await db.from('reviews').insert({ product_id: product, customer_name: name,
        rating, review_text: review, purchase_hash, is_verified_purchase: true });
      return error ? reply({ error: error.code === '23505' ? 'A review already exists for this order.' : 'Unable to submit the review.' }, 409)
        : reply({ received: true });
    }

    if (action === 'verify' || action === 'status') {
      const token = clean(input.token, 36);
      if (!uuidPattern.test(token)) return reply({ error: 'Invalid order reference.' }, 400);
      const read = () => db.from('orders').select('order_number,total_amount,payment_status,payment_method,order_status,tracking_number').eq('id', token).maybeSingle();
      let result = await read();
      if (!result.data) return reply({ error: 'Order unavailable.' }, 404);
      if (action === 'verify') {
        const paymentId = clean(input.razorpay_payment_id, 80);
        const { data: paymentRow } = await db.from('payments').select('provider_order_id').eq('order_id', token).maybeSingle();
        const providerOrder = paymentRow?.provider_order_id;
        if (!providerOrder || !/^pay_[a-zA-Z0-9]+$/.test(paymentId) ||
            !await signed(providerOrder + '|' + paymentId, clean(input.razorpay_signature, 64), razorSecret)) {
          return reply({ error: 'Unable to verify the payment signature.' }, 400);
        }
        const payment = await gateway('payments/' + paymentId);
        if (payment.order_id !== providerOrder || payment.id !== paymentId) return reply({ error: 'Payment does not match this order.' }, 400);
        await capture(payment, null);
        result = await read();
      }
      return result.data ? reply(result.data) : reply({ error: 'Order confirmation pending.' }, 503);
    }
    return reply({ error: 'Action unavailable.' }, 400);
  } catch (error) {
    if (request.headers.has('x-razorpay-signature')) return reply({ error: 'Webhook processing pending.' }, 503);
    const message = error instanceof Error && ['Payment confirmation is pending.', 'Online payments are currently unavailable.', 'Payment service unavailable. Please try again.'].includes(error.message) ? error.message : 'Unable to complete the request. Please try again.';
    return reply({ error: message }, 503);
  }
});

