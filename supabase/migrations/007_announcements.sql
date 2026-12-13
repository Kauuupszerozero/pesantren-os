-- PESANTREN OS: Phase 8 Communication & Announcements (M06)

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  audience text not null default 'all'
    check (audience in ('all', 'staff_only', 'wali_santri')),
  is_pinned boolean not null default false,
  is_active boolean not null default true,
  published_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_announcements_active_created
  on public.announcements(is_active, is_pinned desc, created_at desc);

drop trigger if exists trg_announcements_updated_at on public.announcements;
create trigger trg_announcements_updated_at
before update on public.announcements
for each row execute function public.set_updated_at();

-- Trigger kirim notifikasi otomatis saat pengumuman baru dibuat
create or replace function public.notify_on_announcement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (user_id, title, message, link_path)
  select distinct p.id, new.title, left(new.content, 140), '/modul/komunikasi'
  from public.profiles p
  left join public.user_roles ur on ur.user_id = p.id
  left join public.roles r on r.id = ur.role_id
  where p.is_active = true
    and (
      new.audience = 'all'
      or (new.audience = 'staff_only' and coalesce(r.code, '') <> 'wali_santri')
      or (new.audience = 'wali_santri' and r.code in ('wali_santri', 'pimpinan_pondok', 'admin_sekretariat'))
    );
  return new;
end;
$$;

drop trigger if exists trg_notify_on_announcement on public.announcements;
create trigger trg_notify_on_announcement
after insert on public.announcements
for each row execute function public.notify_on_announcement();

alter table public.announcements enable row level security;

drop policy if exists "announcements_select_audience" on public.announcements;
create policy "announcements_select_audience" on public.announcements
for select to authenticated
using (
  is_active = true
  and (
    audience = 'all'
    or (audience = 'staff_only' and not public.has_role('wali_santri'))
    or (
      audience = 'wali_santri'
      and (
        public.has_role('wali_santri')
        or public.has_role('pimpinan_pondok')
        or public.has_role('admin_sekretariat')
      )
    )
  )
);

drop policy if exists "announcements_insert_authorized" on public.announcements;
create policy "announcements_insert_authorized" on public.announcements
for insert to authenticated
with check (
  published_by = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('kepala_bagian')
  )
);

drop policy if exists "announcements_update_authorized" on public.announcements;
create policy "announcements_update_authorized" on public.announcements
for update to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or published_by = auth.uid()
);
