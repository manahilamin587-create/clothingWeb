-- Phase 4 (Tasks 4.1–4.12): Store settings, emergency checkout pause, audit insert policy, and refund reconciliation RPCs

create table if not exists public.store_settings (
  id text primary key default 'default' check (id = 'default'),
  announcement_bar text not null default 'Demo Store · Test Orders Only · Free delivery PKR 7,000+',
  hero_kicker text not null default 'Lahore Ready-to-Wear · Collection 01',
  hero_title text not null default 'The Summer Loom',
  hero_subtitle text not null default 'Cut for quiet warmth.',
  hero_body text not null default 'Small-batch kurtas, two-piece sets, shirts, and tailored trousers woven in breathable cotton, lawn, cambric, and linen. Sized clearly from S to L with per-size stock and straightforward cash on delivery.',
  checkout_paused boolean not null default false,
  checkout_pause_reason text not null default '',
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists store_settings_updated_by_idx on public.store_settings (updated_by);

create trigger store_settings_set_updated_at
  before update on public.store_settings
  for each row execute function private.set_updated_at();

insert into public.store_settings (id)
values ('default')
on conflict (id) do nothing;

alter table public.store_settings enable row level security;

create policy store_settings_read_public on public.store_settings
  for select to anon, authenticated
  using (true);

create policy store_settings_staff_insert on public.store_settings
  for insert to authenticated
  with check ((select private.is_staff()));

create policy store_settings_staff_update on public.store_settings
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- Allow staff server routes to append operational audit logs
create policy audit_logs_staff_insert on public.audit_logs
  for insert to authenticated
  with check ((select private.is_staff()));

-- Staff-only RPC: record and optionally reconcile a test refund for a paid order
create or replace function public.staff_record_refund_tx(
  p_order_id uuid,
  p_amount_pkr integer,
  p_reason text,
  p_reconcile boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_order record;
  v_existing_reconciled integer;
  v_refund_id uuid;
  v_status text;
begin
  if v_uid is null or not private.is_staff() then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  if p_amount_pkr is null or p_amount_pkr <= 0 then
    raise exception 'INVALID_AMOUNT: Refund amount must be a positive integer';
  end if;

  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'INVALID_REASON: Refund reason is required';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND: Order does not exist';
  end if;

  if v_order.payment_status not in ('paid', 'refund_pending', 'refunded') then
    raise exception 'ORDER_NOT_PAID: Cannot record a refund against an unpaid order';
  end if;

  select coalesce(sum(amount_pkr), 0) into v_existing_reconciled
  from public.refunds
  where order_id = v_order.id and status in ('pending', 'reconciled');

  if v_existing_reconciled + p_amount_pkr > v_order.total_pkr then
    raise exception 'REFUND_EXCEEDS_PAID: Total refunds cannot exceed the order total';
  end if;

  v_status := case when p_reconcile then 'reconciled' else 'pending' end;

  insert into public.refunds (
    order_id, amount_pkr, currency, status, reason, is_test, reconciled_by, reconciled_at
  ) values (
    v_order.id,
    p_amount_pkr,
    v_order.currency,
    v_status,
    trim(p_reason),
    v_order.is_test,
    case when p_reconcile then v_uid else null end,
    case when p_reconcile then now() else null end
  )
  returning id into v_refund_id;

  if p_reconcile and (v_existing_reconciled + p_amount_pkr) >= v_order.total_pkr then
    update public.orders set payment_status = 'refunded' where id = v_order.id;
  elsif not p_reconcile and v_order.payment_status = 'paid' then
    update public.orders set payment_status = 'refund_pending' where id = v_order.id;
  end if;

  insert into public.order_events (order_id, actor_type, actor_id, event_type, from_state, to_state, note)
  values (
    v_order.id,
    'staff',
    v_uid,
    case when p_reconcile then 'refund_reconciled' else 'refund_opened' end,
    v_order.payment_status,
    v_status,
    'Test refund PKR ' || p_amount_pkr::text || ' (' || v_status || '): ' || trim(p_reason)
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_uid,
    case when p_reconcile then 'refund_reconciled' else 'refund_created' end,
    'refund',
    v_refund_id::text,
    jsonb_build_object('orderId', v_order.id, 'amountPkr', p_amount_pkr, 'status', v_status)
  );

  return jsonb_build_object(
    'refundId', v_refund_id,
    'orderId', v_order.id,
    'amountPkr', p_amount_pkr,
    'status', v_status
  );
end;
$$;

revoke all on function public.staff_record_refund_tx(uuid, integer, text, boolean) from public, anon;
grant execute on function public.staff_record_refund_tx(uuid, integer, text, boolean) to authenticated;

create or replace function public.staff_reconcile_refund_tx(p_refund_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_refund record;
  v_order record;
  v_reconciled_total integer;
begin
  if v_uid is null or not private.is_staff() then
    raise exception 'FORBIDDEN: Staff permission required';
  end if;

  select * into v_refund
  from public.refunds
  where id = p_refund_id
  for update;

  if not found then
    raise exception 'REFUND_NOT_FOUND: Refund not found';
  end if;

  if v_refund.status = 'reconciled' then
    return jsonb_build_object('refundId', v_refund.id, 'status', 'reconciled', 'alreadyReconciled', true);
  end if;

  if v_refund.status <> 'pending' then
    raise exception 'INVALID_REFUND_STATE: Only pending refunds can be reconciled';
  end if;

  update public.refunds
  set status = 'reconciled', reconciled_by = v_uid, reconciled_at = now()
  where id = v_refund.id;

  select * into v_order from public.orders where id = v_refund.order_id for update;
  select coalesce(sum(amount_pkr), 0) into v_reconciled_total
  from public.refunds
  where order_id = v_order.id and status = 'reconciled';

  if v_reconciled_total >= v_order.total_pkr then
    update public.orders set payment_status = 'refunded' where id = v_order.id;
  end if;

  insert into public.order_events (order_id, actor_type, actor_id, event_type, from_state, to_state, note)
  values (
    v_order.id, 'staff', v_uid, 'refund_reconciled', 'pending', 'reconciled',
    'Reconciled refund PKR ' || v_refund.amount_pkr::text
  );

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_uid, 'refund_reconciled', 'refund', v_refund.id::text,
    jsonb_build_object('orderId', v_order.id, 'amountPkr', v_refund.amount_pkr)
  );

  return jsonb_build_object('refundId', v_refund.id, 'status', 'reconciled', 'alreadyReconciled', false);
end;
$$;

revoke all on function public.staff_reconcile_refund_tx(uuid) from public, anon;
grant execute on function public.staff_reconcile_refund_tx(uuid) to authenticated;
