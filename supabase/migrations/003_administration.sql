-- PESANTREN OS: Phase 4 Administration & Letters (M02)

create table if not exists public.letter_sequences (
  id uuid primary key default gen_random_uuid(),
  letter_type text not null check (letter_type in ('incoming', 'outgoing')),
  seq_year int not null,
  last_number int not null default 0,
  unique (letter_type, seq_year)
);

create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  letter_number text not null unique,
  letter_type text not null check (letter_type in ('incoming', 'outgoing')),
  classification text not null default 'umum',
  subject text not null,
  sender_or_recipient text not null,
  letter_date date not null default current_date,
  status text not null default 'draft'
    check (status in ('draft', 'pending_approval', 'approved', 'archived')),
  summary text,
  file_path text,
  created_by uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.letter_dispositions (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters(id) on delete cascade,
  from_user_id uuid references public.profiles(id) on delete set null,
  to_user_id uuid references public.profiles(id) on delete set null,
  instruction text not null,
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_letters_type_date on public.letters(letter_type, letter_date desc);
create index if not exists idx_letters_status on public.letters(status);
create index if not exists idx_dispositions_letter on public.letter_dispositions(letter_id);

drop trigger if exists trg_letters_updated_at on public.letters;
create trigger trg_letters_updated_at
before update on public.letters
for each row execute function public.set_updated_at();

drop trigger if exists trg_dispositions_updated_at on public.letter_dispositions;
create trigger trg_dispositions_updated_at
before update on public.letter_dispositions
for each row execute function public.set_updated_at();

-- Fungsi generator nomor surat otomatis (atomik)
create or replace function public.generate_letter_number(
  p_type text,
  p_classification text,
  p_date date default current_date
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year int := extract(year from p_date)::int;
  v_month int := extract(month from p_date)::int;
  v_seq int;
  v_prefix text;
  v_roman text;
  v_romans text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
begin
  insert into public.letter_sequences (letter_type, seq_year, last_number)
  values (p_type, v_year, 1)
  on conflict (letter_type, seq_year)
  do update set last_number = public.letter_sequences.last_number + 1
  returning last_number into v_seq;

  v_prefix := case when p_type = 'incoming' then 'SM' else 'SK' end;
  v_roman := v_romans[v_month];

  return lpad(v_seq::text, 3, '0') || '/' || v_prefix || '-' || upper(p_classification) || '/' || v_roman || '/' || v_year::text;
end;
$$;

alter table public.letter_sequences enable row level security;
alter table public.letters enable row level security;
alter table public.letter_dispositions enable row level security;

-- RLS letters: Staf internal boleh baca; Wali Santri tidak boleh
drop policy if exists "letters_select_staff" on public.letters;
create policy "letters_select_staff" on public.letters
for select to authenticated
using (not public.has_role('wali_santri'));

drop policy if exists "letters_insert_admin" on public.letters;
create policy "letters_insert_admin" on public.letters
for insert to authenticated
with check (
  created_by = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('kepala_bagian')
  )
);

drop policy if exists "letters_update_admin" on public.letters;
create policy "letters_update_admin" on public.letters
for update to authenticated
using (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or created_by = auth.uid()
)
with check (
  public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
  or created_by = auth.uid()
);

-- RLS letter_dispositions
drop policy if exists "dispositions_select_staff" on public.letter_dispositions;
create policy "dispositions_select_staff" on public.letter_dispositions
for select to authenticated
using (not public.has_role('wali_santri'));

drop policy if exists "dispositions_insert_admin" on public.letter_dispositions;
create policy "dispositions_insert_admin" on public.letter_dispositions
for insert to authenticated
with check (
  from_user_id = auth.uid()
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
  )
);

drop policy if exists "dispositions_update_staff" on public.letter_dispositions;
create policy "dispositions_update_staff" on public.letter_dispositions
for update to authenticated
using (
  to_user_id = auth.uid()
  or from_user_id = auth.uid()
  or public.has_role('pimpinan_pondok')
  or public.has_role('admin_sekretariat')
);

-- Private Storage Bucket untuk dokumen persuratan
insert into storage.buckets (id, name, public)
values ('pesantren-docs', 'pesantren-docs', false)
on conflict (id) do nothing;

drop policy if exists "pesantren_docs_select_staff" on storage.objects;
create policy "pesantren_docs_select_staff" on storage.objects
for select to authenticated
using (
  bucket_id = 'pesantren-docs'
  and not public.has_role('wali_santri')
);

drop policy if exists "pesantren_docs_insert_staff" on storage.objects;
create policy "pesantren_docs_insert_staff" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'pesantren-docs'
  and (
    public.has_role('pimpinan_pondok')
    or public.has_role('admin_sekretariat')
    or public.has_role('kepala_bagian')
  )
);
