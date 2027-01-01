-- transferências para a dona do cartão separadas entre fatura do cartão e contas da casa
alter table public.card_transfers add column if not exists parte text not null default 'cartao' check (parte in ('cartao','casa'));
