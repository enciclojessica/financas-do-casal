-- meses anteriores a esta data têm entradas incompletas: o painel não calcula sobrou/faltou
alter table public.households add column if not exists completo_desde date;
