-- PESANTREN OS: Pengaturan Rekening Transfer Bank & Kode QRIS Pembayaran Santri

create table if not exists public.payment_settings (
  id int primary key default 1 check (id = 1),
  bank_name text not null default '',
  bank_account_number text not null default '',
  bank_account_holder text not null default '',
  qris_image_path text,
  payment_instructions text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_payment_settings_updated_at on public.payment_settings;
create trigger trg_payment_settings_updated_at
before update on public.payment_settings
for each row execute function public.set_updated_at();

alter table public.payment_settings enable row level security;

drop policy if exists "payment_settings_select_auth" on public.payment_settings;
create policy "payment_settings_select_auth" on public.payment_settings
for select to authenticated
using (true);

drop policy if exists "payment_settings_manage_staff" on public.payment_settings;
create policy "payment_settings_manage_staff" on public.payment_settings
for all to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_it')
  or public.has_role('admin_sekretariat')
  or public.has_role('bendahara')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_it')
  or public.has_role('admin_sekretariat')
  or public.has_role('bendahara')
);

-- Pastikan bucket pesantren-media tersedia & Bendahara/Sekretariat bisa unggah QRIS
insert into storage.buckets (id, name, public)
values ('pesantren-media', 'pesantren-media', false)
on conflict (id) do nothing;

drop policy if exists "pesantren_media_qris_manage" on storage.objects;
create policy "pesantren_media_qris_manage" on storage.objects
for all to authenticated
using (
  bucket_id = 'pesantren-media'
  and name like 'qris/%'
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_it')
    or public.has_role('admin_sekretariat')
    or public.has_role('bendahara')
  )
)
with check (
  bucket_id = 'pesantren-media'
  and name like 'qris/%'
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_it')
    or public.has_role('admin_sekretariat')
    or public.has_role('bendahara')
  )
);
