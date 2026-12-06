create table if not exists public.card_transfers(
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  card_id uuid not null references public.cards(id) on delete cascade,
  month date not null,
  amount numeric(12,2) not null check (amount>0),
  paid_on date not null default current_date,
  paid_by uuid,
  created_at timestamptz default now());
create index if not exists card_transfers_idx on public.card_transfers(household_id,month);
alter table public.card_transfers enable row level security;
create policy card_transfers_all on public.card_transfers for all using (is_member(household_id)) with check (is_member(household_id));
