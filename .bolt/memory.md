# Project memory

## Product intent & audience

- Single-product e-commerce landing page for INJ Exports' "INJ Calcium Booster" (a multi-nutrient food, not a medicine; no medical claims allowed).
- Two journeys: D2C purchase (Meta Ad → landing → cart → Razorpay checkout → confirmation) and B2B enquiry (hospital/pharmacy/distributor/wholesale via partnership section).
- Audience skews mobile users arriving from Instagram/Facebook in-app browsers; performance prioritized accordingly.
- Brand statement: "Global Quality. Global Trust." / "Building Health. Creating Leaders."
- Footer needs: business divisions, contact info, office address, social links, verified registration details, copyright, and six legal policy links (Privacy, Terms, Shipping, Cancellation/Refund, Return, Contact & Grievance) as accessible modals or lightweight routes — main selling experience stays single-page.

## Brand personality & voice

- Premium, trustworthy, professional nutrition brand; compliance-cautious tone.
- Never invent prices, certifications, ingredients, testimonials, medical claims, or achievements; only verified content ships.
- No ad copy implying knowledge of customer medical conditions; no health data to ad platforms.
- Client preference: simple, clean styling over dense/busy visuals.

## Visual design & UX direction

- Vite + React + Tailwind, lucide-react icons, `@/` path alias.
- Font pairing chosen: **Playfair Display** (headings) + **DM Sans** (body) — cleaner, simplified visual styling per client feedback.
- Storefront stays a single scrolling page; sections: responsive hero, verified-information guardrails, nutrition education (accessible HTML, not screenshots), founder section (real photo, no AI faces), FAQs, business enquiry flow, cart drawer, checkout panels, mobile purchase bar.
- Multilingual headline/content switching; translations are DB-managed via admin.
- Animations: minimal — fade-ins, small upward reveals, smooth scroll, image zoom, cart drawer slide, FAQ accordion; 200–450ms; respect `prefers-reduced-motion`. No scroll hijacking, parallax, floating objects.
- Imagery: real lifestyle nutrition photo (breakfast-and-milk) in use; supplied logo and founder photo preserved unaltered; product packaging image still a clearly marked dev placeholder until client supplies real photos. AI image generation unavailable on current plan (paid plans only).
- Accessibility: readable contrast, keyboard nav, accessible forms/modals, clear validation errors, touch-friendly targets.
- Performance: WebP/AVIF, lazy-load below fold, hero image priority, low CLS, minimal JS; targets LCP <2.5s, CLS <0.1, INP <200ms.
- SEO: semantic HTML, OG tags, canonical, sitemap, robots.txt, Organization + Product structured data (verified info only, no fake reviews), prerendering for crawlers.

## Decisions, constraints & rationale

- Supabase backend with tables: profiles, products, product_variants, product_images, nutrition_facts, orders, order_items, payments, customer_addresses, coupons, business_enquiries, reviews, translations, site_settings, legal_policies.
- RLS enforced: anonymous read limited to published public content; business_enquiries insert-only for public; customer data isolated per user; admin operations behind non-public helper; role-based admin authorization on profiles.
- Admin at `/admin`, excluded from public nav; Supabase session-authenticated, restricted to accounts flagged as administrators.
- Dashboard sections built against real DB values: product management (full catalog fields incl. publication status), order management (7 statuses: pending/confirmed/processing/shipped/delivered/cancelled/refunded; CSV export), B2B enquiries (category, follow-up status, admin notes), content management (hero/founder photos, policies, translations, verification status), analytics (no fabricated stats).
- Checkout via Razorpay; Purchase event fired only after server-verified payment; Meta Pixel + Conversions API with deduped event IDs; GA4 events incl. WhatsApp clicks and language selection; UTM/fbclid attribution stored on orders/enquiries; consent controls required.
- Order/payment audit records, inventory validation, transactional order processing planned.
- README to cover Supabase setup, Razorpay, Meta Pixel, translations, env vars, admin access, deployment.
- Current status: simplified single-page storefront, cart/checkout UI, enquiry forms, admin workspace, and DB schema/policies done; new font pairing and lifestyle image applied; typecheck and production build pass.

## Open questions & assumptions

- Pending client input: real product photography (packaging image still placeholder), pricing, Razorpay credentials, verified nutrition data, legal policy content, Meta Pixel ID, GA4 credentials, additional brand/lifestyle assets.
- AI image generation deferred — available only on paid Bolt plans; client may upgrade or supply real photos.
- Legal policies must be reviewed and configured before launch; currently placeholder/gated.
- Exact admin account provisioning flow (who gets the admin profile flag) not yet defined.
- Conversions API backend only activates if credentials are supplied; tracking strategy for Purchase confirmation to be finalized with client.
- Social media links, registration details, and office address awaiting verified company data.