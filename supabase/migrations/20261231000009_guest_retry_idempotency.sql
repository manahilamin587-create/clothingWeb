-- Phase 5 (Task 5.2): Retry-safe guest checkout, advisory-locked double-tap serialization,
-- server-enforced scope binding, DB-level checkout pause guard, and authorized replay tracking digest.

create or replace function public.place_order_tx(
  p_scope_key text,
  p_attempt_key text,
  p_request_fingerprint text,
  p_items jsonb,
  p_buyer_name text,
  p_buyer_email text,
  p_buyer_phone text,
  p_shipping_address text,
  p_city text,
  p_coupon_code text,
  p_payment_method text,
  p_expected_total_pkr integer,
  p_tracking_token_digest text,
  p_guest_session_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_effective_scope text;
  v_settings record;
  v_existing_attempt record;
  v_existing_order record;
  v_shipping record;
  v_coupon record;
  v_normalized_code text := upper(trim(coalesce(p_coupon_code, '')));
  v_req record;
  v_variant record;
  v_subtotal integer := 0;
  v_discount integer := 0;
  v_discounted integer := 0;
  v_delivery integer := 0;
  v_total integer := 0;
  v_order_id uuid;
  v_order_number text;
  v_payment_status text;
  v_reservation_exp timestamptz := null;
  v_provider_ref text := null;
  v_attempt_id uuid;
  v_item_count integer := 0;
  v_image_path text;
begin
  -- Enforce verified scope ownership at the database boundary
  if v_user_id is not null then
    v_effective_scope := 'user:' || v_user_id::text;
  else
    if p_guest_session_id is null or p_guest_session_id !~ '^[a-fA-F0-9]{32,64}$' then
      raise exception 'GUEST_SESSION_REQUIRED: Establish a checkout session before placing an order';
    end if;
    v_effective_scope := 'guest:' || lower(p_guest_session_id);
  end if;

  -- Basic validation
  if p_payment_method not in ('cod', 'online_sim') then
    raise exception 'INVALID_PAYMENT_METHOD: Unsupported payment method';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_ITEMS: Bag cannot be empty';
  end if;
  if length(trim(coalesce(p_attempt_key, ''))) < 6 then
    raise exception 'INVALID_ATTEMPT_KEY: Checkout attempt key is required';
  end if;
  if length(coalesce(p_tracking_token_digest, '')) <> 64 then
    raise exception 'INVALID_TOKEN_DIGEST: Tracking token digest must be 64 hex chars';
  end if;

  -- Serialize simultaneous double-taps for the same (scope, attempt_key)
  perform pg_advisory_xact_lock(hashtext(v_effective_scope || ':' || p_attempt_key));

  -- Check existing attempt FIRST so authorized retries can always recover an already-committed order
  select * into v_existing_attempt
  from public.checkout_attempts
  where scope_key = v_effective_scope and attempt_key = p_attempt_key
  for update;

  if found then
    if v_existing_attempt.request_fingerprint <> p_request_fingerprint then
      raise exception 'ATTEMPT_CONFLICT: Checkout attempt key already used with different request details';
    end if;

    if v_existing_attempt.order_id is not null then
      select * into v_existing_order from public.orders where id = v_existing_attempt.order_id;
      select provider_ref into v_provider_ref
      from public.payment_attempts
      where order_id = v_existing_order.id
      order by created_at desc
      limit 1;

      -- Issue a fresh digest-only tracking token for this authorized exact replay
      insert into public.order_tracking_tokens (order_id, token_digest, expires_at)
      values (v_existing_order.id, p_tracking_token_digest, now() + interval '30 days')
      on conflict (token_digest) do nothing;

      return jsonb_build_object(
        'replayed', true,
        'orderId', v_existing_order.id,
        'orderNumber', v_existing_order.order_number,
        'subtotalPkr', v_existing_order.subtotal_pkr,
        'discountPkr', v_existing_order.discount_pkr,
        'deliveryFeePkr', v_existing_order.delivery_fee_pkr,
        'totalPkr', v_existing_order.total_pkr,
        'currency', v_existing_order.currency,
        'paymentMethod', v_existing_order.payment_method,
        'paymentStatus', v_existing_order.payment_status,
        'fulfillmentStatus', v_existing_order.fulfillment_status,
        'estimatedDays', coalesce((select estimated_days from public.shipping_rules where lower(city) = lower(v_existing_order.city) limit 1), '2–4 business days'),
        'providerRef', v_provider_ref
      );
    end if;
  end if;

  -- Fail-closed DB check for emergency checkout pause (new orders only; retries above still recover!)
  select checkout_paused, checkout_pause_reason into v_settings
  from public.store_settings
  where id = 'default';

  if not found or v_settings.checkout_paused then
    raise exception 'CHECKOUT_PAUSED: %', coalesce(nullif(v_settings.checkout_pause_reason, ''), 'Checkout is temporarily paused');
  end if;

  -- Reserve attempt row for this transaction
  if v_existing_attempt.id is null then
    insert into public.checkout_attempts (scope_key, attempt_key, request_fingerprint)
    values (v_effective_scope, p_attempt_key, p_request_fingerprint)
    returning * into v_existing_attempt;
  end if;

  -- Validate supported city
  select * into v_shipping
  from public.shipping_rules
  where lower(city) = lower(trim(p_city)) and enabled = true
  limit 1;

  if not found then
    raise exception 'UNSUPPORTED_CITY: Delivery is currently supported in Lahore, Karachi, and Islamabad only';
  end if;

  -- Validate coupon if supplied
  if v_normalized_code <> '' then
    select * into v_coupon
    from public.coupons
    where code = v_normalized_code
    limit 1;

    if not found or not v_coupon.enabled then
      raise exception 'COUPON_INVALID: Promo code "%" is invalid or inactive', v_normalized_code;
    end if;
    if now() < v_coupon.starts_at then
      raise exception 'COUPON_INVALID: Promo code "%" is not active yet', v_normalized_code;
    end if;
    if v_coupon.ends_at is not null and now() >= v_coupon.ends_at then
      raise exception 'COUPON_EXPIRED: Promo code "%" has expired', v_normalized_code;
    end if;
  end if;

  -- Lock all requested variants in stable ID order
  for v_req in
    select
      (elem ->> 'variantId')::uuid as variant_id,
      sum((elem ->> 'qty')::integer)::integer as qty
    from jsonb_array_elements(p_items) as elem
    group by (elem ->> 'variantId')::uuid
    order by (elem ->> 'variantId')::uuid asc
  loop
    if v_req.qty <= 0 or v_req.qty > 99 then
      raise exception 'INVALID_QTY: Quantity must be between 1 and 99';
    end if;

    select
      v.id, v.sku, v.color, v.size, v.price_pkr, v.stock,
      p.id as product_id, p.name as product_name, p.status as product_status
    into v_variant
    from public.variants v
    join public.products p on p.id = v.product_id
    where v.id = v_req.variant_id
    for update of v;

    if not found or v_variant.product_status <> 'published' then
      raise exception 'UNAVAILABLE_VARIANT: One or more items are no longer available';
    end if;

    if v_variant.stock < v_req.qty then
      raise exception 'INSUFFICIENT_STOCK: Insufficient stock for % (available %, requested %)',
        v_variant.sku, v_variant.stock, v_req.qty;
    end if;

    v_subtotal := v_subtotal + (v_variant.price_pkr * v_req.qty);
    v_item_count := v_item_count + 1;
  end loop;

  if v_item_count = 0 then
    raise exception 'EMPTY_ITEMS: Bag cannot be empty';
  end if;

  -- Shared integer PKR pricing rules (half-up rounding once)
  if v_normalized_code <> '' then
    v_discount := floor((v_subtotal * v_coupon.percentage + 50)::numeric / 100)::integer;
  end if;
  v_discount := least(v_subtotal, v_discount);
  v_discounted := v_subtotal - v_discount;
  v_delivery := case when v_discounted < v_shipping.free_threshold_pkr then v_shipping.fee_pkr else 0 end;
  v_total := v_discounted + v_delivery;

  -- Compare server total against caller's quoted total
  if p_expected_total_pkr is not null and v_total <> p_expected_total_pkr then
    raise exception 'STALE_QUOTE: Order total changed from PKR % to PKR %. Please review your order.',
      p_expected_total_pkr, v_total;
  end if;

  v_order_number := 'LP-' || to_char(now() at time zone 'UTC', 'YYYY') || '-' || lpad(nextval('public.order_number_seq')::text, 6, '0');
  if p_payment_method = 'cod' then
    v_payment_status := 'unpaid';
  else
    v_payment_status := 'pending';
    v_reservation_exp := now() + interval '15 minutes';
  end if;

  insert into public.orders (
    order_number, user_id, guest_session_id,
    buyer_name, buyer_email, buyer_phone, shipping_address, city,
    currency, subtotal_pkr, discount_pkr, coupon_code, delivery_fee_pkr, total_pkr,
    payment_method, payment_status, fulfillment_status,
    reservation_expires_at, is_test
  ) values (
    v_order_number, v_user_id, case when v_user_id is null then lower(p_guest_session_id) else null end,
    trim(p_buyer_name), lower(trim(p_buyer_email)), trim(p_buyer_phone), trim(p_shipping_address), v_shipping.city,
    'PKR', v_subtotal, v_discount, nullif(v_normalized_code, ''), v_delivery, v_total,
    p_payment_method, v_payment_status, 'placed',
    v_reservation_exp, true
  ) returning id into v_order_id;

  for v_req in
    select
      (elem ->> 'variantId')::uuid as variant_id,
      sum((elem ->> 'qty')::integer)::integer as qty
    from jsonb_array_elements(p_items) as elem
    group by (elem ->> 'variantId')::uuid
    order by (elem ->> 'variantId')::uuid asc
  loop
    select
      v.id, v.sku, v.color, v.size, v.price_pkr,
      p.id as product_id, p.name as product_name
    into v_variant
    from public.variants v
    join public.products p on p.id = v.product_id
    where v.id = v_req.variant_id;

    select pi.path into v_image_path
    from public.product_images pi
    where pi.product_id = v_variant.product_id and pi.color = v_variant.color
    order by pi.sort_position asc
    limit 1;

    insert into public.order_items (
      order_id, variant_id, sku, title, color, size, unit_price_pkr, qty, line_total_pkr, image_path
    ) values (
      v_order_id, v_variant.id, v_variant.sku, v_variant.product_name, v_variant.color, v_variant.size,
      v_variant.price_pkr, v_req.qty, v_variant.price_pkr * v_req.qty,
      coalesce(v_image_path, '/images/products/fallback.svg')
    );

    update public.variants
    set stock = stock - v_req.qty
    where id = v_variant.id;

    insert into public.stock_moves (variant_id, quantity_delta, reason, action_key, actor_id)
    values (
      v_variant.id,
      -v_req.qty,
      'Order placed (' || v_order_number || ')',
      'order:' || v_order_id::text || ':' || v_variant.id::text,
      v_user_id
    );
  end loop;

  update public.checkout_attempts
  set order_id = v_order_id
  where id = v_existing_attempt.id;

  insert into public.order_tracking_tokens (order_id, token_digest, expires_at)
  values (v_order_id, p_tracking_token_digest, now() + interval '30 days');

  insert into public.order_events (order_id, actor_type, actor_id, event_type, to_state, note)
  values (
    v_order_id,
    case when v_user_id is not null then 'customer' else 'guest' end,
    v_user_id,
    'order_placed',
    'placed',
    case when p_payment_method = 'cod'
      then 'COD order placed (unpaid)'
      else 'Test online order placed (15-min stock hold)'
    end
  );

  if p_payment_method = 'online_sim' then
    v_provider_ref := 'SIM-' || v_order_number || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    insert into public.payment_attempts (order_id, provider, provider_ref, amount_pkr, currency, status, is_test)
    values (v_order_id, 'simulator', v_provider_ref, v_total, 'PKR', 'initiated', true)
    returning id into v_attempt_id;
  end if;

  insert into public.notification_outbox (
    message_key, order_id, recipient_email, template, subject, payload
  ) values (
    'order_confirmed:' || v_order_id::text,
    v_order_id,
    lower(trim(p_buyer_email)),
    'order_confirmation',
    'Loom & Petal — Order ' || v_order_number || ' confirmed',
    jsonb_build_object(
      'orderNumber', v_order_number,
      'totalPkr', v_total,
      'paymentMethod', p_payment_method,
      'paymentStatus', v_payment_status,
      'city', v_shipping.city,
      'estimatedDays', v_shipping.estimated_days
    )
  );

  if v_user_id is not null then
    delete from public.cart_items where user_id = v_user_id;
  end if;

  return jsonb_build_object(
    'replayed', false,
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'subtotalPkr', v_subtotal,
    'discountPkr', v_discount,
    'deliveryFeePkr', v_delivery,
    'totalPkr', v_total,
    'currency', 'PKR',
    'paymentMethod', p_payment_method,
    'paymentStatus', v_payment_status,
    'fulfillmentStatus', 'placed',
    'estimatedDays', v_shipping.estimated_days,
    'providerRef', v_provider_ref
  );
end;
$$;
