/*
# Harden INJ EXPORTS public database grants

1. Change
- Removes broad anonymous table privileges that can exist as database defaults.
- Restores only the public operations needed by the storefront.
- Moves the administrator helper into a non-exposed schema while preserving its use inside row-level security policies.

2. Anonymous access
- Published products, variants, images, nutrition, reviews, public settings, and legal policies remain readable.
- Business enquiries remain insert-only for visitors.
- Orders, payments, addresses, coupons, profiles, translations, and administrator records are not reachable by the anonymous browser role.

3. Security
- The administrator helper is no longer exposed through the public API schema.
- Its fixed search path and administrator-only execution grant remain intact.
*/

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON public.products, public.product_variants, public.product_images, public.nutrition_facts, public.reviews, public.site_settings, public.legal_policies TO anon;
GRANT INSERT ON public.business_enquiries TO anon;

CREATE SCHEMA IF NOT EXISTS private;
ALTER FUNCTION public.is_admin() SET SCHEMA private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
