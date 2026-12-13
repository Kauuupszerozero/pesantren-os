-- PESANTREN OS: Phase 7 Reporting & Evaluations (M05)

create table if not exists public.evaluations (
  id uuid primary key default gen_random_uuid(),
  period_label text not null,
  subject_name text not null,
  score int not null check (score >= 0 and score <= 100),
  notes text,
  evaluated_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_evaluations_created on public.evaluations(created_at desc);

alter table public.evaluations enable row level security;

drop policy if exists "evaluations_select_staff" on public.evaluations;
create policy "evaluations_select_staff" on public.evaluations
for select to authenticated
using (not public.has_role('wali_santri'));

drop policy if exists "evaluations_insert_authorized" on public.evaluations;
create policy "evaluations_insert_authorized" on public.evaluations
for insert to authenticated
with check (
  evaluated_by = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('kepala_bagian')
  )
);
