create table if not exists public.investments(
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null check (kind in ('tesouro','cdb')),
  name text not null,
  institution text,
  amount numeric(12,2) not null check (amount>0),
  invested_on date not null default current_date,
  maturity date,
  rate text,
  owner uuid,
  created_at timestamptz default now());
create index if not exists investments_idx on public.investments(household_id);
alter table public.investments enable row level security;
create policy investments_all on public.investments for all using (is_member(household_id)) with check (is_member(household_id));
