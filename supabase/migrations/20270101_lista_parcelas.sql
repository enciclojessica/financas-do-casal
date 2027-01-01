-- parcelas planejadas para cada item da lista (vazio: o app sugere)
alter table public.shopping_items add column if not exists installments int check (installments between 1 and 36);
