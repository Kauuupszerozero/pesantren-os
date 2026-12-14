-- PESANTREN OS: Fungsi RPC Hapus Akun Permanen oleh Pimpinan / Admin IT / Admin Sekretariat

create or replace function public.admin_delete_user(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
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
    raise exception 'Akses ditolak: Hanya Pimpinan Pondok, Admin IT, atau Admin Sekretariat yang dapat menghapus akun.';
  end if;

  if target_user_id = auth.uid() then
    raise exception 'Tidak dapat menghapus akun yang sedang Anda gunakan.';
  end if;

  insert into public.audit_logs (actor_id, action, table_name, record_id, metadata)
  values (
    auth.uid(),
    'DELETE_USER',
    'auth.users',
    target_user_id,
    jsonb_build_object('deleted_user_id', target_user_id)
  );

  delete from auth.users where id = target_user_id;
end;
$$;

revoke all on function public.admin_delete_user(uuid) from public;
grant execute on function public.admin_delete_user(uuid) to authenticated;
