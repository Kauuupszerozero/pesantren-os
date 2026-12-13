-- PESANTREN OS: Phase 6 Finance & Budget (M04)

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null,
  opening_balance numeric(14,2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.transaction_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('income', 'expense')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, type)
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  department_id uuid references public.departments(id) on delete set null,
  category_id uuid references public.transaction_categories(id) on delete restrict,
  period_month text not null,
  allocated_amount numeric(14,2) not null check (allocated_amount >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts(id) on delete restrict,
  category_id uuid not null references public.transaction_categories(id) on delete restrict,
  department_id uuid references public.departments(id) on delete set null,
  tx_type text not null check (tx_type in ('income', 'expense')),
  amount numeric(14,2) not null check (amount > 0),
  tx_date date not null default current_date,
  description text not null,
  receipt_path text,
  status text not null default 'posted' check (status in ('posted', 'voided')),
  void_reason text,
  voided_by uuid references public.profiles(id) on delete set null,
  voided_at timestamptz,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_date on public.transactions(tx_date desc, created_at desc);
create index if not exists idx_transactions_status on public.transactions(status);
create index if not exists idx_budgets_period on public.budgets(period_month);

drop trigger if exists trg_budgets_updated_at on public.budgets;
create trigger trg_budgets_updated_at
before update on public.budgets
for each row execute function public.set_updated_at();

-- Helper otorisasi keuangan
create or replace function public.can_access_finance()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    public.has_role('pimpinan_pondok')
    or public.has_role('bendahara')
    or public.has_role('admin_sekretariat')
  );
$$;

alter table public.accounts enable row level security;
alter table public.transaction_categories enable row level security;
alter table public.budgets enable row level security;
alter table public.transactions enable row level security;

-- Policies: accounts & categories
drop policy if exists "accounts_select_finance" on public.accounts;
create policy "accounts_select_finance" on public.accounts
for select to authenticated using (public.can_access_finance());

drop policy if exists "categories_select_finance" on public.transaction_categories;
create policy "categories_select_finance" on public.transaction_categories
for select to authenticated using (public.can_access_finance());

-- Policies: budgets
drop policy if exists "budgets_select_finance" on public.budgets;
create policy "budgets_select_finance" on public.budgets
for select to authenticated using (public.can_access_finance());

drop policy if exists "budgets_insert_finance" on public.budgets;
create policy "budgets_insert_finance" on public.budgets
for insert to authenticated
with check (
  created_by = auth.uid()
  and (public.has_role('pimpinan_pondok') or public.has_role('bendahara'))
);

-- Policies: transactions (TIDAK ADA policy DELETE agar transaksi tidak bisa dihapus)
drop policy if exists "transactions_select_finance" on public.transactions;
create policy "transactions_select_finance" on public.transactions
for select to authenticated using (public.can_access_finance());

drop policy if exists "transactions_insert_finance" on public.transactions;
create policy "transactions_insert_finance" on public.transactions
for insert to authenticated
with check (
  created_by = auth.uid()
  and (public.has_role('pimpinan_pondok') or public.has_role('bendahara'))
);

drop policy if exists "transactions_void_finance" on public.transactions;
create policy "transactions_void_finance" on public.transactions
for update to authenticated
using (public.has_role('pimpinan_pondok') or public.has_role('bendahara'))
with check (
  status = 'voided'
  and voided_by = auth.uid()
  and void_reason is not null
);

-- Seed Akun Kas & Kategori Dasar
insert into public.accounts (code, name, opening_balance) values
  ('KAS-UTAMA', 'Kas Utama Pesantren', 0),
  ('BANK-PONDOK', 'Rekening Bank Pondok', 0)
on conflict (code) do nothing;

insert into public.transaction_categories (name, type) values
  ('Syahriah / SPP Santri', 'income'),
  ('Infaq & Donasi', 'income'),
  ('Operasional Dapur', 'expense'),
  ('Listrik, Air & Internet', 'expense'),
  ('ATK & Administrasi', 'expense'),
  ('Pemeliharaan Fasilitas', 'expense')
on conflict (name, type) do nothing;
