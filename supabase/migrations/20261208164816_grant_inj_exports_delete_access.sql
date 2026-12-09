/*
# Grant administrator delete access for INJ EXPORTS

1. Change
- Grants DELETE to the authenticated role for the storefront tables that have administrator-only delete policies.

2. Security
- Anonymous visitors receive no delete grant.
- Row level security continues to require `public.is_admin()` for every delete operation.

3. Important note
- The authenticated role is still limited by the administrator policy; a normal signed-in customer cannot delete operational or content records.
*/

GRANT DELETE ON public.profiles, public.products, public.product_variants, public.product_images, public.nutrition_facts, public.orders, public.order_items, public.payments, public.customer_addresses, public.coupons, public.business_enquiries, public.reviews, public.translations, public.site_settings, public.legal_policies TO authenticated;
