-- Güven Motor: Aksesuar / Yedek Parça modülü
-- Supabase SQL Editor'de çalıştırın. Tekrar çalıştırmak güvenlidir (idempotent).

create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  category    text not null check (category in ('accessory', 'spare_part')),
  title       text not null,
  description text,
  price       numeric(12,2) not null default 0,
  images      text[] not null default '{}',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create index if not exists products_active_cat_created_idx
  on public.products (is_active, category, created_at desc);

alter table public.products enable row level security;

-- Aktif ürünleri herkes (müşteriler) okuyabilir; yazma/güncelleme/silme yalnızca service_role ile yapılır.
drop policy if exists "Public read active products" on public.products;
create policy "Public read active products"
  on public.products
  for select
  using (is_active = true);

-- Public Storage bucket: product-images
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images"
  on storage.objects
  for select
  using (bucket_id = 'product-images');
