-- PESANTREN OS: Phase 3 Dashboard Core (Tasks & Notifications)

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  assigned_to uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  department_id uuid references public.departments(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'done')),
  due_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  link_path text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_tasks_assigned_to on public.tasks(assigned_to);
create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_notifications_user_read
  on public.notifications(user_id, is_read, created_at desc);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "tasks_select_authorized" on public.tasks;
create policy "tasks_select_authorized" on public.tasks
for select to authenticated
using (
  assigned_to = auth.uid()
  or created_by = auth.uid()
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

drop policy if exists "tasks_insert_staff" on public.tasks;
create policy "tasks_insert_staff" on public.tasks
for insert to authenticated
with check (
  not public.has_role('wali_santri')
  and created_by = auth.uid()
);

drop policy if exists "tasks_update_authorized" on public.tasks;
create policy "tasks_update_authorized" on public.tasks
for update to authenticated
using (
  assigned_to = auth.uid()
  or created_by = auth.uid()
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
)
with check (
  assigned_to = auth.uid()
  or created_by = auth.uid()
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
for select to authenticated
using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
