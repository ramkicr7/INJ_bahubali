import { useRef, useState, type FormEvent } from 'react';
import { LockKeyhole } from 'lucide-react';
import { attribution, money, requestStore, type CartLine, type Commerce } from './lib/store';

type Quote = { subtotal: number; shipping: number; discount: number; total: number; seller: string; cod: boolean };
type Order = { order_number: string; total_amount: number; payment_status: string; payment_method: string; order_status: string; tracking_number: string | null };
type GatewayOrder = { token: string; orderNumber: string; gatewayOrder: string | null; amount: number; key: string | null; complete?: boolean };
type Gateway = { open(): void; on(event: string, callback: () => void): void };
type RazorpayOptions = {
  key: string; order_id: string; amount: number; currency: string; name: string;
  prefill: { name: string; contact: string; email: string };
  modal: { ondismiss: () => void }; handler: (payment: Record<string, string>) => void;
};
declare global {
  interface Window { Razorpay?: new (options: RazorpayOptions) => Gateway }
}
let checkoutScript: Promise<void> | undefined;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  checkoutScript ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      checkoutScript = undefined;
      reject(new Error('Unable to load Razorpay.'));
    };
    document.head.append(script);
  });
  return checkoutScript;
}

const fields = [
  ['name', 'Full name', 'name'], ['phone', 'Mobile number', 'tel-national'], ['email', 'Email address', 'email'],
  ['house', 'House or flat number', 'address-line1'], ['street', 'Street address', 'address-line2'],
  ['area', 'Area', 'address-line3'], ['city', 'City', 'address-level2'], ['pin', 'PIN code', 'postal-code'],
] as const;

