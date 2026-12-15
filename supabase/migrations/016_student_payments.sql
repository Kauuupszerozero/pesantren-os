-- PESANTREN OS: Pembayaran Bulanan (SPP) & Pembayaran Lainnya Santri

create table if not exists public.student_monthly_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  year int not null,
  month int not null check (month between 1 and 12),
  amount numeric(14,2) not null default 0,
  is_paid boolean not null default false,
  paid_at timestamptz,
  notes text,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, year, month)
);

create table if not exists public.student_other_payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null,
  amount numeric(14,2) not null default 0,
  is_paid boolean not null default false,
  due_date date,
  paid_at timestamptz,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_monthly_payments_student_year
  on public.student_monthly_payments(student_id, year);
create index if not exists idx_other_payments_student
  on public.student_other_payments(student_id, created_at desc);

drop trigger if exists trg_monthly_payments_updated_at on public.student_monthly_payments;
create trigger trg_monthly_payments_updated_at
before update on public.student_monthly_payments
for each row execute function public.set_updated_at();

drop trigger if exists trg_other_payments_updated_at on public.student_other_payments;
create trigger trg_other_payments_updated_at
before update on public.student_other_payments
for each row execute function public.set_updated_at();

alter table public.student_monthly_payments enable row level security;
alter table public.student_other_payments enable row level security;

-- Policy SELECT: Staf internal baca semua; Wali Santri hanya baca anak tertaut
drop policy if exists "monthly_payments_select_auth" on public.student_monthly_payments;
create policy "monthly_payments_select_auth" on public.student_monthly_payments
for select to authenticated
using (
  not public.has_role('wali_santri')
  or exists (
    select 1
    from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = student_monthly_payments.student_id
      and g.user_id = auth.uid()
  )
);

drop policy if exists "other_payments_select_auth" on public.student_other_payments;
create policy "other_payments_select_auth" on public.student_other_payments
for select to authenticated
using (
  not public.has_role('wali_santri')
  or exists (
    select 1
    from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where sg.student_id = student_other_payments.student_id
      and g.user_id = auth.uid()
  )
);

-- Policy Kelola: Pimpinan Pondok, Admin IT, Admin Sekretariat, dan Bendahara
drop policy if exists "monthly_payments_manage_staff" on public.student_monthly_payments;
create policy "monthly_payments_manage_staff" on public.student_monthly_payments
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

drop policy if exists "other_payments_manage_staff" on public.student_other_payments;
create policy "other_payments_manage_staff" on public.student_other_payments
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
