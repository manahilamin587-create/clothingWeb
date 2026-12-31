-- Task 1.6: Catalog, variant inventory, product media, and stock movement ledger

create schema if not exists private;
revoke all on schema private from public;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Categories (1:N products)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null unique,
  description text not null default '',
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger categories_set_updated_at
  before update on public.categories
  for each row execute function private.set_updated_at();

-- Products (styles)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  fabric text not null check (length(trim(fabric)) > 0),
  status text not null default 'draft' check (status in ('published', 'draft', 'archived')),
  is_featured boolean not null default false,
  cut_notes text not null default '',
  care_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_category_id_idx on public.products (category_id);
create index if not exists products_status_created_idx on public.products (status, created_at desc, id);
create index if not exists products_featured_published_idx on public.products (is_featured) where status = 'published';

create trigger products_set_updated_at
  before update on public.products
  for each row execute function private.set_updated_at();

-- Variants (SKU-level color + size + stock + integer PKR price)
create table if not exists public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  sku text not null unique check (length(trim(sku)) > 0),
  color text not null check (length(trim(color)) > 0),
  size text not null check (length(trim(size)) > 0),
  price_pkr integer not null check (price_pkr >= 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  stock integer not null default 0 check (stock >= 0),
  image_key text not null check (length(trim(image_key)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint variants_product_color_size_unique unique (product_id, color, size)
);

create index if not exists variants_product_id_idx on public.variants (product_id);
create index if not exists variants_color_size_stock_idx on public.variants (color, size, stock);
create index if not exists variants_price_pkr_idx on public.variants (price_pkr);

create trigger variants_set_updated_at
  before update on public.variants
  for each row execute function private.set_updated_at();

-- Product images (linked to product + color + image_key with dimensions & usage rights)
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  color text not null check (length(trim(color)) > 0),
  image_key text not null check (length(trim(image_key)) > 0),
  path text not null check (length(trim(path)) > 0),
  alt text not null check (length(trim(alt)) > 0),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  sort_position integer not null default 0 check (sort_position >= 0),
  usage_rights text not null check (length(trim(usage_rights)) > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_images_product_key_pos_unique unique (product_id, image_key, sort_position)
);

create index if not exists product_images_product_color_pos_idx
  on public.product_images (product_id, color, sort_position);

create trigger product_images_set_updated_at
  before update on public.product_images
  for each row execute function private.set_updated_at();

-- Stock movement ledger (signed delta, reason, unique idempotency action_key)
create table if not exists public.stock_moves (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants(id) on delete restrict,
  quantity_delta integer not null check (quantity_delta <> 0),
  reason text not null check (length(trim(reason)) > 0),
  action_key text not null unique check (length(trim(action_key)) > 0),
  actor_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists stock_moves_variant_created_idx
  on public.stock_moves (variant_id, created_at desc);
create index if not exists stock_moves_actor_id_idx
  on public.stock_moves (actor_id);
