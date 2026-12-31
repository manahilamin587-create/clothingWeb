-- Phase 3: Atomic transactional RPCs for checkout, tracking, outbox, payments, dispatch, cancel, and returns

-- Helper sequence for readable order numbers
create sequence if not exists public.order_number_seq start with 1001;

-- ============================================================================
-- 1. place_order_tx: One atomic DB transaction with stable variant row locking
-- ============================================================================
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

  -- Idempotency check scoped to (scope_key, attempt_key)
  insert into public.checkout_attempts (scope_key, attempt_key, request_fingerprint)
  values (p_scope_key, p_attempt_key, p_request_fingerprint)
  on conflict (scope_key, attempt_key) do nothing;

  select * into v_existing_attempt
  from public.checkout_attempts
  where scope_key = p_scope_key and attempt_key = p_attempt_key
  for update;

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

  -- Lock all requested variants in stable ID order (prevents deadlocks & overselling!)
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

  -- Compare server total against caller's quoted total (T02 stale price check)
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

  -- Insert order
  insert into public.orders (
    order_number, user_id, guest_session_id,
    buyer_name, buyer_email, buyer_phone, shipping_address, city,
    currency, subtotal_pkr, discount_pkr, coupon_code, delivery_fee_pkr, total_pkr,
    payment_method, payment_status, fulfillment_status,
    reservation_expires_at, is_test
  ) values (
    v_order_number, v_user_id, p_guest_session_id,
    trim(p_buyer_name), lower(trim(p_buyer_email)), trim(p_buyer_phone), trim(p_shipping_address), v_shipping.city,
    'PKR', v_subtotal, v_discount, nullif(v_normalized_code, ''), v_delivery, v_total,
    p_payment_method, v_payment_status, 'placed',
    v_reservation_exp, true
  ) returning id into v_order_id;

  -- Insert immutable order_items snapshots, deduct stock once, and record stock_moves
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

  -- Link checkout attempt to committed order
  update public.checkout_attempts
  set order_id = v_order_id
  where id = v_existing_attempt.id;

  -- Store guest tracking token digest (30-day expiry)
  insert into public.order_tracking_tokens (order_id, token_digest, expires_at)
  values (v_order_id, p_tracking_token_digest, now() + interval '30 days');

  -- Record initial order event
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

  -- Create initial simulated payment attempt for online_sim
  if p_payment_method = 'online_sim' then
    v_provider_ref := 'SIM-' || v_order_number || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    insert into public.payment_attempts (order_id, provider, provider_ref, amount_pkr, currency, status, is_test)
    values (v_order_id, 'simulator', v_provider_ref, v_total, 'PKR', 'initiated', true)
    returning id into v_attempt_id;
  end if;

  -- Transactional outbox confirmation notification (deduplicated by message_key)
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

  -- Clear signed-in user's DB cart after successful order commit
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

revoke all on function public.place_order_tx(text, text, text, jsonb, text, text, text, text, text, text, text, integer, text, text) from public;
grant execute on function public.place_order_tx(text, text, text, jsonb, text, text, text, text, text, text, text, integer, text, text) to anon, authenticated;

