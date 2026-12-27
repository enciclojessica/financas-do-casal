-- saldo real dos vales informado à mão: vale o último; o app soma/subtrai o que vier depois
create table if not exists public.wallet_balances(
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null,
  wallet text not null check (wallet in ('va','vr')),
  amount numeric(12,2) not null check (amount>=0),
  set_on date not null default current_date,
  created_at timestamptz not null default now());
create index if not exists wallet_balances_idx on public.wallet_balances(household_id,created_at);
alter table public.wallet_balances enable row level security;
create policy wallet_balances_all on public.wallet_balances for all using (is_member(household_id)) with check (is_member(household_id));
