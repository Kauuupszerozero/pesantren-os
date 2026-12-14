-- PESANTREN OS: Media Foto/Video di M06 Komunikasi & Jadwal Kegiatan (Harian/Bulanan/Tahunan) di M07 Akademik

-- 1. Tambah kolom media pada tabel announcements
alter table public.announcements
  add column if not exists media_path text,
  add column if not exists media_type text check (media_type in ('image', 'video')),
  add column if not exists media_name text;

-- 2. Batasi INSERT & UPDATE pengumuman HANYA untuk Pimpinan Pondok dan Admin IT
drop policy if exists "announcements_insert_authorized" on public.announcements;
create policy "announcements_insert_authorized" on public.announcements
for insert to authenticated
with check (
  published_by = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_it')
  )
);

drop policy if exists "announcements_update_authorized" on public.announcements;
create policy "announcements_update_authorized" on public.announcements
for update to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_it')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_it')
);

-- 3. Buat Storage Bucket privat untuk foto & video pengumuman
insert into storage.buckets (id, name, public)
values ('pesantren-media', 'pesantren-media', false)
on conflict (id) do nothing;

drop policy if exists "pesantren_media_select_auth" on storage.objects;
create policy "pesantren_media_select_auth" on storage.objects
for select to authenticated
using (bucket_id = 'pesantren-media');

drop policy if exists "pesantren_media_manage_admin" on storage.objects;
create policy "pesantren_media_manage_admin" on storage.objects
for all to authenticated
using (
  bucket_id = 'pesantren-media'
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_it')
  )
)
with check (
  bucket_id = 'pesantren-media'
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_it')
  )
);

-- 4. Buat tabel Jadwal Kegiatan Akademik (Harian, Bulanan, Tahunan)
create table if not exists public.academic_activities (
  id uuid primary key default gen_random_uuid(),
  period_type text not null check (period_type in ('harian', 'bulanan', 'tahunan')),
  title text not null,
  schedule_label text not null,
  location text,
  pic_name text,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_academic_activities_period
  on public.academic_activities(period_type, created_at desc);

drop trigger if exists trg_academic_activities_updated_at on public.academic_activities;
create trigger trg_academic_activities_updated_at
before update on public.academic_activities
for each row execute function public.set_updated_at();

alter table public.academic_activities enable row level security;

drop policy if exists "academic_activities_select_auth" on public.academic_activities;
create policy "academic_activities_select_auth" on public.academic_activities
for select to authenticated
using (true);

drop policy if exists "academic_activities_manage_staff" on public.academic_activities;
create policy "academic_activities_manage_staff" on public.academic_activities
for all to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_it')
  or public.has_role('admin_sekretariat')
  or public.has_role('kepala_bagian')
  or public.has_role('ustaz_pengurus')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_it')
  or public.has_role('admin_sekretariat')
  or public.has_role('kepala_bagian')
  or public.has_role('ustaz_pengurus')
);
