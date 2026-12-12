import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  ChevronLeft,
  CupSoda,
  Dumbbell,
  Facebook,
  Factory,
  Globe2,
  HeartPulse,
  Instagram,
  Leaf,
  Linkedin,
  Menu,
  MessageCircle,
  Milk,
  Minus,
  Pause,
  Pill,
  Play,
  Plus,
  RotateCw,
  Scale,
  Send,
  ShoppingBag,
  Stethoscope,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { LazyMotion, domAnimation, m, useInView, useReducedMotion } from 'framer-motion';
import { useStoreTranslation } from './lib/language';
import { configureAnalytics, disableAnalytics, track } from './lib/analytics';
import { attribution, money, requestStore, useStore, type CartLine, type Commerce, type Contact, type Policy } from './lib/store';

const AdminPage = lazy(() => import('./AdminPage'));
const Checkout = lazy(() => import('./Checkout'));

type Language = 'EN' | 'தமிழ்' | 'हिन्दी' | 'te' | 'ml' | 'kn';
type EnquiryCategory = 'retail' | 'hospital' | 'pharmacy' | 'distributor' | 'wholesaler';

type IconType = typeof Leaf;

type EnquiryForm = {
  fullName: string;
  organizationName: string;
  phone: string;
  email: string;
  cityState: string;
  expectedQuantity: string;
  additionalRequirements: string;
};

const navItems = [
  ['Who it’s for', 'benefits'],
  ['Ingredients', 'ingredients'],
  ['How to use', 'how-to-use'],
  ['Bulk orders', 'bulk-orders'],
] as const;

const nutritionRows = [
  ['Calcium', 'Supports normal bones and teeth'],
  ['Vitamin D', 'Supports calcium absorption'],
  ['Magnesium', 'Supports normal muscle and nerve function'],
  ['Vitamin K2', 'Plays a role in bone metabolism'],
  ['Iron', 'Contributes to haemoglobin formation'],
  ['Zinc', 'Supports normal immune function'],
  ['Potassium', 'Supports normal muscle and nerve function'],
  ['Protein', 'Supports muscle and tissue maintenance'],
  ['Phosphorus', 'Contributes to bone and energy metabolism'],
  ['Vitamin C', 'Supports collagen formation and iron absorption'],
];

const routines = [
  { icon: Dumbbell, image: '/routine-india-gym.jpg', alt: 'Man lifting dumbbells in a New Delhi gym', title: 'Sports & gym routines', text: 'For athletes and active adults exploring how a nutrition product might fit alongside their regular meals and training.' },
  { icon: HeartPulse, image: '/routine-india-cooking.jpg', alt: 'Man preparing a meal in a kitchen in India', title: 'Everyday nutrition after 30', text: 'For adults looking to make more informed choices about what goes into their daily nutrition routine.' },
  { icon: Leaf, image: '/routine-india-womens-nutrition.jpg', alt: 'Woman preparing a meal in her kitchen in India', title: 'Women’s nutrition across life stages', text: 'For women reviewing their nutrition in midlife and after menopause. Check the label and ask a healthcare professional about individual suitability.' },
];

type RegulatoryDetails = { fssai?: string; gtins?: { pack: string; number: string }[]; details?: string };

const preparationSteps = [
  { icon: Scale, start: 0.05, title: '25 g powder', text: 'Measure 25 g of INJ Calcium Booster.' },
  { icon: Milk, start: 0.27, title: '250 mL milk', text: 'Add the powder to 250 mL of milk.' },
  { icon: RotateCw, start: 0.52, title: 'Stir well', text: 'Mix the powder thoroughly into the milk.' },
  { icon: CupSoda, start: 0.79, title: 'Consume', text: 'Drink the prepared mixture.' },
];

const categories: { key: EnquiryCategory; label: string; icon: IconType }[] = [
  { key: 'hospital', label: 'Hospitals', icon: Stethoscope },
  { key: 'pharmacy', label: 'Pharmacies', icon: Pill },
  { key: 'distributor', label: 'Distributors', icon: Truck },
  { key: 'wholesaler', label: 'Wholesalers', icon: Factory },
];

const faqs = [
  ['What is INJ Calcium Booster?', 'INJ Calcium Booster is a multi-nutrient food intended to complement everyday nutrition. The approved ingredients, directions and precautions will be published after the product label is verified.'],
  ['How do I prepare INJ Calcium Booster?', 'Follow the serving directions and precautions on the approved product packaging.'],
  ['What nutrients does it contain?', 'The education section explains the general role of key nutrients. The final ingredient list and quantities will be published only after they are confirmed against the approved product label.'],
  ['Can I purchase multiple packs?', 'Bulk and multiple-pack enquiries are welcome. Pack sizes, inventory and pricing will be enabled once they are configured and verified.'],
  ['What payment methods are accepted?', 'Secure online payment methods, including supported Razorpay options, will be enabled after the payment account is connected.'],
  ['How can I track my order?', 'Order tracking will be available for confirmed purchases once shipping and tracking details are configured.'],
  ['How can I become a distributor?', 'Use the Business Partnerships section to share your organization details and expected quantity. The INJ EXPORTS team can then follow up with the right information.'],
  ['Can pharmacies and hospitals place bulk orders?', 'Yes, hospitals and pharmacies can submit an enquiry for retail or bulk supply discussions. A submitted enquiry is not a stock or recommendation claim.'],
  ['What are the delivery charges?', 'Delivery charges depend on the configured shipping service and destination. They are not published until verified.'],
  ['Who should consult a healthcare professional before consuming the product?', 'Anyone with a medical condition, a restricted diet, allergies, or questions about suitability should consult a qualified healthcare professional and review the approved label before consuming it.'],
];

