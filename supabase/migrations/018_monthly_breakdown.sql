-- PESANTREN OS: Tambah Daftar Rincian Komponen Pembayaran Bulanan

alter table public.payment_settings
  add column if not exists monthly_breakdown jsonb not null default '[]'::jsonb;
