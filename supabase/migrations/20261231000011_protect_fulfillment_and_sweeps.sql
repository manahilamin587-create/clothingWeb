-- Phase 5 (Task 5.4): Block packing & shipping unpaid/expired online orders,
-- enforce consistent lock ordering in hold expiry, add scheduled_worker_sweep_tx,
-- fix staff_run_worker_sweep_tx return type, and flag existing packed unpaid online orders.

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
      and reservation_expires_at <= now()
    order by id asc
    for update skip locked
  loop
    update public.orders
    set fulfillment_status = 'cancelled',
        payment_status = 'failed',
        cancelled_at = coalesce(cancelled_at, now()),
        stock_restored = true
    where id = v_order.id;

    update public.payment_attempts
    set status = 'timed_out'
    where order_id = v_order.id and status = 'initiated';

    for v_item in
      select oi.variant_id, oi.qty
      from public.order_items oi
      where oi.order_id = v_order.id
      order by oi.variant_id asc
    loop
      perform 1 from public.variants where id = v_item.variant_id for update;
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
    values (
      v_order.id, 'system', 'hold_expired', 'placed', 'cancelled',
      '15-minute unpaid hold expired; stock restored once'
    );

    v_released := v_released + 1;
  end loop;

  return v_released;
end;
$$;

revoke all on function public.release_expired_holds_tx() from public, anon, authenticated;
grant execute on function public.release_expired_holds_tx() to service_role;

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

  -- Protect online fulfillment: unpaid or expired online orders can NEVER be packed or shipped
  if p_next_status in ('packed', 'shipped') and v_order.payment_method = 'online_sim' then
    if v_order.payment_status <> 'paid' then
      if v_order.reservation_expires_at is not null and v_order.reservation_expires_at <= now() then
        raise exception 'EXPIRED_HOLD_CANNOT_FULFILL: Expired unpaid online reservation cannot be packed or shipped';
      end if;
      raise exception 'UNPAID_ONLINE_CANNOT_FULFILL: An unpaid online order cannot be packed or shipped until payment is confirmed';
    end if;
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

revoke all on function public.staff_transition_order_tx(uuid, text, text, text) from public, anon;
grant execute on function public.staff_transition_order_tx(uuid, text, text, text) to authenticated;

-- Fix staff_run_worker_sweep_tx (release_expired_holds_tx returns integer)
create or replace function public.staff_run_worker_sweep_tx()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_started timestamptz := now();
  v_outbox jsonb;
  v_released integer;
begin
  if v_uid is null or not private.is_staff() then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  v_outbox := public.process_outbox_batch_tx(50, false);
  v_released := public.release_expired_holds_tx();

  insert into public.worker_runs (
    run_type, actor_id, status, outbox_sent, outbox_failed, holds_released, started_at, finished_at
  ) values (
    'staff_manual_sweep',
    v_uid,
    'ok',
    coalesce((v_outbox ->> 'sent')::integer, 0),
    coalesce((v_outbox ->> 'failed')::integer, 0),
    coalesce(v_released, 0),
    v_started,
    now()
  );

  return jsonb_build_object(
    'outbox', v_outbox,
    'releasedExpiredHolds', jsonb_build_object('released_count', coalesce(v_released, 0))
  );
end;
$$;

revoke all on function public.staff_run_worker_sweep_tx() from public, anon;
grant execute on function public.staff_run_worker_sweep_tx() to authenticated, service_role;

-- Dedicated scheduled sweep function (invoked by cron/worker via service_role only)
create or replace function public.scheduled_worker_sweep_tx()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_started timestamptz := now();
  v_outbox jsonb;
  v_released integer;
begin
  v_outbox := public.process_outbox_batch_tx(50, false);
  v_released := public.release_expired_holds_tx();

  insert into public.worker_runs (
    run_type, status, outbox_sent, outbox_failed, holds_released, started_at, finished_at
  ) values (
    'scheduled_sweep',
    'ok',
    coalesce((v_outbox ->> 'sent')::integer, 0),
    coalesce((v_outbox ->> 'failed')::integer, 0),
    coalesce(v_released, 0),
    v_started,
    now()
  );

  return jsonb_build_object(
    'runType', 'scheduled_sweep',
    'outbox', v_outbox,
    'releasedExpiredHolds', coalesce(v_released, 0),
    'finishedAt', now()
  );
end;
$$;

revoke all on function public.scheduled_worker_sweep_tx() from public, anon, authenticated;
grant execute on function public.scheduled_worker_sweep_tx() to service_role;

-- Flag any pre-existing packed, unpaid online orders for manual reconciliation WITHOUT blindly restocking
insert into public.order_events (order_id, actor_type, event_type, from_state, to_state, note)
select
  o.id,
  'system',
  'manual_reconciliation_required',
  o.fulfillment_status,
  o.fulfillment_status,
  'Flagged by migration 000011: order was packed while unpaid online; confirm physical parcel status before cancelling or restocking.'
from public.orders o
where o.payment_method = 'online_sim'
  and o.fulfillment_status = 'packed'
  and o.payment_status <> 'paid'
  and not exists (
    select 1 from public.order_events oe
    where oe.order_id = o.id and oe.event_type = 'manual_reconciliation_required'
  );
