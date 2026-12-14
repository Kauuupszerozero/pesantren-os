-- PESANTREN OS: Fungsi RPC Reset Kata Sandi Pengguna oleh Pimpinan / Admin IT / Admin Sekretariat

create or replace function public.admin_reset_user_password(
  target_user_id uuid,
  new_password text
)
returns void
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
begin
  if auth.uid() is null then
    raise exception 'Akses ditolak: Anda belum login.';
  end if;

  if not (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('admin_it')
  ) then
    raise exception 'Akses ditolak: Hanya Pimpinan Pondok, Admin IT, atau Admin Sekretariat yang dapat mereset kata sandi.';
  end if;

  if length(trim(new_password)) < 6 then
    raise exception 'Kata sandi baru minimal 6 karakter.';
  end if;

  update auth.users
  set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf')),
      updated_at = now()
  where id = target_user_id;

  if not found then
    raise exception 'Akun pengguna tidak ditemukan.';
  end if;

  insert into public.audit_logs (actor_id, action, table_name, record_id, metadata)
  values (
    auth.uid(),
    'RESET_USER_PASSWORD',
    'auth.users',
    target_user_id,
    jsonb_build_object('target_user_id', target_user_id)
  );
end;
$$;

revoke all on function public.admin_reset_user_password(uuid, text) from public;
grant execute on function public.admin_reset_user_password(uuid, text) to authenticated;
