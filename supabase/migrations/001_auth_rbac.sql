-- PESANTREN OS: Phase 2 Auth & RBAC Foundation
create extension if not exists "pgcrypto";

-- 1. Tabel Master Peran (Roles)
create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  description text,
  created_at timestamptz not null default now()
);

-- 2. Tabel Bagian / Divisi (Departments)
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

-- 3. Tabel Profil Pengguna
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Tabel Penugasan Peran Pengguna
create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete restrict,
  department_id uuid references public.departments(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (user_id, role_id)
);

-- 5. Tabel Audit Log
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_roles_user_id on public.user_roles(user_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs(created_at desc);

-- Trigger updated_at pada profiles
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Trigger otomatis buat profil saat user auth terdaftar
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Fungsi helper RBAC (mencegah infinite recursion pada RLS)
create or replace function public.has_role(target_role text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.id = ur.role_id
    where ur.user_id = auth.uid()
      and r.code = target_role
  );
$$;

-- Aktifkan RLS
alter table public.roles enable row level security;
alter table public.departments enable row level security;
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_logs enable row level security;

-- Policies: roles & departments (baca untuk user login)
drop policy if exists "roles_select_auth" on public.roles;
create policy "roles_select_auth" on public.roles
for select to authenticated using (true);

drop policy if exists "departments_select_auth" on public.departments;
create policy "departments_select_auth" on public.departments
for select to authenticated using (true);

-- Policies: profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
for select to authenticated
using (
  auth.uid() = id
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
for update to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Policies: user_roles
drop policy if exists "user_roles_select_own_or_admin" on public.user_roles;
create policy "user_roles_select_own_or_admin" on public.user_roles
for select to authenticated
using (
  auth.uid() = user_id
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

drop policy if exists "user_roles_manage_admin" on public.user_roles;
create policy "user_roles_manage_admin" on public.user_roles
for all to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

-- Policies: audit_logs
drop policy if exists "audit_logs_select_admin" on public.audit_logs;
create policy "audit_logs_select_admin" on public.audit_logs
for select to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

drop policy if exists "audit_logs_insert_auth" on public.audit_logs;
create policy "audit_logs_insert_auth" on public.audit_logs
for insert to authenticated
with check (auth.uid() = actor_id);

-- Seed 6 Role Resmi PESANTREN OS
insert into public.roles (code, name, description) values
  ('pimpinan_pondok', 'Pimpinan Pondok', 'Akses penuh dashboard, persetujuan, laporan, dan evaluasi'),
  ('admin_sekretariat', 'Admin / Sekretariat', 'Pengelolaan administrasi, persuratan, dokumen, dan pengguna'),
  ('bendahara', 'Bendahara', 'Pengelolaan transaksi, anggaran, dan laporan keuangan'),
  ('kepala_bagian', 'Kepala Bagian', 'Pengelolaan program kerja, kegiatan, dan laporan bagian'),
  ('ustaz_pengurus', 'Ustaz / Pengurus', 'Akses informasi operasional dan tugas yang diberikan'),
  ('wali_santri', 'Wali Santri', 'Akses informasi santri tertaut dan pengumuman resmi')
on conflict (code) do nothing;

-- Seed Bagian Awal
insert into public.departments (code, name) values
  ('sekretariat', 'Sekretariat & Administrasi'),
  ('keuangan', 'Keuangan & Bendahara'),
  ('pendidikan', 'Pendidikan & Akademik'),
  ('kesantrian', 'Kesantrian & Pengasuhan'),
  ('sarpras', 'Sarana & Prasarana')
on conflict (code) do nothing;
