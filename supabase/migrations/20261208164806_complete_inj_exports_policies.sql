/*
# Complete INJ EXPORTS CRUD policies

1. Scope
- Adds explicit delete policies for every INJ EXPORTS table created by the storefront foundation migration.
- Keeps public visitor access limited to published content and enquiry submission.
- Keeps operational records restricted to administrators.

2. Security changes
- Every table now has separate policies for each CRUD verb.
- No policy grants public read access to customer orders, payment records, delivery addresses, coupons, translations, or administrator notes.
- Administrator checks continue to use the fixed-search-path `public.is_admin()` helper.

3. Important notes
- Delete access is intentionally limited to administrators and service-role backend processes.
- Public forms remain insert-only so visitors cannot read or alter other submissions.
*/

DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles" ON public.profiles FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
CREATE POLICY "Admins can delete products" ON public.products FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete variants" ON public.product_variants;
CREATE POLICY "Admins can delete variants" ON public.product_variants FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete images" ON public.product_images;
CREATE POLICY "Admins can delete images" ON public.product_images FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete nutrition" ON public.nutrition_facts;
CREATE POLICY "Admins can delete nutrition" ON public.nutrition_facts FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete orders" ON public.orders;
CREATE POLICY "Admins can delete orders" ON public.orders FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete order items" ON public.order_items;
CREATE POLICY "Admins can delete order items" ON public.order_items FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete payments" ON public.payments;
CREATE POLICY "Admins can delete payments" ON public.payments FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete customer addresses" ON public.customer_addresses;
CREATE POLICY "Admins can delete customer addresses" ON public.customer_addresses FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete coupons" ON public.coupons;
CREATE POLICY "Admins can delete coupons" ON public.coupons FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete enquiries" ON public.business_enquiries;
CREATE POLICY "Admins can delete enquiries" ON public.business_enquiries FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete reviews" ON public.reviews;
CREATE POLICY "Admins can delete reviews" ON public.reviews FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete translations" ON public.translations;
CREATE POLICY "Admins can delete translations" ON public.translations FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete settings" ON public.site_settings;
CREATE POLICY "Admins can delete settings" ON public.site_settings FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete legal policies" ON public.legal_policies;
CREATE POLICY "Admins can delete legal policies" ON public.legal_policies FOR DELETE TO authenticated USING (public.is_admin());
