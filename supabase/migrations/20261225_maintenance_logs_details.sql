-- Güven Motor: bakım kayıtlarını genişlet (mevcut maintenance_logs tablosu üzerinden)
-- Supabase SQL Editor'de çalıştırın. Tekrar çalıştırmak güvenlidir (idempotent).

-- 1) Yeni kolonlar (id, customer_id FK, service_date, km, created_at zaten mevcut)
alter table public.maintenance_logs
  add column if not exists motorcycle_model  text,
  add column if not exists work_done         text,
  add column if not exists remaining_balance numeric(12,2) not null default 0;

-- service_date varsayılanı bugün olsun (zaten varsa değişmez)
alter table public.maintenance_logs
  alter column service_date set default current_date;

-- 2) Sıralama/liste performansı
create index if not exists maintenance_logs_customer_date_idx
  on public.maintenance_logs (customer_id, service_date desc, service_time desc);

-- 3) RLS: açık kalsın. Usta paneli service-role ile (RLS'i atlayarak) yazar/siler,
--    müşteri ekranı yalnızca access_token doğrulayan sunucu rotası / RPC ile OKUR.
--    anon/authenticated için doğrudan tablo politikası EKLENMEZ (başka müşterilerin kayıtları sızmaz).
alter table public.maintenance_logs enable row level security;