const languageCopy: Record<Exclude<Language, "te" | "ml" | "kn">, { eyebrow: string; headline: string; support: string; explore: string; enquire: string }> = {
  EN: {
    eyebrow: 'EVERYDAY NUTRITION & WELLNESS',
    headline: 'Make nutrition part of your everyday.',
    support: 'A multi-nutrient food made to complement everyday adult nutrition. Explore the product details and check what fits your routine.',
    explore: 'See ingredients & nutrition',
    enquire: 'Request product details',
  },
  'தமிழ்': {
    eyebrow: 'தினசரி ஊட்டச்சத்து மற்றும் நலம்',
    headline: 'உங்கள் வலிமையை ஆதரிக்கவும். தினசரியை ஊட்டமளிக்கவும்.',
    support: 'எலும்பு, தசை மற்றும் பொதுவான ஊட்டச்சத்து தேவைகளுக்கு துணையாக வடிவமைக்கப்பட்ட பல ஊட்டச்சத்து உணவு.',
    explore: 'ஊட்டச்சத்தை அறியவும்',
    enquire: 'தயாரிப்பு விவரங்களைப் பெறவும்',
  },
  'हिन्दी': {
    eyebrow: 'दैनिक पोषण और स्वास्थ्य',
    headline: 'अपनी ताकत को सहारा दें। हर दिन को पोषण दें।',
    support: 'हड्डियों, मांसपेशियों और रोज़मर्रा के पोषण का साथ देने वाला बहु-पोषक खाद्य।',
    explore: 'पोषण समझें',
    enquire: 'उत्पाद विवरण लें',
  },
};

const initialEnquiry: EnquiryForm = {
  fullName: '',
  organizationName: '',
  phone: '',
  email: '',
  cityState: '',
  expectedQuantity: '',
  additionalRequirements: '',
};

function App() {
  return window.location.pathname === '/admin'
    ? <Suspense fallback={<p role="status">Loading the admin workspace…</p>}><AdminPage onBack={() => { window.location.href = '/'; }} /></Suspense>
    : <Storefront />;
}

const preCheckoutPack = { id: 'calcium-booster-cart', label: 'Single pack', pack_size: null, price: 999, mrp: 1599, inventory: null };
const productName = 'INJ Calcium Booster';

