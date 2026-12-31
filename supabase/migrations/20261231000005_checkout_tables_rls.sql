-- Phase 3 (Tasks 3.1–3.12): Checkout orders, snapshots, tracking tokens, outbox, payments, returns, refunds, and RLS

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  guest_session_id text,
  buyer_name text not null check (length(trim(buyer_name)) between 2 and 120),
  buyer_email text not null check (length(trim(buyer_email)) between 5 and 160),
  buyer_phone text not null check (length(trim(buyer_phone)) between 7 and 30),
  shipping_address text not null check (length(trim(shipping_address)) between 5 and 300),
  city text not null check (length(trim(city)) > 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  subtotal_pkr integer not null check (subtotal_pkr >= 0),
  discount_pkr integer not null default 0 check (discount_pkr >= 0),
  coupon_code text,
  delivery_fee_pkr integer not null check (delivery_fee_pkr >= 0),
  total_pkr integer not null check (total_pkr >= 0),
  payment_method text not null check (payment_method in ('cod', 'online_sim')),
  payment_status text not null check (
    payment_status in ('unpaid', 'pending', 'paid', 'failed', 'review_required', 'refund_pending', 'refunded')
  ),
  fulfillment_status text not null check (
    fulfillment_status in ('placed', 'packed', 'shipped', 'delivered', 'cancelled')
  ),
  courier text,
  tracking_reference text,
  reservation_expires_at timestamptz,
  stock_restored boolean not null default false,
  is_test boolean not null default true,
  paid_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_id_created_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_created_idx on public.orders (fulfillment_status, created_at desc);
create index if not exists orders_reservation_exp_idx on public.orders (reservation_expires_at)
  where payment_method = 'online_sim' and fulfillment_status = 'placed' and stock_restored = false;

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function private.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid not null references public.variants(id) on delete restrict,
  sku text not null,
  title text not null,
  color text not null,
  size text not null,
  unit_price_pkr integer not null check (unit_price_pkr >= 0),
  qty integer not null check (qty > 0 and qty <= 99),
  line_total_pkr integer not null check (line_total_pkr >= 0),
  image_path text not null default '/images/products/fallback.svg',
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_variant_id_idx on public.order_items (variant_id);

-- Guest tracking tokens (stores ONLY SHA-256 digest; raw token never stored)
create table if not exists public.order_tracking_tokens (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  token_digest text not null unique check (length(token_digest) = 64),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists order_tracking_tokens_order_id_idx on public.order_tracking_tokens (order_id);

-- Idempotent checkout attempts scoped to user or protected guest session
create table if not exists public.checkout_attempts (
  id uuid primary key default gen_random_uuid(),
  scope_key text not null check (length(trim(scope_key)) > 0),
  attempt_key text not null check (length(trim(attempt_key)) >= 6),
  request_fingerprint text not null check (length(request_fingerprint) = 64),
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint checkout_attempts_scope_key_unique unique (scope_key, attempt_key)
);

create index if not exists checkout_attempts_order_id_idx on public.checkout_attempts (order_id);

-- Order lifecycle audit events
create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  actor_type text not null check (actor_type in ('guest', 'customer', 'staff', 'system')),
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  from_state text,
  to_state text,
  note text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists order_events_order_id_created_idx on public.order_events (order_id, created_at asc);
create index if not exists order_events_actor_id_idx on public.order_events (actor_id);

-- Transactional notification outbox (deduplicated by message_key with bounded backoff)
create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  message_key text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  recipient_email text not null,
  template text not null,
  subject text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts > 0),
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notification_outbox_pending_idx
  on public.notification_outbox (status, next_attempt_at)
  where status = 'pending';
create index if not exists notification_outbox_order_id_idx on public.notification_outbox (order_id);

create trigger notification_outbox_set_updated_at
  before update on public.notification_outbox
  for each row execute function private.set_updated_at();

-- Local mail capture inbox (verifiable without external SMTP)
create table if not exists public.local_mail_inbox (
  id uuid primary key default gen_random_uuid(),
  message_key text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  recipient_email text not null,
  subject text not null,
  body_text text not null,
  delivered_at timestamptz not null default now()
);

create index if not exists local_mail_inbox_order_id_idx on public.local_mail_inbox (order_id);

-- Payment attempts & deduplicated provider events
create table if not exists public.payment_attempts (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider text not null check (provider in ('simulator', 'safepay_sandbox')),
  provider_ref text not null unique,
  amount_pkr integer not null check (amount_pkr >= 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  status text not null check (
    status in ('initiated', 'succeeded', 'declined', 'cancelled', 'timed_out', 'review_required')
  ),
  is_test boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_attempts_order_id_idx on public.payment_attempts (order_id);

create trigger payment_attempts_set_updated_at
  before update on public.payment_attempts
  for each row execute function private.set_updated_at();

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('simulator', 'safepay_sandbox')),
  provider_event_id text not null unique,
  order_id uuid references public.orders(id) on delete set null,
  payment_attempt_id uuid references public.payment_attempts(id) on delete set null,
  event_type text not null,
  amount_pkr integer not null check (amount_pkr >= 0),
  currency text not null,
  processed_status text not null,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_events_order_id_idx on public.payment_events (order_id);
create index if not exists payment_events_attempt_id_idx on public.payment_events (payment_attempt_id);

-- Returns, return items & refunds
create table if not exists public.returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  requested_by_user_id uuid references auth.users(id) on delete set null,
  reason text not null check (length(trim(reason)) between 3 and 500),
  status text not null default 'requested' check (
    status in ('requested', 'approved', 'declined', 'received', 'completed')
  ),
  staff_notes text not null default '',
  inspected_by uuid references auth.users(id) on delete set null,
  inspected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists returns_order_id_idx on public.returns (order_id);
create index if not exists returns_requested_by_idx on public.returns (requested_by_user_id);
create index if not exists returns_inspected_by_idx on public.returns (inspected_by);

create trigger returns_set_updated_at
  before update on public.returns
  for each row execute function private.set_updated_at();

create table if not exists public.return_items (
  id uuid primary key default gen_random_uuid(),
  return_id uuid not null references public.returns(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  variant_id uuid not null references public.variants(id) on delete restrict,
  qty integer not null check (qty > 0),
  condition text not null default 'pending' check (condition in ('pending', 'resellable', 'damaged')),
  stock_restored boolean not null default false,
  created_at timestamptz not null default now(),
  constraint return_items_return_order_item_unique unique (return_id, order_item_id)
);

create index if not exists return_items_order_item_id_idx on public.return_items (order_item_id);
create index if not exists return_items_variant_id_idx on public.return_items (variant_id);

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  return_id uuid references public.returns(id) on delete set null,
  payment_attempt_id uuid references public.payment_attempts(id) on delete set null,
  amount_pkr integer not null check (amount_pkr > 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  status text not null default 'pending' check (status in ('pending', 'reconciled', 'cancelled')),
  reason text not null check (length(trim(reason)) > 0),
  is_test boolean not null default true,
  reconciled_by uuid references auth.users(id) on delete set null,
  reconciled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists refunds_order_id_idx on public.refunds (order_id);
create index if not exists refunds_return_id_idx on public.refunds (return_id);
create index if not exists refunds_payment_attempt_id_idx on public.refunds (payment_attempt_id);
create index if not exists refunds_reconciled_by_idx on public.refunds (reconciled_by);

create trigger refunds_set_updated_at
  before update on public.refunds
  for each row execute function private.set_updated_at();

-- Private operational audit log
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);

-- ============================================================================
-- Enable RLS on ALL Phase 3 tables (deny direct shopper writes by default!)
-- ============================================================================
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_tracking_tokens enable row level security;
alter table public.checkout_attempts enable row level security;
alter table public.order_events enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.local_mail_inbox enable row level security;
alter table public.payment_attempts enable row level security;
alter table public.payment_events enable row level security;
alter table public.returns enable row level security;
alter table public.return_items enable row level security;
alter table public.refunds enable row level security;
alter table public.audit_logs enable row level security;

-- Orders: authenticated customers read ONLY their own orders; staff read all
create policy orders_select_own_or_staff on public.orders
  for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_staff()));

-- Order items: customers read items of their own orders; staff read all
create policy order_items_select_own_or_staff on public.order_items
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.user_id = (select auth.uid())
    )
  );

