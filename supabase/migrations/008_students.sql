-- PESANTREN OS: Phase 9 Students & Guardians (M08)

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  nis text unique not null,
  full_name text not null,
  gender text not null default 'L' check (gender in ('L', 'P')),
  birth_date date,
  entry_year int not null default extract(year from current_date)::int,
  dormitory_room text,
  status text not null default 'aktif'
    check (status in ('aktif', 'cuti', 'lulus', 'keluar')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.guardians (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  email text,
  address text,
  user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_guardians (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  guardian_id uuid not null references public.guardians(id) on delete cascade,
  relationship text not null default 'Wali',
  created_at timestamptz not null default now(),
  unique (student_id, guardian_id)
);

create index if not exists idx_students_name on public.students(full_name);
create index if not exists idx_students_status on public.students(status);
create index if not exists idx_guardians_user_id on public.guardians(user_id);

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
before update on public.students
for each row execute function public.set_updated_at();

drop trigger if exists trg_guardians_updated_at on public.guardians;
create trigger trg_guardians_updated_at
before update on public.guardians
for each row execute function public.set_updated_at();

alter table public.students enable row level security;
alter table public.guardians enable row level security;
alter table public.student_guardians enable row level security;

-- RLS students: Staf internal baca semua; Wali Santri hanya baca anak tertaut
drop policy if exists "students_select_authorized" on public.students;
create policy "students_select_authorized" on public.students
for select to authenticated
using (
  not public.has_role('wali_santri')
  or exists (
    select 1
    from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = students.id
      and g.user_id = auth.uid()
  )
);

drop policy if exists "students_manage_admin" on public.students;
create policy "students_manage_admin" on public.students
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

-- RLS guardians & student_guardians
drop policy if exists "guardians_select_authorized" on public.guardians;
create policy "guardians_select_authorized" on public.guardians
for select to authenticated
using (
  not public.has_role('wali_santri')
  or user_id = auth.uid()
);

drop policy if exists "guardians_manage_admin" on public.guardians;
create policy "guardians_manage_admin" on public.guardians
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

drop policy if exists "student_guardians_select_authorized" on public.student_guardians;
create policy "student_guardians_select_authorized" on public.student_guardians
for select to authenticated
using (
  not public.has_role('wali_santri')
  or exists (
    select 1 from public.guardians g
    where g.id = student_guardians.guardian_id
      and g.user_id = auth.uid()
  )
);

drop policy if exists "student_guardians_manage_admin" on public.student_guardians;
create policy "student_guardians_manage_admin" on public.student_guardians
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
