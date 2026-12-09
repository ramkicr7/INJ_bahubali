# INJ EXPORTS storefront

The React storefront serves one product at `/`. The protected administration workspace is at `/admin`.

For Meta Ads, set the destination to the deployed storefront URL. The root opens on the Calcium Booster gallery and purchase controls. Example campaign URL using a placeholder domain:

```text
https://www.your-domain.example/?utm_source=meta&utm_medium=paid_social&utm_campaign=calcium_booster&utm_content=creative_a
```

Use non-sensitive campaign names. The gallery uses four labelled views of the AI packaging concept until published product photos are available. Add the approved pack photography in the product gallery before running ads. The media was made with the available image generator, without connecting a Meta AI account or an advertising budget.

## Local development

1. Install Node.js compatible with Vite 7, then run `npm ci`.
2. Copy `.env.example` to `.env.local` and enter the Supabase project URL and its publishable or anon key. Keep service-role, payment, email and translation keys off the frontend.
3. Run `npm run dev`. Verify with `npm run typecheck`, `npm run lint` and `npm run build`. Use `npm run preview` for the built site.

## Supabase and admin

1. Link the Supabase CLI to a staging project, run `supabase db push`, and deploy `supabase functions deploy store --no-verify-jwt`. This function serves guest checkout, public forms and signed Razorpay webhooks. Its administrative work uses the Edge Function's injected service-role key.
2. Set `STORE_ORIGIN` to the exact public origin, with no trailing slash. Set it to the local Vite origin when serving the function locally. The deployment accepts a single browser origin.
3. Create an administrator through Supabase Auth. Provision the role from the SQL editor using the Auth user's UUID.

   ```sql
   insert into public.profiles (id, role) values ('AUTH_USER_UUID', 'admin')
   on conflict (id) do update set role = excluded.role;
   ```

4. Sign in at `/admin`. Create the product with slug `inj-calcium-booster`. Publish the product and individual packs only after their copy, prices, weights and stock are confirmed. Use pack records for genuine bundles. Upload original images under Product photographs. For larger images, prepare WebP or AVIF copies around the size they will display.
5. Publish verified label data, nutrition facts, approved translations and policies from the respective editors. Record the serving basis for each nutrition row. Keep the supplied values in the brief private pending label verification. Specify an approved legal seller and confirm the legal relationship among the names supplied in the brief before posting registration details.
6. Configure these **public** Site settings where applicable. Each key uses a JSON value. Omit unavailable settings and leave commerce disabled until checkout has been tested.

| Key | Value shape |
| --- | --- |
| `commerce` | `{"enabled":false,"seller":"","shipping_amount":null,"states":[],"cod":false}` |
| `contact` | Object with `email`, `phone`, `whatsapp` (international digits), `hours`, `facebook`, `instagram`, `linkedin` |
| `media` | Object with `founder`, `lifestyle`, `preparation` image URLs |
| `regulatory` | Object with `fssai` (14-digit string), `gtins` (array of objects with string fields `pack` and `number`), and optional `details` (approved publication copy). A legacy string stays in the footer. |
| `analytics` | Object with `pixel_id` and `ga_id` |

Create policies for privacy, terms, shipping, cancellation/refund, returns, and grievance contacts. Only published policies appear in the footer.

## Razorpay and fulfilment

Set Edge Function secrets `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`. Start with Razorpay test credentials. Register the webhook at `https://YOUR_PROJECT.supabase.co/functions/v1/store` for `payment.captured`. Enable automatic capture in the Razorpay dashboard and use the same webhook signing secret in both systems.

The server quotes current prices and stock, evaluates coupons and applies the configured state-level shipping rate. Stock and coupon uses are reserved transactionally when the order is created. Payment confirmation requires a captured Razorpay payment matching the order and amount. Audit rows record order status changes. Guests can check the most recent order from the same browser or use the private tracking link sent by email when email is configured. Optional COD creates a confirmed order with payment pending.

Checkout currently uses a fixed shipping charge for the configured states. PIN format validation is included. Carrier serviceability and carrier quotes require a shipping provider. Administrators can attach and retrieve approved invoice PDFs privately. Automatic tax invoice generation, refunds, inventory release for abandoned payments, and COD collection reconciliation are pending. Reconcile outstanding Razorpay orders before releasing inventory manually. Validate supported payment methods, failed payments, capture and duplicate webhook delivery in Razorpay test mode before switching to live credentials.

For optional order confirmation and enquiry notifications, set `RESEND_API_KEY`, `STORE_EMAIL_FROM` (a verified sender) and `STORE_ADMIN_EMAIL`. The webhook attempts email delivery after confirmed capture. Review photo uploads are pending.

## Analytics and translations

Configure Meta Pixel and GA4 with the public `analytics` setting. Analytics and campaign attribution require customer consent. For optional Meta Conversions API, set Edge Function secrets `META_PIXEL_ID`, `META_ACCESS_TOKEN` and `META_GRAPH_VERSION`. Match the server Pixel ID to the browser Pixel ID. Server Purchase events require a consented Meta click identifier and use the same event ID as browser Purchase events. No customer address or payment instrument data is sent to either analytics service.

English is the default. Tamil and Hindi have built-in storefront and form UI strings. For approved translations, add rows using the English phrase as the content key and `ta`, `hi`, `te`, `ml` or `kn` as the language code. Publish each row after review. Additional languages appear when published rows exist. Untranslated phrases fall back to English. Enter reviewed translations for remaining content. To enable optional AI drafting, set Edge Function secrets `OPENAI_API_KEY` and `OPENAI_TRANSLATION_MODEL`. Create a private `translation_sources` Site setting containing a JSON array of the exact public English phrases approved for translation. In the translation editor, enter a language and phrase and choose Draft with AI. Cached drafts remain private until approved and published. Keep legal, health, nutrition and allergen wording in human review.

## Deployment

Deploy the `dist` folder to a static HTTPS host and configure an SPA rewrite to `/index.html` for `/admin`. Preserve real file paths for assets, `robots.txt` and `sitemap.xml`. Set `VITE_SITE_URL` to your canonical HTTPS origin to enable public indexing and sitemap generation. Use `VITE_GOOGLE_SITE_VERIFICATION` if Search Console requires a verification tag.

The bundled logo and founder image originate from the existing project. Test the real Supabase and Razorpay integration, the legal policies, fulfilment coverage, consent and analytics, and mobile performance before publishing or sending paid traffic.