-- Order events: customers read events of their own orders; staff read all
create policy order_events_select_own_or_staff on public.order_events
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.orders o
      where o.id = order_events.order_id and o.user_id = (select auth.uid())
    )
  );

-- Payment attempts: customers read their own order payment attempts; staff read all
create policy payment_attempts_select_own_or_staff on public.payment_attempts
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.orders o
      where o.id = payment_attempts.order_id and o.user_id = (select auth.uid())
    )
  );

-- Returns & return items: customers read their own; staff read all
create policy returns_select_own_or_staff on public.returns
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.orders o
      where o.id = returns.order_id and o.user_id = (select auth.uid())
    )
  );

create policy return_items_select_own_or_staff on public.return_items
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.returns r
      join public.orders o on o.id = r.order_id
      where r.id = return_items.return_id and o.user_id = (select auth.uid())
    )
  );

-- Refunds: customers read their own order refunds; staff read all
create policy refunds_select_own_or_staff on public.refunds
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.orders o
      where o.id = refunds.order_id and o.user_id = (select auth.uid())
    )
  );

-- Strictly staff-only operational tables (zero guest/customer direct reads or writes)
create policy order_tracking_tokens_staff_select on public.order_tracking_tokens
  for select to authenticated
  using ((select private.is_staff()));

create policy checkout_attempts_staff_select on public.checkout_attempts
  for select to authenticated
  using ((select private.is_staff()));

create policy notification_outbox_staff_select on public.notification_outbox
  for select to authenticated
  using ((select private.is_staff()));

create policy local_mail_inbox_staff_select on public.local_mail_inbox
  for select to authenticated
  using ((select private.is_staff()));

create policy payment_events_staff_select on public.payment_events
  for select to authenticated
  using ((select private.is_staff()));

create policy audit_logs_staff_select on public.audit_logs
  for select to authenticated
  using ((select private.is_staff()));
