-- Tasks 1.9, 1.10, 1.11: Identity, staff membership, saved items, RLS, and Storage policies

-- Customer profiles (never contains a role or admin flag)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  default_city text check (default_city is null or default_city in ('Lahore', 'Karachi', 'Islamabad')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Auto-create profile row when a new auth user signs up
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Server-managed staff membership table (never client-editable)
create table if not exists public.staff_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_members_granted_by_idx on public.staff_members (granted_by);

create trigger staff_members_set_updated_at
  before update on public.staff_members
  for each row execute function private.set_updated_at();

-- Private staff helper for RLS policies (non-exposed schema, checks auth.uid())
create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_members sm
    where sm.user_id = (select auth.uid())
      and sm.role in ('owner', 'staff')
  );
$$;

revoke all on function private.is_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_staff() to authenticated;

-- Saved cart items (unique by user + variant)
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  variant_id uuid not null references public.variants(id) on delete cascade,
  qty integer not null check (qty > 0 and qty <= 99),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_user_variant_unique unique (user_id, variant_id)
);

create index if not exists cart_items_user_id_idx on public.cart_items (user_id);
create index if not exists cart_items_variant_id_idx on public.cart_items (variant_id);

create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function private.set_updated_at();

-- Saved wishlist items (unique by user + product)
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlist_items_user_product_unique unique (user_id, product_id)
);

create index if not exists wishlist_items_user_id_idx on public.wishlist_items (user_id);
create index if not exists wishlist_items_product_id_idx on public.wishlist_items (product_id);

-- ============================================================================
-- Enable Row-Level Security on ALL public tables
-- ============================================================================
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.product_images enable row level security;
alter table public.stock_moves enable row level security;
alter table public.profiles enable row level security;
alter table public.staff_members enable row level security;
alter table public.cart_items enable row level security;
alter table public.wishlist_items enable row level security;

-- 1. categories: public read; staff write
create policy categories_read_public on public.categories
  for select to anon, authenticated
  using (true);

create policy categories_staff_insert on public.categories
  for insert to authenticated
  with check ((select private.is_staff()));

create policy categories_staff_update on public.categories
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy categories_staff_delete on public.categories
  for delete to authenticated
  using ((select private.is_staff()));

-- 2. products: guests see published only; staff see & manage all
create policy products_read_anon on public.products
  for select to anon
  using (status = 'published');

create policy products_read_authenticated on public.products
  for select to authenticated
  using (status = 'published' or (select private.is_staff()));

create policy products_staff_insert on public.products
  for insert to authenticated
  with check ((select private.is_staff()));

create policy products_staff_update on public.products
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy products_staff_delete on public.products
  for delete to authenticated
  using ((select private.is_staff()));

-- 3. variants: guests see variants of published products only; staff manage all
create policy variants_read_anon on public.variants
  for select to anon
  using (
    exists (
      select 1 from public.products p
      where p.id = variants.product_id and p.status = 'published'
    )
  );

create policy variants_read_authenticated on public.variants
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.products p
      where p.id = variants.product_id and p.status = 'published'
    )
  );

create policy variants_staff_insert on public.variants
  for insert to authenticated
  with check ((select private.is_staff()));

create policy variants_staff_update on public.variants
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy variants_staff_delete on public.variants
  for delete to authenticated
  using ((select private.is_staff()));

-- 4. product_images: guests see images of published products only; staff manage all
create policy product_images_read_anon on public.product_images
  for select to anon
  using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id and p.status = 'published'
    )
  );

create policy product_images_read_authenticated on public.product_images
  for select to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.products p
      where p.id = product_images.product_id and p.status = 'published'
    )
  );

create policy product_images_staff_insert on public.product_images
  for insert to authenticated
  with check ((select private.is_staff()));

create policy product_images_staff_update on public.product_images
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy product_images_staff_delete on public.product_images
  for delete to authenticated
  using ((select private.is_staff()));

-- 5. stock_moves: strictly staff-only read & append (no shopper access, no edits/deletes)
create policy stock_moves_staff_select on public.stock_moves
  for select to authenticated
  using ((select private.is_staff()));

create policy stock_moves_staff_insert on public.stock_moves
  for insert to authenticated
  with check ((select private.is_staff()));

-- 6. profiles: users read/update only their own profile; staff may read
create policy profiles_select_own_or_staff on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or (select private.is_staff()));

create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 7. staff_members: authenticated users may read ONLY their own membership row; NO client writes
create policy staff_members_select_own on public.staff_members
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- 8. cart_items: strict owner-only CRUD
create policy cart_items_select_own on public.cart_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy cart_items_insert_own on public.cart_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy cart_items_update_own on public.cart_items
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy cart_items_delete_own on public.cart_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 9. wishlist_items: strict owner-only read/insert/delete
create policy wishlist_items_select_own on public.wishlist_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy wishlist_items_insert_own on public.wishlist_items
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy wishlist_items_delete_own on public.wishlist_items
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============================================================================
-- Storage bucket & file policies (draft media private, staff-only writes)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-media',
  'product-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

-- Guests and customers can read ONLY objects under published/
create policy product_media_read_published on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'product-media'
    and (storage.foldername(name))[1] = 'published'
  );

-- Staff can read all objects including draft/
create policy product_media_read_staff on storage.objects
  for select to authenticated
  using (
    bucket_id = 'product-media'
    and (select private.is_staff())
  );

-- Staff-only uploads, upserts (INSERT + SELECT + UPDATE), and deletes
create policy product_media_insert_staff on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'product-media'
    and (select private.is_staff())
  );

create policy product_media_update_staff on storage.objects
  for update to authenticated
  using (
    bucket_id = 'product-media'
    and (select private.is_staff())
  )
  with check (
    bucket_id = 'product-media'
    and (select private.is_staff())
  );

create policy product_media_delete_staff on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'product-media'
    and (select private.is_staff())
  );
