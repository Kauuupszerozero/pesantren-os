-- PESANTREN OS: Tambah Role Admin IT & Hak Akses Penuh Setara Pimpinan Pondok

-- 1. Tambah Role Admin IT
insert into public.roles (code, name, description) values
  ('admin_it', 'Admin IT', 'Pengelola sistem, akun pengguna, hak akses penuh, dan infrastruktur IT')
on conflict (code) do update
set name = excluded.name,
    description = excluded.description;

-- 2. Tambah Bagian IT & Sistem Informasi
insert into public.departments (code, name) values
  ('it_sistem', 'IT & Sistem Informasi')
on conflict (code) do nothing;

-- 3. Perbarui fungsi has_role agar Admin IT otomatis memiliki hak akses penuh
--    setara Pimpinan Pondok dan peran pengelola di semua modul & Storage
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
      and (
        r.code = target_role
        or (
          r.code = 'admin_it'
          and target_role in (
            'pimpinan_pondok',
            'admin_sekretariat',
            'bendahara',
            'kepala_bagian',
            'ustaz_pengurus'
          )
        )
      )
  );
$$;

-- 4. Perbarui Policy profiles agar pimpinan/admin_it bisa mengelola status & profil anggota
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
for update to authenticated
using (
  auth.uid() = id
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or public.has_role('admin_it')
)
with check (
  auth.uid() = id
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or public.has_role('admin_it')
);
