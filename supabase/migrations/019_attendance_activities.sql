-- PESANTREN OS: Tambah Jenis Kegiatan & Keterangan pada Absensi Kehadiran (M07)

alter table public.attendance
  add column if not exists activity_type text not null default 'KBM',
  add column if not exists notes text;

create index if not exists idx_attendance_activity_type
  on public.attendance(activity_type, attendance_date desc);