-- ============================================================================
-- 2. lookup_guest_order_by_token: Minimal status view, no street address/email
-- ============================================================================
create or replace function public.lookup_guest_order_by_token(p_token_digest text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token record;
  v_order record;
  v_items jsonb;
  v_events jsonb;
begin
  if length(coalesce(p_token_digest, '')) <> 64 then
    return null;
  end if;

  select * into v_token
  from public.order_tracking_tokens
  where token_digest = p_token_digest
    and revoked_at is null
    and expires_at > now()
  limit 1;

  if not found then
    return null;
  end if;

  select * into v_order from public.orders where id = v_token.order_id;
  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'sku', oi.sku,
    'title', oi.title,
    'color', oi.color,
    'size', oi.size,
    'qty', oi.qty,
    'unitPricePkr', oi.unit_price_pkr,
    'lineTotalPkr', oi.line_total_pkr
  ) order by oi.created_at asc), '[]'::jsonb)
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.id;

  select coalesce(jsonb_agg(jsonb_build_object(
    'eventType', oe.event_type,
    'toState', oe.to_state,
    'note', oe.note,
    'createdAt', oe.created_at
  ) order by oe.created_at asc), '[]'::jsonb)
  into v_events
  from public.order_events oe
  where oe.order_id = v_order.id;

  return jsonb_build_object(
    'orderNumber', v_order.order_number,
    'city', v_order.city,
    'currency', v_order.currency,
    'subtotalPkr', v_order.subtotal_pkr,
    'discountPkr', v_order.discount_pkr,
    'deliveryFeePkr', v_order.delivery_fee_pkr,
    'totalPkr', v_order.total_pkr,
    'paymentMethod', v_order.payment_method,
    'paymentStatus', v_order.payment_status,
    'fulfillmentStatus', v_order.fulfillment_status,
    'courier', v_order.courier,
    'trackingReference', v_order.tracking_reference,
    'isTest', v_order.is_test,
    'createdAt', v_order.created_at,
    'items', v_items,
    'events', v_events
  );
end;
$$;

revoke all on function public.lookup_guest_order_by_token(text) from public;
grant execute on function public.lookup_guest_order_by_token(text) to anon, authenticated;

