-- PESANTREN OS: Phase 5 Program Kerja & Kegiatan (M03)

create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  period_type text not null default 'monthly'
    check (period_type in ('annual', 'monthly')),
  period_label text not null,
  department_id uuid references public.departments(id) on delete set null,
  pic_id uuid references public.profiles(id) on delete set null,
  target_summary text,
  status text not null default 'active'
    check (status in ('planned', 'active', 'completed', 'cancelled')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  title text not null,
  activity_date date not null default current_date,
  pic_id uuid references public.profiles(id) on delete set null,
  progress_percent int not null default 0
    check (progress_percent >= 0 and progress_percent <= 100),
  status text not null default 'planned'
    check (status in ('planned', 'in_progress', 'completed')),
  evaluation_note text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_programs_period on public.programs(period_type, status);
create index if not exists idx_activities_program_date on public.activities(program_id, activity_date desc);

drop trigger if exists trg_programs_updated_at on public.programs;
create trigger trg_programs_updated_at
before update on public.programs
for each row execute function public.set_updated_at();

drop trigger if exists trg_activities_updated_at on public.activities;
create trigger trg_activities_updated_at
before update on public.activities
for each row execute function public.set_updated_at();

alter table public.programs enable row level security;
alter table public.activities enable row level security;

-- RLS programs: staf internal dapat membaca; pimpinan/admin/kabag dapat mengelola
drop policy if exists "programs_select_staff" on public.programs;
create policy "programs_select_staff" on public.programs
for select to authenticated
using (not public.has_role('wali_santri'));

drop policy if exists "programs_insert_authorized" on public.programs;
create policy "programs_insert_authorized" on public.programs
for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('kepala_bagian')
  )
);

drop policy if exists "programs_update_authorized" on public.programs;
create policy "programs_update_authorized" on public.programs
for update to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or public.has_role('kepala_bagian')
  or pic_id = auth.uid()
);

-- RLS activities: staf internal dapat membaca; PIC/kabag/admin/pimpinan dapat update progres & evaluasi
drop policy if exists "activities_select_staff" on public.activities;
create policy "activities_select_staff" on public.activities
for select to authenticated
using (not public.has_role('wali_santri'));

drop policy if exists "activities_insert_authorized" on public.activities;
create policy "activities_insert_authorized" on public.activities
for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('kepala_bagian')
  )
);

drop policy if exists "activities_update_authorized" on public.activities;
create policy "activities_update_authorized" on public.activities
for update to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or public.has_role('kepala_bagian')
  or pic_id = auth.uid()
  or created_by = auth.uid()
);
