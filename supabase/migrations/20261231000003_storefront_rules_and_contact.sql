-- Phase 2: Storefront rules (coupons, shipping_rules) and local contact capture

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(trim(code)) and length(code) >= 3),
  percentage integer not null check (percentage >= 1 and percentage <= 90),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint coupons_valid_window check (ends_at is null or ends_at > starts_at)
);

create trigger coupons_set_updated_at
  before update on public.coupons
  for each row execute function private.set_updated_at();

create table if not exists public.shipping_rules (
  id uuid primary key default gen_random_uuid(),
  city text not null unique check (length(trim(city)) > 0),
  fee_pkr integer not null check (fee_pkr >= 0),
  free_threshold_pkr integer not null check (free_threshold_pkr >= 0),
  estimated_days text not null default '2–4 business days',
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger shipping_rules_set_updated_at
  before update on public.shipping_rules
  for each row execute function private.set_updated_at();

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  email text not null check (length(trim(email)) between 5 and 160),
  subject text not null check (length(trim(subject)) between 2 and 160),
  message text not null check (length(trim(message)) between 10 and 2000),
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.coupons enable row level security;
alter table public.shipping_rules enable row level security;
alter table public.contact_messages enable row level security;

-- Coupons: public read enabled rules (server validates active window); staff full write
create policy coupons_read_public on public.coupons
  for select to anon, authenticated
  using (enabled = true or (select private.is_staff()));

create policy coupons_staff_insert on public.coupons
  for insert to authenticated
  with check ((select private.is_staff()));

create policy coupons_staff_update on public.coupons
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy coupons_staff_delete on public.coupons
  for delete to authenticated
  using ((select private.is_staff()));

-- Shipping rules: public read; staff full write
create policy shipping_rules_read_public on public.shipping_rules
  for select to anon, authenticated
  using (true);

create policy shipping_rules_staff_insert on public.shipping_rules
  for insert to authenticated
  with check ((select private.is_staff()));

create policy shipping_rules_staff_update on public.shipping_rules
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy shipping_rules_staff_delete on public.shipping_rules
  for delete to authenticated
  using ((select private.is_staff()));

-- Contact messages: guests & customers may submit; strictly staff-only read
create policy contact_messages_insert_public on public.contact_messages
  for insert to anon, authenticated
  with check (
    length(trim(name)) between 2 and 120
    and length(trim(email)) between 5 and 160
    and length(trim(subject)) between 2 and 160
    and length(trim(message)) between 10 and 2000
  );

create policy contact_messages_select_staff on public.contact_messages
  for select to authenticated
  using ((select private.is_staff()));

-- Seed default demo coupon & domestic shipping rules (idempotent)
insert into public.coupons (code, percentage, starts_at, ends_at, enabled)
values ('WELCOME10', 10, '2026-01-01T00:00:00Z', null, true)
on conflict (code) do nothing;

insert into public.shipping_rules (city, fee_pkr, free_threshold_pkr, estimated_days, enabled)
values
  ('Lahore', 250, 7000, '1–2 business days', true),
  ('Karachi', 250, 7000, '3–4 business days', true),
  ('Islamabad', 250, 7000, '2–3 business days', true)
on conflict (city) do nothing;