export default function Checkout({ lines, commerce, t, onConfirmed }: { lines: CartLine[]; commerce?: Commerce; t: (text: string) => string; onConfirmed: (order: Order, currentCheckout: boolean) => void }) {
  const [quote, setQuote] = useState<Quote>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [order, setOrder] = useState<Order>();
  const [attempt, setAttempt] = useState<GatewayOrder>();
  const [token, setToken] = useState(() => localStorage.getItem('inj-order-token') ?? '');
  const [method, setMethod] = useState('razorpay');
  const [reviewSent, setReviewSent] = useState(false);
  const submitting = useRef(false);
  const requestId = useRef(crypto.randomUUID());
  const activeOrderToken = useRef('');
  const submittedAddress = useRef<Record<string, string>>();
  const reportedOrder = useRef<string>();

  async function checkStatus(reference: string, payment?: Record<string, string>) {
    setBusy(true);
    setMessage('');
    try {
      const result = await requestStore<Order>({ action: payment ? 'verify' : 'status', token: reference, ...payment });
      setOrder(result);
      if ((result.payment_status === 'paid' || (result.payment_method === 'cod' && result.order_status === 'confirmed')) && reportedOrder.current !== result.order_number) {
        reportedOrder.current = result.order_number;
        onConfirmed(result, reference === activeOrderToken.current);
      }
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || busy) return;
    const fields = new FormData(event.currentTarget);
    const { coupon, ...address } = submittedAddress.current ?? Object.fromEntries(fields.entries()) as Record<string, string>;
    const payload = { lines, address, coupon, attribution: attribution(), marketing: localStorage.getItem("inj-consent") === "yes" };
    submitting.current = true;
    setBusy(true);
    setMessage('');
    try {
      if (!quote) {
        setQuote(await requestStore<Quote>({ action: 'quote', ...payload }));
        return;
      }
      const cod = quote.cod && method === 'cod';
      if (!cod) await loadCheckout();
      const Razorpay = window.Razorpay;
      if (!Razorpay && !cod) throw new Error('Unable to load Razorpay.');
      const current = attempt ?? await requestStore<GatewayOrder>({ action: 'create', ...payload, method, requestId: requestId.current, expectedPaise: Math.round(quote.total * 100) });
      submittedAddress.current = { ...address, coupon };
      setAttempt(current);
      activeOrderToken.current = current.token;
      setToken(current.token);
      localStorage.setItem('inj-order-token', current.token);
      if (cod || current.complete) { await checkStatus(current.token); return; }
      if (!Razorpay || !current.gatewayOrder || !current.key) throw new Error('Online payment is unavailable.');
      const widget = new Razorpay({
        key: current.key, order_id: current.gatewayOrder, amount: current.amount, currency: 'INR', name: quote.seller,
        prefill: { name: address.name, contact: address.phone, email: address.email },
        modal: { ondismiss: () => { setBusy(false); setMessage('Payment window closed. You can retry this order or check its status.'); } },
        handler: (payment) => { void checkStatus(current.token, payment); },
      });
      widget.on('payment.failed', () => setMessage('Payment failed. You can try again in Razorpay.'));
      widget.open();
    } catch (error) {
      setMessage((error as Error).message);
      if (!attempt) setQuote(undefined);
      setBusy(false);
    } finally {
      submitting.current = false;
      if (!quote) setBusy(false);
    }
  }

  return <div className="drawer-content checkout-content">
    {!token && !lines.length && <p>Order tracking will appear here after you place an order. You can also open the tracking link in your confirmation email.</p>}
    {order && <div className="checkout-note" role="status"><div><strong>{order.payment_status === 'paid' ? 'Payment confirmed' : order.payment_method === 'cod' ? 'Cash on delivery' : 'Order status'} · {order.order_number}</strong>
      <p>{money(order.total_amount)} · {order.payment_status} · {order.order_status}</p>
      {order.tracking_number && <p>Tracking number {order.tracking_number}</p>}</div></div>}
    {commerce?.enabled && lines.length > 0 && <form className="checkout-content" onSubmit={submit}>
      <fieldset disabled={busy || Boolean(attempt)} className="checkout-content" onChange={() => setQuote(undefined)}>
        {fields.map(([name, label, autoComplete]) => <label key={name}>{t(label)}
          <input name={name} type={name === 'email' ? 'email' : name === 'phone' ? 'tel' : 'text'} autoComplete={autoComplete}
            inputMode={name === 'pin' ? 'numeric' : undefined} pattern={name === 'pin' ? '[1-9][0-9]{5}' : name === 'phone' ? '[6-9][0-9]{9}' : undefined}
            maxLength={name === 'pin' ? 6 : name === 'phone' ? 10 : 254} required />
        </label>)}
        <label>{t("State")}<select name="state" aria-label={t("State")} required defaultValue=""><option value="" disabled>Choose state</option>
          {commerce.states?.map((state) => <option key={state}>{state}</option>)}</select></label>
        <label>{t("Country")}<input value="India" readOnly /></label>
        <label>{t("Order notes")}<textarea name="notes" maxLength={1000} rows={2} /></label>
        <label>{t("Discount code")}<input name="coupon" maxLength={40} /></label>
      </fieldset>
      {quote && <dl className="checkout-summary"><div><dt>Subtotal</dt><dd>{money(quote.subtotal)}</dd></div>
        <div><dt>Shipping</dt><dd>{money(quote.shipping)}</dd></div><div><dt>Discount</dt><dd>{money(quote.discount)}</dd></div>
        <div><dt>Total</dt><dd>{money(quote.total)}</dd></div><div><dt>Seller</dt><dd>{quote.seller}</dd></div></dl>}
      {quote?.cod && <label>Payment method<select disabled={busy || Boolean(attempt)} value={method} onChange={(event) => setMethod(event.target.value)}>
        <option value="razorpay">Pay online</option><option value="cod">Cash on delivery</option></select></label>}
      <button className="button button-dark drawer-cta" disabled={busy || Boolean(attempt && order && order.order_number === attempt.orderNumber && order.payment_status !== 'pending')} type="submit">
        {busy ? 'Please wait…' : quote ? quote.cod && method === 'cod' ? 'Place order' : attempt ? 'Retry payment' : t("Pay securely with Razorpay") : t("Review order")} <LockKeyhole size={15} />
      </button>
    </form>}
    {message && <p role="status" className="form-error">{t(message)}</p>}
    {token && <button className="text-link" disabled={busy} onClick={() => void checkStatus(token)}>Check latest order status</button>}
    {order?.payment_status === 'paid' && order.order_status === 'delivered' && !reviewSent && <form className="checkout-content" onSubmit={async (event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(event.currentTarget));
      setBusy(true);
      setMessage('');
      try {
        await requestStore({ action: 'review', token, name: body.name, review: body.review, rating: Number(body.rating) });
        setReviewSent(true);
        setMessage('Your review was submitted for moderation.');
      } catch (error) { setMessage((error as Error).message); }
      finally { setBusy(false); }
    }}>
      <h3>Review your purchase</h3>
      <label>Display name<input name="name" minLength={2} maxLength={80} required /></label>
      <label>Rating<select name="rating" required>{[5, 4, 3, 2, 1].map((rating) => <option key={rating}>{rating}</option>)}</select></label>
      <label>Your review<textarea name="review" minLength={10} maxLength={1500} required /></label>
      <button type="submit" disabled={busy} className="button button-dark">Submit review</button>
    </form>}
  </div>;
}

