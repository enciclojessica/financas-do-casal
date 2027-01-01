-- gasto fora do cartão (luz, água) que vai junto na transferência para a dona do cartão
alter table public.transactions add column if not exists via_card_id uuid references public.cards(id) on delete set null;
