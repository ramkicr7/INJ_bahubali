-- Prevent authenticated customers from assigning their own administrator role.
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Administrators manage profiles" on public.profiles for all to authenticated
  using (private.is_admin()) with check (private.is_admin());
grant select on public.profiles to service_role;

alter table public.business_enquiries drop constraint business_enquiries_category_check;
alter table public.business_enquiries add constraint business_enquiries_category_check
  check (category in ('retail','hospital','pharmacy','distributor','wholesaler'));
drop policy if exists "Visitors can submit business enquiries" on public.business_enquiries;
create policy "Admins can insert enquiries" on public.business_enquiries for insert to authenticated
  with check (private.is_admin());
revoke insert on public.business_enquiries from anon;

grant select (language_code,content_key,content_value,review_status) on public.translations to anon;
create policy "Visitors read published translations" on public.translations for select to anon, authenticated
  using (review_status = 'published');

alter table public.orders add column tracking_number text;
alter table public.orders add column invoice_path text;
alter table public.orders add column payment_method text not null default 'razorpay'
  check (payment_method in ('razorpay','cod'));
alter table public.orders add column attribution jsonb not null default '{}';
alter table public.business_enquiries add column attribution jsonb not null default '{}';
alter table public.reviews add column purchase_hash text unique;
alter table public.reviews add constraint verified_review_publication
  check (not is_published or is_verified_purchase) not valid;
alter table public.order_items add column variant_id uuid references public.product_variants(id) on delete set null;
create unique index checkout_provider_order on public.payments(provider_order_id) where provider_order_id is not null;
create unique index checkout_provider_payment on public.payments(provider_payment_id) where provider_payment_id is not null;
revoke update on public.orders from authenticated;
grant update (order_status,tracking_number,invoice_path) on public.orders to authenticated;

create table private.request_limits (
  bucket text not null, window_start timestamptz not null, hits int not null,
  primary key (bucket, window_start)
);

