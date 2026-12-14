-- PESANTREN OS: Otomatisasi Profil & Role Awal saat Daftar Akun Mandiri

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role_id uuid;
begin
  -- 1. Simpan profil dasar termasuk No. HP jika ada
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    nullif(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do update
  set full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
      phone = coalesce(excluded.phone, public.profiles.phone);

  -- 2. Jika mendaftar sebagai Orang Tua / Wali Santri, otomatis beri role wali_santri
  if (new.raw_user_meta_data ->> 'register_as') = 'wali_santri' then
    select id into v_role_id
    from public.roles
    where code = 'wali_santri'
    limit 1;

    if v_role_id is not null then
      insert into public.user_roles (user_id, role_id)
      values (new.id, v_role_id)
      on conflict (user_id, role_id) do nothing;
    end if;
  end if;

  return new;
end;
$$;