-- ============================================================================
-- 3. process_payment_event_tx: Verified, deduplicated payment state machine
-- ============================================================================
create or replace function public.process_payment_event_tx(
  p_provider text,
  p_provider_event_id text,
  p_provider_ref text,
  p_event_type text,
  p_amount_pkr integer,
  p_currency text,
  p_raw_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt record;
  v_order record;
  v_existing_event record;
  v_item record;
  v_outcome text;
begin
  if p_provider not in ('simulator', 'safepay_sandbox') then
    raise exception 'INVALID_PROVIDER: Unknown payment provider';
  end if;
  if p_event_type not in ('succeeded', 'declined', 'cancelled', 'timed_out') then
    raise exception 'INVALID_EVENT_TYPE: Unsupported payment event type';
  end if;

  -- Check duplicate provider event first
  select * into v_existing_event
  from public.payment_events
  where provider_event_id = p_provider_event_id
  limit 1;

  if found then
    return jsonb_build_object(
      'duplicate', true,
      'processedStatus', v_existing_event.processed_status,
      'orderId', v_existing_event.order_id
    );
  end if;

  select * into v_attempt
  from public.payment_attempts
  where provider_ref = p_provider_ref and provider = p_provider
  for update;

  if not found then
    raise exception 'ATTEMPT_NOT_FOUND: Payment reference not found';
  end if;

  -- Lock order row during competing payment/expiry events
  select * into v_order
  from public.orders
  where id = v_attempt.order_id
  for update;

  -- Validate currency & amount match (mismatched amount held for review, never alters stock!)
  if upper(coalesce(p_currency, '')) <> v_order.currency or p_amount_pkr <> v_order.total_pkr then
    v_outcome := 'held_amount_mismatch';
    update public.payment_attempts set status = 'review_required' where id = v_attempt.id;
    update public.orders set payment_status = 'review_required' where id = v_order.id;

    insert into public.payment_events (
      provider, provider_event_id, order_id, payment_attempt_id,
      event_type, amount_pkr, currency, processed_status, raw_payload
    ) values (
      p_provider, p_provider_event_id, v_order.id, v_attempt.id,
      p_event_type, p_amount_pkr, coalesce(p_currency, ''), v_outcome, p_raw_payload
    );

    insert into public.order_events (order_id, actor_type, event_type, from_state, to_state, note)
    values (
      v_order.id, 'system', 'payment_review_required', v_order.payment_status, 'review_required',
      'Payment amount/currency mismatch (' || p_amount_pkr || ' ' || coalesce(p_currency, '') || ' vs expected ' || v_order.total_pkr || ' PKR)'
    );

    return jsonb_build_object('duplicate', false, 'processedStatus', v_outcome, 'orderId', v_order.id);
  end if;

  if p_event_type = 'succeeded' then
    -- Late payment after release/cancellation requires manual review before fulfillment!
    if v_order.fulfillment_status = 'cancelled' or v_order.stock_restored = true then
      v_outcome := 'late_payment_review_required';
      update public.payment_attempts set status = 'review_required' where id = v_attempt.id;
      update public.orders set payment_status = 'review_required' where id = v_order.id;

      insert into public.order_events (order_id, actor_type, event_type, from_state, to_state, note)
      values (
        v_order.id, 'system', 'late_payment_received', v_order.payment_status, 'review_required',
        'Late payment received after stock hold was released; manual reconciliation required'
      );
    elsif v_order.payment_status = 'paid' then
      v_outcome := 'already_paid';
    else
      v_outcome := 'paid';
      update public.payment_attempts set status = 'succeeded' where id = v_attempt.id;
      update public.orders set payment_status = 'paid', paid_at = now() where id = v_order.id;

      insert into public.order_events (order_id, actor_type, event_type, from_state, to_state, note)
      values (
        v_order.id, 'system', 'payment_confirmed', v_order.payment_status, 'paid',
        'Simulated test payment confirmed (stock already reserved at placement)'
      );
    end if;
  else
    -- Declined / cancelled / timed_out: fail attempt & restore stock ONCE if not already paid or restored
    update public.payment_attempts set status = p_event_type where id = v_attempt.id;

    if v_order.payment_status = 'paid' then
      v_outcome := 'ignored_already_paid';
    else
      v_outcome := 'failed_hold_released';
      update public.orders
      set payment_status = 'failed',
          fulfillment_status = 'cancelled',
          cancelled_at = coalesce(cancelled_at, now()),
          stock_restored = true
      where id = v_order.id;

      if not v_order.stock_restored then
        for v_item in
          select variant_id, qty from public.order_items where order_id = v_order.id order by variant_id asc
        loop
          update public.variants set stock = stock + v_item.qty where id = v_item.variant_id;
          insert into public.stock_moves (variant_id, quantity_delta, reason, action_key)
          values (
            v_item.variant_id, v_item.qty,
            'Payment ' || p_event_type || ' hold release (' || v_order.order_number || ')',
            'release:' || v_order.id::text || ':' || v_item.variant_id::text
          )
          on conflict (action_key) do nothing;
        end loop;
      end if;

      insert into public.order_events (order_id, actor_type, event_type, from_state, to_state, note)
      values (
        v_order.id, 'system', 'payment_' || p_event_type, v_order.payment_status, 'failed',
        'Payment ' || p_event_type || '; stock reservation released'
      );
    end if;
  end if;

  insert into public.payment_events (
    provider, provider_event_id, order_id, payment_attempt_id,
    event_type, amount_pkr, currency, processed_status, raw_payload
  ) values (
    p_provider, p_provider_event_id, v_order.id, v_attempt.id,
    p_event_type, p_amount_pkr, p_currency, v_outcome, p_raw_payload
  );

  return jsonb_build_object(
    'duplicate', false,
    'processedStatus', v_outcome,
    'orderId', v_order.id,
    'orderNumber', v_order.order_number
  );
end;
$$;

revoke all on function public.process_payment_event_tx(text, text, text, text, integer, text, jsonb) from public;
grant execute on function public.process_payment_event_tx(text, text, text, text, integer, text, jsonb) to anon, authenticated;

-- ============================================================================
-- 4. release_expired_holds_tx: Releases unpaid expired 15-min online holds ONCE
-- ============================================================================
create or replace function public.release_expired_holds_tx()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_item record;
  v_released integer := 0;
begin
  for v_order in
    select *
    from public.orders
    where payment_method = 'online_sim'
      and payment_status in ('pending', 'unpaid')
      and fulfillment_status = 'placed'
      and stock_restored = false
      and reservation_expires_at is not null
      and reservation_expires_at < now()
    for update skip locked
  loop
    update public.orders
    set fulfillment_status = 'cancelled',
        payment_status = 'failed',
        cancelled_at = now(),
        stock_restored = true
    where id = v_order.id;

    for v_item in
      select variant_id, qty from public.order_items where order_id = v_order.id order by variant_id asc
    loop
      update public.variants set stock = stock + v_item.qty where id = v_item.variant_id;
      insert into public.stock_moves (variant_id, quantity_delta, reason, action_key)
      values (
        v_item.variant_id, v_item.qty,
        'Expired online hold release (' || v_order.order_number || ')',
        'release:' || v_order.id::text || ':' || v_item.variant_id::text
      )
      on conflict (action_key) do nothing;
    end loop;

    insert into public.order_events (order_id, actor_type, event_type, from_state, to_state, note)
    values (v_order.id, 'system', 'hold_expired', 'placed', 'cancelled', '15-minute unpaid hold expired; stock restored');

    v_released := v_released + 1;
  end loop;

  return v_released;
end;
$$;

revoke all on function public.release_expired_holds_tx() from public;
grant execute on function public.release_expired_holds_tx() to authenticated;

-- ============================================================================
-- 5. staff_transition_order_tx: placed -> packed -> shipped -> delivered
-- ============================================================================
create or replace function public.staff_transition_order_tx(
  p_order_id uuid,
  p_next_status text,
  p_courier text default null,
  p_tracking_reference text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff_id uuid := (select auth.uid());
  v_order record;
begin
  if not (select private.is_staff()) then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: Order not found';
  end if;

  if p_next_status = 'packed' then
    if v_order.fulfillment_status <> 'placed' then
      raise exception 'INVALID_TRANSITION: Only placed orders can be marked packed';
    end if;
    update public.orders set fulfillment_status = 'packed' where id = v_order.id;

  elsif p_next_status = 'shipped' then
    if v_order.fulfillment_status <> 'packed' then
      raise exception 'INVALID_TRANSITION: Only packed orders can be shipped';
    end if;
    if length(trim(coalesce(p_courier, ''))) < 2 or length(trim(coalesce(p_tracking_reference, ''))) < 3 then
      raise exception 'TRACKING_REQUIRED: Courier and tracking reference are required before shipping';
    end if;
    if v_order.payment_method = 'online_sim' and v_order.payment_status <> 'paid' then
      raise exception 'UNPAID_ONLINE_CANNOT_SHIP: An unpaid online order cannot ship';
    end if;

    update public.orders
    set fulfillment_status = 'shipped',
        courier = trim(p_courier),
        tracking_reference = trim(p_tracking_reference)
    where id = v_order.id;

    insert into public.notification_outbox (
      message_key, order_id, recipient_email, template, subject, payload
    ) values (
      'order_dispatched:' || v_order.id::text,
      v_order.id,
      v_order.buyer_email,
      'order_dispatch',
      'Loom & Petal — Order ' || v_order.order_number || ' shipped',
      jsonb_build_object(
        'orderNumber', v_order.order_number,
        'courier', trim(p_courier),
        'trackingReference', trim(p_tracking_reference)
      )
    )
    on conflict (message_key) do nothing;

  elsif p_next_status = 'delivered' then
    if v_order.fulfillment_status <> 'shipped' then
      raise exception 'INVALID_TRANSITION: Only shipped orders can be marked delivered';
    end if;
    update public.orders
    set fulfillment_status = 'delivered',
        delivered_at = now()
    where id = v_order.id;
  else
    raise exception 'INVALID_TRANSITION: Unsupported target status %', p_next_status;
  end if;

  insert into public.order_events (order_id, actor_type, actor_id, event_type, from_state, to_state, note)
  values (
    v_order.id, 'staff', v_staff_id, 'fulfillment_' || p_next_status,
    v_order.fulfillment_status, p_next_status,
    case when p_next_status = 'shipped'
      then 'Dispatched via ' || trim(p_courier) || ' (' || trim(p_tracking_reference) || ')'
      else 'Status updated to ' || p_next_status
    end
  );

  return jsonb_build_object(
    'orderId', v_order.id,
    'fulfillmentStatus', p_next_status,
    'paymentStatus', v_order.payment_status
  );
end;
$$;

revoke all on function public.staff_transition_order_tx(uuid, text, text, text) from public;
grant execute on function public.staff_transition_order_tx(uuid, text, text, text) to authenticated;

-- ============================================================================
-- 6. staff_confirm_cod_payment_tx: Confirm COD cash collection
-- ============================================================================
create or replace function public.staff_confirm_cod_payment_tx(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff_id uuid := (select auth.uid());
  v_order record;
begin
  if not (select private.is_staff()) then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: Order not found';
  end if;
  if v_order.payment_method <> 'cod' then
    raise exception 'NOT_COD: Only COD orders use manual cash collection';
  end if;
  if v_order.fulfillment_status = 'cancelled' then
    raise exception 'ORDER_CANCELLED: Cannot collect payment on a cancelled order';
  end if;

  if v_order.payment_status = 'paid' then
    return jsonb_build_object('orderId', v_order.id, 'paymentStatus', 'paid', 'alreadyPaid', true);
  end if;

  update public.orders
  set payment_status = 'paid',
      paid_at = now()
  where id = v_order.id;

  insert into public.order_events (order_id, actor_type, actor_id, event_type, from_state, to_state, note)
  values (
    v_order.id, 'staff', v_staff_id, 'cod_collected', v_order.payment_status, 'paid',
    'COD cash collection confirmed (PKR ' || v_order.total_pkr || ')'
  );

  return jsonb_build_object('orderId', v_order.id, 'paymentStatus', 'paid', 'alreadyPaid', false);
end;
$$;

revoke all on function public.staff_confirm_cod_payment_tx(uuid) from public;
grant execute on function public.staff_confirm_cod_payment_tx(uuid) to authenticated;

-- ============================================================================
-- 7. cancel_order_tx: Idempotent pre-dispatch cancellation (restores stock ONCE)
-- ============================================================================
create or replace function public.cancel_order_tx(
  p_order_id uuid,
  p_reason text default 'Cancelled before dispatch'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_is_staff boolean := (select private.is_staff());
  v_order record;
  v_item record;
  v_restored_now boolean := false;
  v_refund_opened boolean := false;
begin
  if v_actor_id is null then
    raise exception 'UNAUTHORIZED: Sign in required';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: Order not found';
  end if;

  if not v_is_staff and v_order.user_id is distinct from v_actor_id then
    raise exception 'FORBIDDEN: You cannot cancel this order';
  end if;

  -- Idempotent repeat cancel: zero extra stock change!
  if v_order.fulfillment_status = 'cancelled' then
    return jsonb_build_object(
      'orderId', v_order.id,
      'alreadyCancelled', true,
      'stockRestoredNow', false,
      'refundOpened', false
    );
  end if;

  if v_order.fulfillment_status not in ('placed', 'packed') then
    raise exception 'CANNOT_CANCEL_SHIPPED: Shipped or delivered orders must go through the return flow';
  end if;

  update public.orders
  set fulfillment_status = 'cancelled',
      cancelled_at = now(),
      stock_restored = true,
      payment_status = case when payment_status = 'paid' then 'refund_pending' else payment_status end
  where id = v_order.id;

  if not v_order.stock_restored then
    for v_item in
      select variant_id, qty from public.order_items where order_id = v_order.id order by variant_id asc
    loop
      update public.variants set stock = stock + v_item.qty where id = v_item.variant_id;
      insert into public.stock_moves (variant_id, quantity_delta, reason, action_key, actor_id)
      values (
        v_item.variant_id, v_item.qty,
        'Order cancelled (' || v_order.order_number || '): ' || trim(coalesce(p_reason, 'Cancelled')),
        'cancel:' || v_order.id::text || ':' || v_item.variant_id::text,
        v_actor_id
      )
      on conflict (action_key) do nothing;
    end loop;
    v_restored_now := true;
  end if;

  -- Open pending refund record for already-paid order (reconcile before stating money returned)
  if v_order.payment_status = 'paid' and v_order.total_pkr > 0 then
    insert into public.refunds (order_id, amount_pkr, currency, status, reason, is_test)
    values (v_order.id, v_order.total_pkr, 'PKR', 'pending', 'Order cancelled after payment: ' || trim(coalesce(p_reason, '')), true);
    v_refund_opened := true;
  end if;

  insert into public.order_events (order_id, actor_type, actor_id, event_type, from_state, to_state, note)
  values (
    v_order.id,
    case when v_is_staff then 'staff' else 'customer' end,
    v_actor_id,
    'order_cancelled',
    v_order.fulfillment_status,
    'cancelled',
    trim(coalesce(p_reason, 'Cancelled before dispatch'))
  );

  insert into public.notification_outbox (
    message_key, order_id, recipient_email, template, subject, payload
  ) values (
    'order_cancelled:' || v_order.id::text,
    v_order.id,
    v_order.buyer_email,
    'order_cancellation',
    'Loom & Petal — Order ' || v_order.order_number || ' cancelled',
    jsonb_build_object('orderNumber', v_order.order_number, 'reason', trim(coalesce(p_reason, '')))
  )
  on conflict (message_key) do nothing;

  return jsonb_build_object(
    'orderId', v_order.id,
    'alreadyCancelled', false,
    'stockRestoredNow', v_restored_now,
    'refundOpened', v_refund_opened
  );
end;
$$;

revoke all on function public.cancel_order_tx(uuid, text) from public;
grant execute on function public.cancel_order_tx(uuid, text) to authenticated;

-- ============================================================================
-- 8. request_return_tx: Customer 7-day return request with remaining-qty guard
-- ============================================================================
create or replace function public.request_return_tx(
  p_order_id uuid,
  p_reason text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_id uuid := (select auth.uid());
  v_is_staff boolean := (select private.is_staff());
  v_order record;
  v_req record;
  v_oi record;
  v_already_requested integer;
  v_return_id uuid;
begin
  if v_actor_id is null then
    raise exception 'UNAUTHORIZED: Sign in required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_RETURN: Select at least one item to return';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: Order not found';
  end if;
  if not v_is_staff and v_order.user_id is distinct from v_actor_id then
    raise exception 'FORBIDDEN: You cannot request a return for this order';
  end if;
  if v_order.fulfillment_status <> 'delivered' or v_order.delivered_at is null then
    raise exception 'NOT_DELIVERED: Returns are only available for delivered orders';
  end if;
  if now() > v_order.delivered_at + interval '7 days' then
    raise exception 'RETURN_WINDOW_EXPIRED: The 7-day demo return window has closed';
  end if;

  insert into public.returns (order_id, requested_by_user_id, reason, status)
  values (v_order.id, v_actor_id, trim(p_reason), 'requested')
  returning id into v_return_id;

  for v_req in
    select
      (elem ->> 'orderItemId')::uuid as order_item_id,
      sum((elem ->> 'qty')::integer)::integer as qty
    from jsonb_array_elements(p_items) as elem
    group by (elem ->> 'orderItemId')::uuid
  loop
    if v_req.qty <= 0 then
      raise exception 'INVALID_RETURN_QTY: Return quantity must be positive';
    end if;

    select * into v_oi
    from public.order_items
    where id = v_req.order_item_id and order_id = v_order.id;

    if not found then
      raise exception 'ITEM_NOT_IN_ORDER: Order item not found';
    end if;

    select coalesce(sum(ri.qty), 0) into v_already_requested
    from public.return_items ri
    join public.returns r on r.id = ri.return_id
    where ri.order_item_id = v_oi.id
      and r.status <> 'declined';

    if v_already_requested + v_req.qty > v_oi.qty then
      raise exception 'EXCEEDS_RETURNABLE_QTY: Cannot return % unit(s); only % remaining',
        v_req.qty, (v_oi.qty - v_already_requested);
    end if;

    insert into public.return_items (return_id, order_item_id, variant_id, qty, condition)
    values (v_return_id, v_oi.id, v_oi.variant_id, v_req.qty, 'pending');
  end loop;

  insert into public.order_events (order_id, actor_type, actor_id, event_type, note)
  values (v_order.id, case when v_is_staff then 'staff' else 'customer' end, v_actor_id, 'return_requested', trim(p_reason));

  return jsonb_build_object('returnId', v_return_id, 'status', 'requested');
end;
$$;

revoke all on function public.request_return_tx(uuid, text, jsonb) from public;
grant execute on function public.request_return_tx(uuid, text, jsonb) to authenticated;

-- ============================================================================
-- 9. staff_process_return_tx: Approve/decline or inspect/receive (resellable only)
-- ============================================================================
create or replace function public.staff_process_return_tx(
  p_return_id uuid,
  p_action text,
  p_item_conditions jsonb default '[]'::jsonb,
  p_staff_notes text default '',
  p_refund_amount_pkr integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_staff_id uuid := (select auth.uid());
  v_ret record;
  v_order record;
  v_ri record;
  v_cond text;
  v_restored_units integer := 0;
  v_refund_id uuid := null;
begin
  if not (select private.is_staff()) then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  select * into v_ret from public.returns where id = p_return_id for update;
  if not found then
    raise exception 'RETURN_NOT_FOUND: Return request not found';
  end if;

  select * into v_order from public.orders where id = v_ret.order_id for update;

  -- Idempotency: completed or declined return cannot grant extra stock or credit
  if v_ret.status in ('completed', 'declined') then
    return jsonb_build_object(
      'returnId', v_ret.id,
      'status', v_ret.status,
      'alreadyFinalized', true,
      'restoredUnits', 0
    );
  end if;

  if p_action = 'approve' then
    update public.returns set status = 'approved', staff_notes = trim(coalesce(p_staff_notes, '')) where id = v_ret.id;
    insert into public.order_events (order_id, actor_type, actor_id, event_type, note)
    values (v_order.id, 'staff', v_staff_id, 'return_approved', trim(coalesce(p_staff_notes, 'Return approved')));
    return jsonb_build_object('returnId', v_ret.id, 'status', 'approved', 'alreadyFinalized', false, 'restoredUnits', 0);

  elsif p_action = 'decline' then
    update public.returns set status = 'declined', staff_notes = trim(coalesce(p_staff_notes, '')), inspected_by = v_staff_id, inspected_at = now() where id = v_ret.id;
    insert into public.order_events (order_id, actor_type, actor_id, event_type, note)
    values (v_order.id, 'staff', v_staff_id, 'return_declined', trim(coalesce(p_staff_notes, 'Return declined')));
    return jsonb_build_object('returnId', v_ret.id, 'status', 'declined', 'alreadyFinalized', false, 'restoredUnits', 0);

  elsif p_action = 'receive_and_complete' then
    for v_ri in
      select ri.*, oi.unit_price_pkr
      from public.return_items ri
      join public.order_items oi on oi.id = ri.order_item_id
      where ri.return_id = v_ret.id
      order by ri.variant_id asc
    loop
      select elem ->> 'condition' into v_cond
      from jsonb_array_elements(coalesce(p_item_conditions, '[]'::jsonb)) as elem
      where (elem ->> 'returnItemId')::uuid = v_ri.id
      limit 1;

      v_cond := coalesce(v_cond, 'resellable');
      if v_cond not in ('resellable', 'damaged') then
        raise exception 'INVALID_CONDITION: Condition must be resellable or damaged';
      end if;

      if v_cond = 'resellable' and not v_ri.stock_restored then
        update public.variants set stock = stock + v_ri.qty where id = v_ri.variant_id;
        insert into public.stock_moves (variant_id, quantity_delta, reason, action_key, actor_id)
        values (
          v_ri.variant_id, v_ri.qty,
          'Resellable return received (' || v_order.order_number || ')',
          'return:' || v_ret.id::text || ':' || v_ri.order_item_id::text,
          v_staff_id
        )
        on conflict (action_key) do nothing;

        update public.return_items set condition = 'resellable', stock_restored = true where id = v_ri.id;
        v_restored_units := v_restored_units + v_ri.qty;
      else
        -- Damaged returns stay off sale (stock_restored remains false)
        update public.return_items set condition = v_cond where id = v_ri.id;
      end if;
    end loop;

    update public.returns
    set status = 'completed',
        staff_notes = trim(coalesce(p_staff_notes, '')),
        inspected_by = v_staff_id,
        inspected_at = now()
    where id = v_ret.id;

    if p_refund_amount_pkr is not null and p_refund_amount_pkr > 0 then
      if p_refund_amount_pkr > v_order.total_pkr then
        raise exception 'REFUND_EXCEEDS_TOTAL: Refund amount cannot exceed order total';
      end if;
      insert into public.refunds (order_id, return_id, amount_pkr, currency, status, reason, is_test)
      values (v_order.id, v_ret.id, p_refund_amount_pkr, 'PKR', 'pending', 'Return inspection outcome (test mode)', true)
      returning id into v_refund_id;
    end if;

    insert into public.order_events (order_id, actor_type, actor_id, event_type, note)
    values (
      v_order.id, 'staff', v_staff_id, 'return_completed',
      'Return inspected & completed (' || v_restored_units || ' resellable unit(s) restocked)'
    );

    return jsonb_build_object(
      'returnId', v_ret.id,
      'status', 'completed',
      'alreadyFinalized', false,
      'restoredUnits', v_restored_units,
      'refundId', v_refund_id
    );
  else
    raise exception 'INVALID_RETURN_ACTION: Action must be approve, decline, or receive_and_complete';
  end if;
end;
$$;

revoke all on function public.staff_process_return_tx(uuid, text, jsonb, text, integer) from public;
grant execute on function public.staff_process_return_tx(uuid, text, jsonb, text, integer) to authenticated;

-- ============================================================================
-- 10. process_outbox_batch_tx: Deduplicated local mail worker with bounded backoff
-- ============================================================================
create or replace function public.process_outbox_batch_tx(
  p_limit integer default 20,
  p_simulate_failure boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_job record;
  v_sent integer := 0;
  v_retried integer := 0;
  v_failed integer := 0;
  v_backoff_sec integer;
begin
  for v_job in
    select *
    from public.notification_outbox
    where status = 'pending' and next_attempt_at <= now()
    order by created_at asc
    limit greatest(1, least(coalesce(p_limit, 20), 100))
    for update skip locked
  loop
    if p_simulate_failure then
      v_backoff_sec := least(300, (power(2, v_job.attempts + 1)::integer) * 5);
      if v_job.attempts + 1 >= v_job.max_attempts then
        update public.notification_outbox
        set status = 'failed', attempts = attempts + 1, last_error = 'Simulated transport outage'
        where id = v_job.id;
        v_failed := v_failed + 1;
      else
        update public.notification_outbox
        set attempts = attempts + 1,
            next_attempt_at = now() + make_interval(secs => v_backoff_sec),
            last_error = 'Simulated transient error'
        where id = v_job.id;
        v_retried := v_retried + 1;
      end if;
    else
      insert into public.local_mail_inbox (message_key, order_id, recipient_email, subject, body_text)
      values (
        v_job.message_key,
        v_job.order_id,
        v_job.recipient_email,
        v_job.subject,
        'Template: ' || v_job.template || E'\nPayload: ' || v_job.payload::text
      )
      on conflict (message_key) do nothing;

      update public.notification_outbox
      set status = 'sent',
          attempts = attempts + 1,
          sent_at = now(),
          last_error = null
      where id = v_job.id;

      v_sent := v_sent + 1;
    end if;
  end loop;

  return jsonb_build_object('sent', v_sent, 'retried', v_retried, 'failed', v_failed);
end;
$$;

revoke all on function public.process_outbox_batch_tx(integer, boolean) from public;
grant execute on function public.process_outbox_batch_tx(integer, boolean) to anon, authenticated;