create function public.store_limit(bucket_key text, max_hits int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare count_hits int;
begin
  delete from private.request_limits where window_start < now() - interval '1 day';
  insert into private.request_limits values (bucket_key, date_trunc('hour', now()), 1)
  on conflict (bucket, window_start) do update set hits = request_limits.hits + 1
  returning hits into count_hits;
  return count_hits <= max_hits;
end $$;

create function public.store_quote(lines jsonb, coupon_code text, destination text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  line record; item record; coupon record; items jsonb := '[]';
  subtotal numeric := 0; shipping numeric; discount numeric := 0; coupon_id uuid;
  config jsonb;
begin
  select setting_value into config from public.site_settings where setting_key = 'commerce' and is_public;
  if config is null or config->'enabled' is distinct from 'true'::jsonb or coalesce(config->>'seller','') = ''
     or coalesce(config->>'shipping_amount','') !~ '^[0-9]{1,6}(\.[0-9]{1,2})?$'
     or not coalesce(config->'states' ? destination, false) then
    raise exception 'Delivery is unavailable for this address.';
  end if;
  shipping := (config->>'shipping_amount')::numeric;
  if jsonb_array_length(lines) not between 1 and 20 then raise exception 'Invalid cart.'; end if;
  for line in select * from jsonb_to_recordset(lines) as x(id uuid, quantity int) order by id loop
    select v.id, v.product_id, p.name, v.label, v.price, v.inventory into item
    from public.product_variants v join public.products p on p.id = v.product_id
    where v.id = line.id and v.is_published and p.is_published
      and p.slug = 'inj-calcium-booster' and p.currency = 'INR' and p.availability = 'available'
    for update of v;
    if not found or line.quantity is null or line.quantity not between 1 and 99
       or coalesce(item.price,0) <= 0 or coalesce(item.inventory,0) < line.quantity
       or items @> jsonb_build_array(jsonb_build_object('id',line.id)) then
       raise exception 'A pack in your cart is unavailable in this quantity.';
    end if;
    subtotal := subtotal + item.price * line.quantity;
    items := items || jsonb_build_array(to_jsonb(item) - 'inventory' || jsonb_build_object('quantity',line.quantity));
  end loop;
  if coalesce(coupon_code,'') <> '' then
    select * into coupon from public.coupons where upper(code) = upper(coupon_code)
      and is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
      and (max_uses is null or used_count < max_uses) for update;
    if not found then raise exception 'This coupon is unavailable.'; end if;
    coupon_id := coupon.id;
    discount := least(subtotal, round(case when coupon.discount_type = 'percentage'
      then subtotal * coupon.discount_value / 100 else coupon.discount_value end,2));
  end if;
  if subtotal + shipping - discount < 1 then raise exception 'Online payment requires a total of at least ₹1.'; end if;
  return jsonb_build_object('items',items,'subtotal',subtotal,'shipping',shipping,
    'discount',discount,'total',subtotal + shipping - discount,'coupon',coupon_id,'seller',config->>'seller',
    'cod',coalesce(config->'cod' = 'true'::jsonb,false));
end $$;

create function public.store_order(receipt text, gateway_order text, lines jsonb, coupon_code text,
  address jsonb, expected jsonb, campaign jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare q jsonb; item jsonb; order_id uuid;
begin
  q := public.store_quote(lines,coupon_code,address->>'state');
  if q <> expected then raise exception 'The order total changed. Review your cart and try again.'; end if;
  if gateway_order is null and not (q->>'cod')::boolean then raise exception 'Cash on delivery is unavailable.'; end if;
  insert into public.orders(order_number,customer_name,customer_email,customer_phone,notes,
    subtotal,shipping_amount,discount_amount,total_amount,attribution,payment_method,order_status)
  values(receipt,address->>'name',address->>'email',address->>'phone',address->>'notes',
    (q->>'subtotal')::numeric,(q->>'shipping')::numeric,(q->>'discount')::numeric,(q->>'total')::numeric,campaign,
    case when gateway_order is null then 'cod' else 'razorpay' end,
    case when gateway_order is null then 'confirmed' else 'pending' end)
  returning id into order_id;
  for item in select value from jsonb_array_elements(q->'items') loop
    update public.product_variants set inventory = inventory - (item->>'quantity')::int where id = (item->>'id')::uuid;
    insert into public.order_items(order_id,product_id,variant_id,product_name,variant_label,quantity,unit_price,line_total)
      values(order_id,(item->>'product_id')::uuid,(item->>'id')::uuid,item->>'name',item->>'label',
      (item->>'quantity')::int,(item->>'price')::numeric,(item->>'price')::numeric * (item->>'quantity')::int);
  end loop;
  update public.coupons set used_count = used_count + 1 where id = (q->>'coupon')::uuid;
  insert into public.customer_addresses(order_id,house_or_flat,street_address,area,city,state,pin_code)
    values(order_id,address->>'house',address->>'street',address->>'area',address->>'city',address->>'state',address->>'pin');
  if gateway_order is not null then
    insert into public.payments(order_id,provider_order_id,amount) values(order_id,gateway_order,(q->>'total')::numeric);
  end if;
  return order_id;
end $$;

create table public.order_audit (
  id bigint generated always as identity primary key,
  order_id uuid not null,
  order_status text not null,
  payment_status text not null,
  actor uuid,
  created_at timestamptz not null default now()
);
alter table public.order_audit enable row level security;
revoke all on public.order_audit from anon, authenticated;
grant select on public.order_audit to authenticated;
create policy "Admins read order audit" on public.order_audit for select to authenticated using (private.is_admin());
create function private.audit_order() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.order_audit(order_id,order_status,payment_status,actor)
    values(new.id,new.order_status,new.payment_status,auth.uid());
  return new;
end $$;
create trigger audit_order after insert or update of order_status,payment_status on public.orders
  for each row execute function private.audit_order();

create function public.store_capture(gateway_order text, gateway_payment text, paise bigint, event_id text)
returns boolean language plpgsql set search_path = '' as $$
declare p public.payments;
begin
  select * into p from public.payments where provider_order_id = gateway_order for update;
  if not found or p.amount * 100 <> paise then raise exception 'Payment does not match an order.'; end if;
  if p.status = 'captured' then return p.provider_payment_id = gateway_payment; end if;
  if p.status <> 'created' then return false; end if;
  update public.payments set status = 'captured', provider_payment_id = gateway_payment,
    signature_verified = true, webhook_event_id = event_id where id = p.id;
  update public.orders set payment_status = 'paid',
    order_status = case when order_status = 'pending' then 'confirmed' else order_status end,
    updated_at = now() where id = p.order_id;
  return true;
end $$;

revoke execute on function public.store_limit(text,int), public.store_quote(jsonb,text,text),
  public.store_order(text,text,jsonb,text,jsonb,jsonb,jsonb), public.store_capture(text,text,bigint,text)
  from public, anon, authenticated;
grant execute on function public.store_limit(text,int), public.store_quote(jsonb,text,text),
  public.store_order(text,text,jsonb,text,jsonb,jsonb,jsonb), public.store_capture(text,text,bigint,text) to service_role;

insert into storage.buckets(id,name,public) values('store-media','store-media',true)
on conflict (id) do nothing;
create policy "Administrators upload store media" on storage.objects for insert to authenticated
  with check (bucket_id = 'store-media' and private.is_admin());
insert into storage.buckets(id,name,public) values('store-invoices','store-invoices',false)
on conflict (id) do nothing;
create policy "Administrators upload private invoices" on storage.objects for insert to authenticated
  with check (bucket_id = 'store-invoices' and private.is_admin());
create policy "Administrators read private invoices" on storage.objects for select to authenticated
  using (bucket_id = 'store-invoices' and private.is_admin());

create function public.store_admin_totals() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'revenue', coalesce((select sum(total_amount) from public.orders where payment_status = 'paid'),0),
    'successful', (select count(*) from public.orders where payment_status = 'paid'),
    'pending', (select count(*) from public.orders where order_status = 'pending'),
    'sales', coalesce((select sum(i.quantity) from public.order_items i join public.orders o on o.id = i.order_id where o.payment_status = 'paid'),0)
  );
$$;
revoke execute on function public.store_admin_totals() from public, anon;
grant execute on function public.store_admin_totals() to authenticated;

