type Event = 'PageView' | 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'Lead' | 'WhatsAppClick' | 'LanguageSelection';
type Values = { value?: number; currency?: string; quantity?: number; language?: string };
type Config = { pixel_id?: string; ga_id?: string };
type Queue = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue?: unknown[][]; loaded?: boolean; version?: string; push?: Queue };
declare global {
  interface Window { fbq?: Queue; _fbq?: Queue; dataLayer?: unknown[][]; gtag?: (...args: unknown[]) => void }
}
let pixel = '';
let measurement = '';
const pageEvents = new Set<Event>();
const gaNames: Record<Event, string> = {
  PageView: 'page_view', ViewContent: 'view_item', AddToCart: 'add_to_cart', InitiateCheckout: 'begin_checkout',
  Purchase: 'purchase', Lead: 'generate_lead', WhatsAppClick: 'whatsapp_click', LanguageSelection: 'language_selection',
};

function load(url: string) {
  const script = document.createElement('script');
  script.async = true;
  script.src = url;
  document.head.append(script);
}

export function configureAnalytics(config?: Config) {
  if (localStorage.getItem('inj-consent') !== 'yes') return;
  window.fbq?.('consent', 'grant');
  if (config?.pixel_id && /^\d{5,24}$/.test(config.pixel_id) && pixel !== config.pixel_id) {
    const queue: Queue = (...args) => queue.callMethod ? queue.callMethod(...args) : queue.queue?.push(args);
    queue.queue = [];
    queue.push = queue;
    queue.loaded = true;
    queue.version = '2.0';
    if (!window.fbq) {
      window.fbq = window._fbq = queue;
      load('https://connect.facebook.net/en_US/fbevents.js');
    }
    pixel = config.pixel_id;
    window.fbq('init', pixel);
  }
  if (config?.ga_id && /^G-[A-Z0-9]+$/.test(config.ga_id) && measurement !== config.ga_id) {
    measurement = config.ga_id;
    window.dataLayer ??= [];
    window.gtag ??= (...args) => { window.dataLayer?.push(args); };
    window.gtag('js', new Date());
    window.gtag('config', measurement, { send_page_view: false, allow_google_signals: false });
    load('https://www.googletagmanager.com/gtag/js?id=' + measurement);
  }
  if (measurement) Object.assign(window, { ['ga-disable-' + measurement]: false });
}

export function disableAnalytics() {
  window.fbq?.('consent', 'revoke');
  if (measurement) Object.assign(window, { ['ga-disable-' + measurement]: true });
}

export function track(event: Event, values: Values = {}, id?: string) {
  if (localStorage.getItem('inj-consent') !== 'yes' || (!pixel && !measurement)) return;
  if (event === 'PageView' || event === 'ViewContent') {
    if (pageEvents.has(event)) return;
    pageEvents.add(event);
  }
  const dedup = id ? 'inj-event-' + id : '';
  if (dedup && localStorage.getItem(dedup)) return;
  const pageUrl = location.origin + location.pathname;
  if (pixel && event !== 'LanguageSelection' && event !== 'WhatsAppClick') {
    window.fbq?.('track', event, { ...values, content_ids: ['inj-calcium-booster'], content_type: 'product' }, id ? { eventID: id } : undefined);
  }
  const ecommerce = ['ViewContent', 'AddToCart', 'InitiateCheckout', 'Purchase'].includes(event);
  if (measurement) window.gtag?.('event', gaNames[event], {
    ...values, page_location: pageUrl,
    ...(ecommerce ? { items: [{ item_id: 'inj-calcium-booster', item_name: 'INJ Calcium Booster', quantity: values.quantity ?? 1 }] } : {}),
    ...(event === 'Purchase' && id ? { transaction_id: id } : {}),
  });
  if (dedup) localStorage.setItem(dedup, '1');
}

