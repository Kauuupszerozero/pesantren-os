-- PESANTREN OS: Phase 9 Inventory (M09) & HR (M10)

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  asset_code text unique not null,
  name text not null,
  category text not null default 'Umum',
  condition text not null default 'baik'
    check (condition in ('baik', 'rusak_ringan', 'rusak_berat')),
  location text,
  created_at timestamptz not null default now()
);

create table if not exists public.asset_loans (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  borrower_name text not null,
  loan_date date not null default current_date,
  return_date date,
  status text not null default 'dipinjam' check (status in ('dipinjam', 'dikembalikan')),
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  maintenance_date date not null default current_date,
  notes text not null,
  cost numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.positions (
  id uuid primary key default gen_random_uuid(),
  title text unique not null,
  level_order int not null default 10,
  created_at timestamptz not null default now()
);

create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  nip text unique not null,
  full_name text not null,
  phone text,
  status text not null default 'aktif' check (status in ('aktif', 'nonaktif')),
  profile_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff(id) on delete cascade,
  position_id uuid not null references public.positions(id) on delete restrict,
  department_id uuid references public.departments(id) on delete set null,
  start_date date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.assets enable row level security;
alter table public.asset_loans enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.positions enable row level security;
alter table public.staff enable row level security;
alter table public.staff_assignments enable row level security;

-- RLS Inventaris (hanya staf internal)
drop policy if exists "assets_select_staff" on public.assets;
create policy "assets_select_staff" on public.assets
for select to authenticated using (not public.has_role('wali_santri'));

drop policy if exists "assets_manage_staff" on public.assets;
create policy "assets_manage_staff" on public.assets
for all to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or public.has_role('kepala_bagian')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or public.has_role('kepala_bagian')
);

drop policy if exists "asset_loans_select_staff" on public.asset_loans;
create policy "asset_loans_select_staff" on public.asset_loans
for select to authenticated using (not public.has_role('wali_santri'));

drop policy if exists "asset_loans_manage_staff" on public.asset_loans;
create policy "asset_loans_manage_staff" on public.asset_loans
for all to authenticated
using (not public.has_role('wali_santri'))
with check (not public.has_role('wali_santri'));

drop policy if exists "maintenance_select_staff" on public.maintenance_records;
create policy "maintenance_select_staff" on public.maintenance_records
for select to authenticated using (not public.has_role('wali_santri'));

drop policy if exists "maintenance_manage_staff" on public.maintenance_records;
create policy "maintenance_manage_staff" on public.maintenance_records
for all to authenticated
using (not public.has_role('wali_santri'))
with check (not public.has_role('wali_santri'));

-- RLS SDM & Kepengurusan
drop policy if exists "positions_select_staff" on public.positions;
create policy "positions_select_staff" on public.positions
for select to authenticated using (not public.has_role('wali_santri'));

drop policy if exists "staff_select_staff" on public.staff;
create policy "staff_select_staff" on public.staff
for select to authenticated using (not public.has_role('wali_santri'));

drop policy if exists "staff_manage_admin" on public.staff;
create policy "staff_manage_admin" on public.staff
for all to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

drop policy if exists "staff_assignments_select_staff" on public.staff_assignments;
create policy "staff_assignments_select_staff" on public.staff_assignments
for select to authenticated using (not public.has_role('wali_santri'));

drop policy if exists "staff_assignments_manage_admin" on public.staff_assignments;
create policy "staff_assignments_manage_admin" on public.staff_assignments
for all to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

-- Seed Jabatan Awal
insert into public.positions (title, level_order) values
  ('Pimpinan Pondok', 1),
  ('Sekretaris Umum', 2),
  ('Bendahara', 3),
  ('Kepala Bagian', 4),
  ('Ustaz / Pengajar', 5),
  ('Pengurus Harian', 6)
on conflict (title) do nothing;