function Storefront() {
  const [language, setLanguage] = useState<Language>(() => { const saved = localStorage.getItem('inj-language') as Language; return ['EN','தமிழ்','हिन्दी','te','ml','kn'].includes(saved) ? saved : 'EN'; });
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<EnquiryCategory | null>(null);
  const [enquiry, setEnquiry] = useState<EnquiryForm>(initialEnquiry);
  const [enquiryStatus, setEnquiryStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [cartItems, setCartItems] = useState<CartLine[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem('inj-cart') ?? '[]');
      return Array.isArray(saved) ? saved.filter((line) => line && typeof line.id === 'string' && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= 99) : [];
    } catch { return []; }
  });
  const [checkoutLines, setCheckoutLines] = useState<CartLine[]>([]);
  const [checkoutUsesCart, setCheckoutUsesCart] = useState(false);
  const [selectedGallery, setSelectedGallery] = useState(0);
  const [galleryPaused, setGalleryPaused] = useState(false);
  const [galleryHovered, setGalleryHovered] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const [variantId, setVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [isImageZoomOpen, setIsImageZoomOpen] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [policy, setPolicy] = useState<Policy>();
  const code = language === 'EN' ? 'en' : language === 'தமிழ்' ? 'ta' : language === 'हिन्दी' ? 'hi' : language;
  const { t, languages } = useStoreTranslation(code);
  const copy = language === 'தமிழ்' || language === 'हिन्दी' ? languageCopy[language] : languageCopy.EN;
  const reduceMotion = useReducedMotion();
  const [preparationPaused, setPreparationPaused] = useState(false);
  const preparationStage = useRef<HTMLDivElement>(null);
  const preparationVisible = useInView(preparationStage, { amount: 0.3 });
  function previewPreparationStep(start: number) {
    const stage = preparationStage.current;
    if (!stage) return;
    for (const animation of stage.getAnimations({ subtree: true })) {
      const duration = animation.effect?.getComputedTiming().duration;
      if (typeof duration === 'number') animation.currentTime = duration * start;
    }
    setPreparationPaused(false);
    if (!preparationVisible) stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  const { product, policies, settings } = useStore();
  const commerce = settings.commerce as Commerce | undefined;
  const contact = settings.contact as Contact | undefined;
  const media = settings.media as { founder?: string; lifestyle?: string; preparation?: string } | undefined;
  const mediaUrl = (value?: string) => value && (/^https:\/\//.test(value) || /^\/(?!\/)/.test(value)) ? value : undefined;
  const checkoutEnabled = Boolean(commerce?.enabled && commerce.seller);
  const onlineSales = checkoutEnabled && product?.availability === 'available';
  const variants = checkoutEnabled ? (product?.product_variants ?? []) : [preCheckoutPack];
  const pack = variants.find((variant) => variant.id === variantId) ?? variants.find((variant) => variant.price && variant.inventory) ?? variants[0];
  const purchasable = !checkoutEnabled || Boolean(onlineSales &&
    (pack?.price ?? 0) > 0 && (pack?.inventory ?? 0) > 0);
  const publishedGallery = (product?.product_images ?? []).filter(({ image_url }) => mediaUrl(image_url)).map(({ image_url, alt_text }, index) => ({
    src: image_url, alt: alt_text || 'INJ Calcium Booster', label: alt_text || 'Product photo ' + (index + 1),
  }));
  const showConcept = publishedGallery.length === 0;
  const brandGallery = showConcept ? [
    { src: '/calcium-booster-concept-front.webp', alt: 'Front of the proposed INJ Calcium Booster pouch', label: 'Front packaging concept' },
    { src: '/calcium-booster-concept-studio.webp', alt: 'Proposed INJ Calcium Booster pouch in a green studio', label: 'Studio packaging concept' },
    { src: '/calcium-booster-concept-angle.webp', alt: 'Angled view of the proposed INJ Calcium Booster pouch', label: 'Side angle' },
    { src: '/calcium-booster-concept-detail.webp', alt: 'Close-up of the proposed cream label and gold trim', label: 'Label close-up' },
  ] : publishedGallery;
  const galleryCount = brandGallery.length;
  const activeSlide = selectedGallery % galleryCount;
  const currentImage = brandGallery[activeSlide];
  const [consent, setConsent] = useState(() => localStorage.getItem('inj-consent') ?? '');
  const whatsapp = contact?.whatsapp?.replace(/[^0-9]/g, '');
  const whatsappUrl = whatsapp && /^[1-9][0-9]{8,14}$/.test(whatsapp)
    ? 'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent('Hello INJ EXPORTS, I would like to know more about INJ Calcium Booster.') : '';
  const whatsappNumber = whatsapp && /^\d{12}$/.test(whatsapp) && whatsapp.startsWith('91')
    ? `+91 ${whatsapp.slice(2, 7)} ${whatsapp.slice(7)}`
    : `+${whatsapp}`;
  const regulatory = settings.regulatory && typeof settings.regulatory === 'object'
    ? settings.regulatory as RegulatoryDetails
    : undefined;
  const fssai = typeof regulatory?.fssai === 'string' && /^\d{14}$/.test(regulatory.fssai) ? regulatory.fssai : '';
  const gtins = Array.isArray(regulatory?.gtins) ? regulatory.gtins.filter((entry) =>
    typeof entry?.pack === 'string' && entry.pack.trim() && typeof entry.number === 'string' &&
    /^(?:\d{8}|\d{12,14})$/.test(entry.number),
  ) : [];
  const registrationNotes = typeof regulatory?.details === 'string' ? regulatory.details.trim() : '';
  const cart = cartItems.flatMap((item) => {
    const variant = item.id === preCheckoutPack.id ? preCheckoutPack : product?.product_variants.find((option) => option.id === item.id);
    return variant?.price ? [{ ...item, variant }] : [];
  });
  const cartCanCheckout = onlineSales && cart.length > 0 && cart.every(({ id, quantity, variant }) => id !== preCheckoutPack.id && quantity <= (variant.inventory ?? 0));
  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartSubtotal = cart.reduce((total, item) => total + item.quantity * (item.variant.price ?? 0), 0);
  const overlayOpen = isCartOpen || isCheckoutOpen || Boolean(activeCategory || policy) || isImageZoomOpen;
  const galleryPlaying = galleryCount > 1 && !reduceMotion && !galleryPaused && !galleryHovered && !overlayOpen && pageVisible;

  useEffect(() => {
    const syncVisibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  useEffect(() => {
    if (!galleryPlaying) return;
    const timer = window.setTimeout(() => setSelectedGallery((index) => (index + 1) % galleryCount), 5200);
    return () => window.clearTimeout(timer);
  }, [galleryPlaying, galleryCount, selectedGallery]);

  const chooseSlide = (index: number) => {
    setGalleryPaused(true);
    setSelectedGallery((index + galleryCount) % galleryCount);
  };

  useEffect(() => { localStorage.setItem('inj-cart', JSON.stringify(cartItems)); }, [cartItems]);
  useEffect(() => {
    const orderLink = /^#order=([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})$/i.exec(location.hash);
    if (!orderLink) return;
    localStorage.setItem('inj-order-token', orderLink[1]);
    history.replaceState(history.state, '', location.pathname + location.search);
    setIsCheckoutOpen(true);
  }, []);
  useEffect(() => {
    if (!product) return;
    const markup = document.createElement('script');
    markup.type = 'application/ld+json';
    const page = new URL('/', window.location.origin).href;
    markup.textContent = JSON.stringify({
      '@context': 'https://schema.org', '@type': 'Product', name: product.name,
      brand: { '@type': 'Brand', name: 'INJ EXPORTS' },
      description: product.description || undefined,
      image: product.product_images.filter((entry) => mediaUrl(entry.image_url)).map((entry) => new URL(entry.image_url, page).href),
      offers: commerce?.enabled && product.availability === 'available' ? product.product_variants.filter((variant) => (variant.price ?? 0) > 0).map((variant) => ({
        '@type': 'Offer', name: variant.label, price: variant.price, priceCurrency: 'INR', url: page,
        availability: (variant.inventory ?? 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      })) : undefined,
    });
    document.head.append(markup);
    return () => markup.remove();
  }, [product, commerce]);
  useEffect(() => {
    localStorage.setItem('inj-language', language);
    document.documentElement.lang = code;
  }, [language, code]);
  useEffect(() => {
    const target = document.getElementById('purchase');
    if (!target || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(([entry]) => setSticky(!entry.isIntersecting && entry.boundingClientRect.bottom < 80), { rootMargin: '-80px 0px 0px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!overlayOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsCartOpen(false); setIsCheckoutOpen(false); setActiveCategory(null); setPolicy(undefined); setIsImageZoomOpen(false);
      }
      if (event.key !== 'Tab') return;
      const dialog = document.querySelector('[aria-modal="true"]');
      const controls = dialog?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]');
      const first = controls?.[0];
      const last = controls?.[controls.length - 1];
      if (first && last && ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last))) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    const frame = requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-modal="true"] button')?.focus());
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', close);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = '';
      document.removeEventListener('keydown', close);
      previous?.focus();
    };
  }, [overlayOpen, isCartOpen, isCheckoutOpen, activeCategory, policy, isImageZoomOpen]);

  useEffect(() => {
    if (consent !== 'yes' || !settings.analytics) return;
    configureAnalytics(settings.analytics as Parameters<typeof configureAnalytics>[0]);
    track('PageView');
    track('ViewContent');
  }, [consent, settings.analytics]);

  const setPrivacy = (choice: 'yes' | 'no') => {
    localStorage.setItem('inj-consent', choice);
    setConsent(choice);
    if (choice === 'yes') attribution();
    else { sessionStorage.removeItem('inj-attribution'); disableAnalytics(); }
  };

  const scrollTo = (id: string) => {
    const target = document.getElementById(id);
    if (target instanceof HTMLDetailsElement) target.open = true;
    target?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
    setIsMobileMenuOpen(false);
  };

  const openRetailEnquiry = () => {
    setIsCartOpen(false);
    setEnquiryStatus('idle');
    setEnquiry(initialEnquiry);
    setActiveCategory('retail');
  };

  const startCheckout = (lines: CartLine[], usesCart = false) => {
    track('InitiateCheckout', { currency: 'INR', quantity: lines.reduce((sum, line) => sum + line.quantity, 0) });
    setCheckoutLines(lines);
    setCheckoutUsesCart(usesCart);
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const quantityLimit = Math.min(pack?.inventory ?? (checkoutEnabled ? 0 : 99), 99);
  const orderQuantity = Math.min(quantity, Math.max(1, quantityLimit));

  const buy = (immediate: boolean) => {
    if (!pack || !purchasable) { openRetailEnquiry(); return; }
    const count = orderQuantity;
    if (immediate && onlineSales) { startCheckout([{ id: pack.id, quantity: count }]); return; }
    track('AddToCart', { value: count * pack.price!, currency: 'INR', quantity: count });
    setCartItems((items) => {
      const current = items.find((line) => line.id === pack.id);
      const next = Math.min(99, pack.inventory ?? quantityLimit, (current?.quantity ?? 0) + count);
      return [...items.filter((line) => line.id !== pack.id), { id: pack.id, quantity: next }];
    });
    setIsCartOpen(true);
  };

  const updateCartQuantity = (id: string, change: number) => {
    const limit = id === preCheckoutPack.id ? 99 : product?.product_variants.find((option) => option.id === id)?.inventory ?? 0;
    setCartItems((items) => items.flatMap((item) => {
      if (item.id !== id) return [item];
      const next = item.quantity + change;
      if (next <= 0) return [];
      return next <= Math.min(limit, 99) || change < 0 ? [{ ...item, quantity: next }] : [item];
    }));
  };

  const handleEnquirySubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeCategory) return;
    setEnquiryStatus('sending');
    try {
      await requestStore({ action: 'enquiry', category: activeCategory, full_name: enquiry.fullName,
        organization_name: enquiry.organizationName, phone: enquiry.phone, email: enquiry.email,
        city_state: enquiry.cityState, expected_quantity: enquiry.expectedQuantity,
        additional_requirements: enquiry.additionalRequirements, attribution: attribution(), marketing: consent === 'yes' });
      track('Lead');
      setEnquiryStatus('sent');
    } catch { setEnquiryStatus('error'); }
  };

  const purchaseLabel = purchasable ? t(onlineSales ? "Buy now" : "Shop now") : t(copy.enquire);
  const purchaseControls = <>
    {variants.length > 1 && <fieldset className="pack-options">
      <legend>{t('Choose a pack')}</legend>
      <div className="pack-grid">
        {variants.map((variant) => <label className="pack-option" key={variant.id}>
          <input type="radio" name="product-pack" checked={pack?.id === variant.id}
            onChange={() => { setVariantId(variant.id); setQuantity(1); }} />
          <span><strong>{variant.label}</strong>{variant.pack_size && variant.pack_size !== variant.label && <small>{variant.pack_size}</small>}</span>
          {onlineSales && (variant.price ?? 0) > 0 && <small>{(variant.inventory ?? 0) > 0 ? money(variant.price!) : t('Out of stock')}</small>}
        </label>)}
      </div>
    </fieldset>}
    <div className="purchase-summary">
      <div>
        {variants.length === 1 && pack && <div className="purchase-pack-label">{pack.pack_size || pack.label}</div>}
        <div className="purchase-price" aria-live="polite">
          {purchasable && pack ? <>
            {money(pack.price!)}
            {(pack.mrp ?? 0) > pack.price! && <del>{money(pack.mrp!)}</del>}
          </> : onlineSales && pack?.price && quantityLimit === 0 ? t('Out of stock') : t('Price on request')}
        </div>
        {purchasable && <span className="purchase-status"><Check size={12} />{t(onlineSales ? 'In stock' : 'Available to add to cart')}</span>}
      </div>
      {purchasable && <div className="purchase-quantity" role="group" aria-label={t('Quantity')}>
        <span>{t('Quantity')}</span>
        <div className="quantity-stepper">
          <button type="button" aria-label={t('Decrease quantity')} disabled={orderQuantity <= 1}
            onClick={() => setQuantity(orderQuantity - 1)}><Minus size={16} /></button>
          <output>{orderQuantity}</output>
          <button type="button" aria-label={t('Increase quantity')} disabled={orderQuantity >= quantityLimit}
            onClick={() => setQuantity(orderQuantity + 1)}><Plus size={16} /></button>
        </div>
      </div>}
    </div>
    <div className="purchase-actions">
      {purchasable && <button type="button" className={onlineSales ? "button purchase-secondary" : "button purchase-primary"} onClick={() => buy(false)}>
        <ShoppingBag size={16} /> {t('Add to cart')}
      </button>}
      {(!purchasable || onlineSales) && <button type="button" className="button purchase-primary" onClick={() => buy(true)}>
        {purchasable ? t('Buy now') : t(copy.enquire)} <ArrowUpRight size={16} />
      </button>}
    </div>
  </>;
  return (
    <LazyMotion features={domAnimation}><div className="min-h-screen">
      <div className="announcement-bar">
        <span>{t("Nutrition for Everyday Wellness")}</span>
        <span className="announcement-separator">•</span>
        <span>{t('Retail & Bulk Enquiries Welcome')}</span>
      </div>

      <header className={whatsappUrl ? 'site-header site-header-with-contact' : 'site-header'}>
        <div className="page-shell flex h-[76px] items-center justify-between gap-5">
          <button className="brand-lockup" onClick={() => scrollTo('home')} aria-label="INJ EXPORTS home">
            <img src="/inj-logo.webp" alt="INJ EXPORTS — Global Quality, Global Trust" />
          </button>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
            {navItems.map(([label, id]) => (
              <button key={id} className="nav-link" onClick={() => scrollTo(id)}>{t(label)}</button>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <label className="language-select">
              <Globe2 size={15} strokeWidth={1.8} />
              <select aria-label="Choose language" value={language} onChange={(event) => { setLanguage(event.target.value as Language); track("LanguageSelection", { language: event.target.value }); }}>
                <option value="EN">EN</option>
                <option value="தமிழ்">தமிழ்</option>
                <option value="हिन्दी">हिन्दी</option>
                {([["te", "తెలుగు"], ["ml", "മലയാളം"], ["kn", "ಕನ್ನಡ"]] as const).filter(([id]) => languages.has(id) || language === id).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <button className="icon-button header-cart" onClick={() => setIsCartOpen(true)} aria-label={`Open cart with ${cartCount} items`}>
              <ShoppingBag size={16} strokeWidth={1.8} /><span>{t("Cart")}</span>
              {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
            </button>
            <button className="button button-dark header-buy" onClick={() => purchasable ? scrollTo('purchase') : openRetailEnquiry()}>{purchaseLabel} <ArrowUpRight size={16} /></button>
            <button className="icon-button lg:hidden" onClick={() => setIsMobileMenuOpen((open) => !open)} aria-label="Toggle menu" aria-expanded={isMobileMenuOpen}>
              {isMobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
        {whatsappUrl && <div className="page-shell header-contact">
          <a className="header-whatsapp" href={whatsappUrl} onClick={() => track('WhatsAppClick')}>
            <MessageCircle size={16} aria-hidden="true" />
            <span>WhatsApp <bdi>{whatsappNumber}</bdi></span>
          </a>
        </div>}
        {isMobileMenuOpen && (
          <nav className="mobile-nav lg:hidden" aria-label="Mobile navigation">
            {navItems.map(([label, id]) => (
              <button key={id} onClick={() => scrollTo(id)}>{t(label)}<ChevronRight size={16} /></button>
            ))}
            <button className="mobile-buy" onClick={() => { if (purchasable) scrollTo('purchase'); else openRetailEnquiry(); setIsMobileMenuOpen(false); }}>{purchaseLabel} <ArrowUpRight size={16} /></button>
          </nav>
        )}
      </header>

      <main>
        <section id="home" className="hero-section section-anchor">
          <div className="page-shell hero-grid">

            <m.div className="hero-copy" initial={reduceMotion ? false : { y: 8 }} animate={{ y: 0 }} transition={{ duration: 0.25 }}>
              <div className="eyebrow"><span className="eyebrow-line" />{t(copy.eyebrow)}</div>
              <h1>{product?.name || productName}</h1>
              <p className="hero-kicker">{t(copy.headline)}</p>
              <p className="body-lead">{product?.description ? t(product.description) : t(copy.support)}</p>
              <div id="purchase" className="purchase-panel section-anchor">{purchaseControls}</div>
              <button className="text-link" onClick={() => scrollTo('ingredients')}>{t(copy.explore)} <ArrowRight size={16} /></button>
            </m.div>
            <div className="product-gallery" role="region" aria-label="INJ Calcium Booster product gallery"
              onMouseEnter={() => setGalleryHovered(true)} onMouseLeave={() => setGalleryHovered(false)}
              onFocusCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget) && !event.target.closest('.gallery-rotation')) setGalleryPaused(true);
              }}
              onKeyDown={(event) => {
                if (galleryCount < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
                event.preventDefault();
                chooseSlide(activeSlide + (event.key === 'ArrowRight' ? 1 : -1));
              }}>
              <div className={'gallery-main' + (showConcept ? ' concept-gallery' : '') + (showConcept && activeSlide === 0 ? ' concept-front' : '')}>
                <img key={currentImage.src} className="gallery-asset" src={currentImage.src} alt={currentImage.alt} fetchPriority={activeSlide === 0 ? 'high' : 'auto'} />
                {galleryCount > 1 && <>
                  <button className="gallery-arrow gallery-prev" onClick={() => chooseSlide(activeSlide - 1)} aria-label={t('Previous product photo')}><ChevronLeft size={21} /></button>
                  <button className="gallery-arrow gallery-next" onClick={() => chooseSlide(activeSlide + 1)} aria-label={t('Next product photo')}><ChevronRight size={21} /></button>
                </>}
                {showConcept && <span className="concept-caption">{t('Packaging concept')}</span>}
                <button className="gallery-zoom" onClick={() => setIsImageZoomOpen(true)} aria-label="Enlarge product photo"><ZoomIn size={16} /><span>{t("View")}</span></button>
              </div>
              {galleryCount > 1 && <div className="gallery-thumbs">
                {brandGallery.map((asset, index) => <button key={asset.src} aria-label={asset.label} aria-pressed={currentImage.src === asset.src}
                  className={currentImage.src === asset.src ? 'gallery-thumb selected' : 'gallery-thumb'} onClick={() => chooseSlide(index)}>
                  <img src={asset.src} alt="" width={64} height={64} loading="lazy" />
                </button>)}
                {!reduceMotion && <button type="button" className="gallery-rotation" onClick={() => setGalleryPaused(!galleryPaused)}
                  aria-label={t(galleryPaused ? 'Play product slideshow' : 'Pause product slideshow')}>
                  {galleryPaused ? <Play size={15} /> : <Pause size={16} />}
                </button>}
              </div>}
            </div>
          </div>
        </section>

        <section className="routine-section section-anchor" id="benefits">
          <div className="page-shell">
            <h2>{t('Nutrition for different routines')}</h2>
            <div className="routine-grid">
              {routines.map(({ icon: Icon, image, alt, title, text }) => <article key={title}>
                <img className="routine-photo" src={image} alt={t(alt)} width={768} height={512} loading="lazy" decoding="async" />
                <div className="routine-copy">
                  <Icon size={23} strokeWidth={1.5} aria-hidden="true" />
                  <h3>{t(title)}</h3>
                  <p>{t(text)}</p>
                </div>
              </article>)}
            </div>
          </div>
        </section>

        <section className="formula-section section-anchor" id="ingredients">
          <div className="page-shell formula-layout">
            <div id="nutrition" className="formula-heading section-anchor">
              <h2>{t('Ingredients & nutrition')}</h2>
              <p>{t('Review the ingredient list, serving information and label guidance in one place.')}</p>
            </div>
            <div className="formula-panels">
              <section className="formula-panel">
                <h3>{t('Ingredients')}</h3>
                {product?.ingredients ? <div className="formula-ingredients">{t(product.ingredients)}</div>
                  : <p>{t('The ingredient list is pending label verification.')}</p>}
              </section>
              <section className="formula-panel">
                <h3>{t('Nutrition per serving')}</h3>
                {product?.nutrition_facts.length ? <table className="nutrition-declaration">
                  <thead><tr><th>{t('Nutrient')}</th><th>{t('Amount')}</th><th>{t('Serving basis')}</th></tr></thead>
                  <tbody>{product.nutrition_facts.map((fact) => <tr key={fact.nutrient + fact.serving_note}><th scope="row">{fact.nutrient}</th><td>{fact.amount}</td><td>{fact.serving_note}</td></tr>)}</tbody>
                </table> : <p>{t('Nutrition values are pending label verification.')}</p>}
              </section>
              <section className="formula-panel">
                <h3>{t('Allergens & precautions')}</h3>
                {product?.allergens ? <p><strong>{t('Allergens')}</strong> {t(product.allergens)}</p>
                  : <p>{t('Allergen information is pending label verification.')}</p>}
                {product?.precautions && <p><strong>{t('Precautions')}</strong> {t(product.precautions)}</p>}
              </section>
            </div>
            {(fssai || gtins.length > 0 || registrationNotes) && <section className="formula-panel product-registration" aria-labelledby="registration-title">
              <h3 id="registration-title">{t('Product registration & identifiers')}</h3>
              {(fssai || gtins.length > 0) && <dl>
                {fssai && <div><dt>{t('FSSAI licence / registration no.')}</dt><dd>{fssai}</dd></div>}
                {gtins.map(({ pack, number }) => <div key={pack + number}>
                  <dt>{t('GTIN')} · {pack}</dt><dd>{number}</dd>
                </div>)}
              </dl>}
              {registrationNotes && <p>{registrationNotes}</p>}
            </section>}
            <div className="formula-details">
              <details>
                <summary>{t('General nutrition guide')}</summary>
                <p>{t('These are general nutritional roles. Check the verified product label for the actual formula.')}</p>
                <dl>{nutritionRows.map(([nutrient, role]) => <div key={nutrient}><dt>{t(nutrient)}</dt><dd>{t(role)}</dd></div>)}</dl>
              </details>
            </div>
          </div>
        </section>

        <section className="how-section section-anchor" id="how-to-use" aria-labelledby="preparation-title">
          <div className="page-shell preparation-shell">
            <div className="preparation-heading">
              <h2 id="preparation-title">{t('Preparation method')}</h2>
              {!reduceMotion && (
                <button
                  type="button"
                  className="icon-button preparation-toggle"
                  aria-label={t(preparationPaused ? 'Play preparation animation' : 'Pause preparation animation')}
                  onClick={() => setPreparationPaused(!preparationPaused)}
                >
                  {preparationPaused ? <Play size={16} /> : <Pause size={16} />}
                </button>
              )}
            </div>
            <div className="preparation-stage" ref={preparationStage} data-paused={preparationPaused || !preparationVisible} aria-hidden="true">
              <div className="preparation-route" />
              <div className="preparation-traveller">
                <span className="preparation-halo" />
                <span className="preparation-surface-shadow" />
                <div className="preparation-glass">
                  <span className="preparation-spoon" />
                  <span className="preparation-straw" />
                  <span className="preparation-tumbler"><span className="preparation-liquid" /></span>
                  <span className="preparation-scoop" />
                  <span className="preparation-powder" />
                  <span className="preparation-pour"><Milk size={32} strokeWidth={1.5} /></span>
                  <span className="preparation-splash" />
                  <span className="preparation-swirl" />
                  <span className="preparation-spark"><Check size={15} strokeWidth={2.5} /></span>
                </div>
              </div>
            </div>
            <ol className="steps-grid" role="list">
              {preparationSteps.map(({ icon: Icon, start, title, text }) => (
                <li className="step-item" key={title}>
                  <h3>
                    <span className="preparation-static-step"><Icon size={18} aria-hidden="true" />{t(title)}</span>
                    <button className="preparation-step-button" type="button" onClick={() => previewPreparationStep(start)}>
                      <Icon size={18} aria-hidden="true" />{t(title)}
                    </button>
                  </h3>
                  <p>{t(text)}</p>
                </li>
              ))}
            </ol>
            <p className="step-note">{t('Follow the serving directions and precautions printed on the approved packaging.')}</p>
            {mediaUrl(media?.preparation) && <img className="editorial-photo" src={media?.preparation} alt={t('INJ Calcium Booster preparation')} loading="lazy" />}
          </div>
        </section>

        <section className="partnership-section section-anchor" id="bulk-orders">
          <div className="page-shell partnership-shell">
            <div className="partnership-intro"><div className="section-overline light">Business partnerships</div><h2>Grow with<br /><em>{t("INJ EXPORTS.")}</em></h2><p>{t("We welcome enquiries from healthcare establishments, pharmacies, distributors, wholesalers and business partners interested in exploring retail and bulk supply opportunities.")}</p><button className="button button-gold" onClick={() => setActiveCategory('distributor')}>Become a business partner <ArrowUpRight size={17} /></button>{whatsappUrl && <a className="text-link bulk-whatsapp" onClick={() => track('WhatsAppClick')} href={'https://wa.me/' + whatsapp + '?text=' + encodeURIComponent('Hello INJ EXPORTS, I am interested in distributor and bulk order opportunities. Please share the details.')}>Ask on WhatsApp <MessageCircle size={16} /></a>}</div>
            <div className="category-grid">
              {categories.map(({ key, label, icon: Icon }) => <button key={key} className="category-item" onClick={() => setActiveCategory(key)}><Icon size={25} strokeWidth={1.3} /><span>{label}</span><ArrowUpRight size={16} /></button>)}
            </div>
          </div>
        </section>

        <details className="page-shell brand-story section-anchor" id="about">
          <summary>{t('About INJ EXPORTS')}</summary>
          <div className="brand-story-grid">
            <img src={mediaUrl(media?.founder) || '/inj-founder.webp'} alt="Jaisankar S, founder of INJ EXPORTS" loading="lazy" />
            <div><h2>INJ EXPORTS</h2><p>{t('INJ EXPORTS works across health and nutrition, fashion and apparel, education, and leadership development.')}</p>
              <p>{t('Jaisankar S founded INJ EXPORTS after working across garments, exports and marketing.')}</p></div>
          </div>
        </details>

        {Boolean(product?.reviews.length) && <section className="reviews-section"><div className="page-shell">
          <h2>{t("Real Experiences. Real Feedback.")}</h2>
          <div className="reviews-grid">{product?.reviews.map((review) => <article key={review.id}>
            <p aria-label={review.rating + ' out of 5 stars'}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</p>
            <p>{review.review_text}</p><strong>{review.customer_name}</strong><small>{t("Verified purchase")}</small>
          </article>)}</div>
        </div></section>}
        <section className="faq-section">
          <div className="page-shell faq-grid"><div><div className="section-overline">Questions, answered</div><h2>Clarity before<br /><em>{t("commitment.")}</em></h2><p>{t("We are building the public experience around honest information. Product-specific answers will be published only after they are verified.")}</p></div><div className="faq-list">{faqs.map(([question, answer], index) => <div className={`faq-item ${faqOpen === index ? 'open' : ''}`} key={question}><button aria-expanded={faqOpen === index} onClick={() => setFaqOpen(faqOpen === index ? null : index)}><span>{t(question)}</span>{faqOpen === index ? <Minus size={17} /> : <Plus size={17} />}</button>{faqOpen === index && <p>{t(answer)}</p>}</div>)}</div></div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="page-shell footer-grid">
          <div className="footer-brand"><img src="/inj-logo.webp" alt="INJ EXPORTS" loading="lazy" /><p>{t("Global Quality. Global Trust.")}</p><p>{t("Building Health. Creating Leaders.")}</p>
            <div className="social-row">{([['Instagram', contact?.instagram, Instagram], ['Facebook', contact?.facebook, Facebook], ['LinkedIn', contact?.linkedin, Linkedin]] as const).map(([label, url, Icon]) => url?.startsWith('https://') && <a key={label} href={url} aria-label={label}><Icon size={17} /></a>)}</div></div>
          <div className="footer-column"><span className="footer-label">{t("Explore")}</span>{navItems.map(([label, id]) => <button key={id} onClick={() => scrollTo(id)}>{t(label)}</button>)}</div>
          <div className="footer-column"><span className="footer-label">{t("Connect")}</span>
            <button onClick={() => setActiveCategory('distributor')}>Bulk orders</button><button onClick={openRetailEnquiry}>Product enquiry</button>
            {contact?.email && <a href={'mailto:' + contact.email}>{contact.email}</a>}
            {contact?.phone && <a href={'tel:' + contact.phone}>{contact.phone}</a>}{contact?.hours && <p>{contact.hours}</p>}
            <button onClick={() => setIsCheckoutOpen(true)}>{t('Track your latest order')}</button>
          </div>
          <div className="footer-column footer-address"><span className="footer-label">{t("Office address")}</span><p>1st Floor, Guna Topview Complex,<br />M.C. Road, Sathiyamangalam Village &amp; Post,<br />Anaicut Block, Vellore,<br />Tamil Nadu – 632114, India.</p>
          {typeof settings.regulatory === 'string' && <p>{settings.regulatory}</p>}</div>
        </div>
        <div className="page-shell footer-bottom"><span>© {new Date().getFullYear()} INJ EXPORTS. All rights reserved.</span>
          <div className="footer-policies">{policies.map((entry) => <button key={entry.policy_key} onClick={() => setPolicy(entry)}>{t(entry.title)}</button>)}<button onClick={() => { disableAnalytics(); localStorage.removeItem('inj-consent'); setConsent(''); }}>Privacy preferences</button></div>
        </div>
      </footer>
      {policy && <Drawer title={t(policy.title)} onClose={() => setPolicy(undefined)}><div className="drawer-content whitespace-pre-wrap">{t(policy.body)}</div></Drawer>}
      {!overlayOpen && !consent && <div className="privacy-notice" aria-label="Privacy preferences"><p>{t("Allow optional campaign attribution and analytics?")}</p><button onClick={() => setPrivacy('no')}>Decline</button><button onClick={() => setPrivacy('yes')}>Allow</button></div>}
      {!overlayOpen && consent && sticky && <div className="mobile-purchase-bar"><div><small>{t("INJ Calcium Booster")}</small><strong>{purchasable && pack?.price ? money(pack.price * orderQuantity) : t('Price on request')}</strong></div>
        {purchasable && <button onClick={() => buy(false)}>{t('Add to cart')}</button>}
        {(!purchasable || onlineSales) && <button onClick={() => buy(true)}>{purchaseLabel}</button>}</div>}

      {isCartOpen && <Drawer title="Your cart" onClose={() => setIsCartOpen(false)}><div className="drawer-content">
        {cart.length === 0 ? <div className="empty-drawer"><ShoppingBag size={28} strokeWidth={1.2} /><h3>{t("Your cart is empty")}</h3><button className="text-link" onClick={() => { setIsCartOpen(false); scrollTo('home'); }}>See product options <ArrowRight size={15} /></button></div>
          : <>{cart.map((item) => <div className="cart-item" key={item.id}>
            <div className="cart-item-image">{publishedGallery[0] ? <img src={publishedGallery[0].src} alt="" /> : <Leaf size={20} />}</div>
            <div><strong>{product?.name || productName}</strong><small>{item.variant.label} · {money(item.variant.price!)}</small>
              <div className="cart-qty"><button aria-label="Decrease quantity" onClick={() => updateCartQuantity(item.id, -1)}><Minus size={13} /></button>
                <span>{item.quantity}</span><button aria-label="Increase quantity" onClick={() => updateCartQuantity(item.id, 1)}><Plus size={13} /></button></div></div>
            <button className="remove-cart" aria-label="Remove item" onClick={() => setCartItems((items) => items.filter((line) => line.id !== item.id))}><X size={16} /></button>
          </div>)}<div className="checkout-summary"><div><strong>{t("Subtotal")}</strong><strong>{money(cartSubtotal)}</strong></div><p>{t(cartCanCheckout ? "Shipping and discounts are calculated at checkout." : checkoutEnabled ? "Review cart quantities and add currently available packs to check out." : "Online checkout is coming soon.")}</p></div>
          {cartCanCheckout && <button className="button button-dark drawer-cta" onClick={() => startCheckout(cart.map(({ id, quantity }) => ({ id, quantity })), true)}>Proceed to checkout <ArrowRight size={16} /></button>}</>}
      </div></Drawer>}
      {isCheckoutOpen && <Drawer title={t('Checkout & order status')} onClose={() => { setIsCheckoutOpen(false); setCheckoutLines([]); }}>
        <Suspense fallback={<p className="drawer-content" role="status">{t("Loading checkout…")}</p>}><Checkout lines={checkoutLines} commerce={commerce} t={t} onConfirmed={(order, currentCheckout) => {
          if (order.payment_status === 'paid') track("Purchase", { value: order.total_amount, currency: "INR" }, order.order_number);
          if (!currentCheckout) return;
          if (checkoutUsesCart) setCartItems((items) => items.flatMap((item) => {
            const remaining = item.quantity - (checkoutLines.find((line) => line.id === item.id)?.quantity ?? 0);
            return remaining > 0 ? [{ ...item, quantity: remaining }] : [];
          }));
          setCheckoutLines([]);
        }} /></Suspense>
      </Drawer>}

      {isImageZoomOpen && currentImage && (
        <div
          className="modal-backdrop image-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsImageZoomOpen(false);
          }}
        >
          <div className="image-modal" role="dialog" aria-modal="true" aria-label={currentImage.label}>
            <button className="modal-close" onClick={() => setIsImageZoomOpen(false)} aria-label="Close zoom">
              <X size={19} />
            </button>
            <img src={currentImage.src} alt={currentImage.alt} />
            <span>{currentImage.label}</span>
          </div>
        </div>
      )}

      {activeCategory && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveCategory(null); }}><div className="enquiry-modal" role="dialog" aria-modal="true" aria-labelledby="enquiry-title"><button className="modal-close" onClick={() => { setActiveCategory(null); setEnquiryStatus('idle'); }} aria-label="Close enquiry"><X size={19} /></button>{enquiryStatus === 'sent' ? <div className="success-state"><div className="success-icon"><Check size={22} /></div><div className="section-overline">Enquiry received</div><h2>{t("Thank you for reaching out.")}</h2><p>{t("Your details have been shared with the INJ EXPORTS team. We will follow up using the contact information provided.")}</p><button className="button button-dark" onClick={() => { setActiveCategory(null); setEnquiryStatus('idle'); setEnquiry(initialEnquiry); }}>Close <ArrowRight size={16} /></button></div> : <><div className="section-overline">{activeCategory === 'retail' ? 'Product enquiry' : categories.find(({ key }) => key === activeCategory)?.label}</div><h2 id="enquiry-title">Start a<br /><em>{t("conversation.")}</em></h2><p className="modal-intro">{activeCategory === "retail" ? "Leave your contact details and tell us what you would like to know." : "Tell us about your organization and your supply requirements."}</p><form onSubmit={handleEnquirySubmit} className="enquiry-form"><div className="form-row"><label>{t('Full name')}<input required value={enquiry.fullName} onChange={(event) => setEnquiry({ ...enquiry, fullName: event.target.value })} /></label>{activeCategory !== 'retail' && <label>{t('Organization name')}<input required value={enquiry.organizationName} onChange={(event) => setEnquiry({ ...enquiry, organizationName: event.target.value })} /></label>}</div><div className="form-row"><label>{t('Phone number')}<input required value={enquiry.phone} onChange={(event) => setEnquiry({ ...enquiry, phone: event.target.value })} /></label><label>{t('Email address')}<input type="email" value={enquiry.email} onChange={(event) => setEnquiry({ ...enquiry, email: event.target.value })} /></label></div><div className="form-row"><label>{t('City and state')}<input required value={enquiry.cityState} onChange={(event) => setEnquiry({ ...enquiry, cityState: event.target.value })} /></label>{activeCategory !== 'retail' && <label>{t('Expected quantity')}<input value={enquiry.expectedQuantity} onChange={(event) => setEnquiry({ ...enquiry, expectedQuantity: event.target.value })} /></label>}</div><label>{t('Additional requirements')}<textarea rows={3} value={enquiry.additionalRequirements} onChange={(event) => setEnquiry({ ...enquiry, additionalRequirements: event.target.value })} /></label>{enquiryStatus === 'error' && <p className="form-error">{t("We could not send your enquiry. Check your contact details or try again shortly.")}</p>}<button className="button button-dark" type="submit" disabled={enquiryStatus === 'sending'}>{enquiryStatus === 'sending' ? 'Sending…' : t('Send enquiry')} <Send size={16} /></button></form></>}</div></div>}
    </div></LazyMotion>
  );
}

function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="drawer-layer"><button className="drawer-scrim" onClick={onClose} aria-label="Close panel" tabIndex={-1} /><aside className="drawer-panel" role="dialog" aria-modal="true" aria-label={title}><div className="drawer-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label={`Close ${title}`}><X size={19} /></button></div>{children}</aside></div>;
}

export default App;
