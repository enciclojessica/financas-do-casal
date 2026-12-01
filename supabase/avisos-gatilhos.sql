-- Como o banco aciona a função "avisos" (cópia de referência, tirada em 2026-12-01).
-- A tabela private.config guarda: vapid_public, vapid_private, hook, fn_url.
-- Os VALORES não estão aqui de propósito: são segredos e ficam só no banco.

create or replace function private.call_avisos(body jsonb) returns void
language plpgsql security definer set search_path to '' as $function$
declare u text; h text;
begin
  select value into u from private.config where key='fn_url';
  select value into h from private.config where key='hook';
  perform net.http_post(url:=u, body:=body, headers:=jsonb_build_object('Content-Type','application/json','x-hook',h));
end $function$;

-- aviso de lançamento novo (só a 1ª parcela; não avisa contas automáticas de cartão nem entradas fixas)
create or replace function private.tx_aviso() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin
  if (new.inst_n is null or new.inst_n = 1) and not (new.bill_id is not null and new.card_id is not null) and new.income_id is null then
    perform private.call_avisos(jsonb_build_object('type','tx','id',new.id));
  end if;
  return new;
end $function$;
create trigger tx_aviso after insert on public.transactions for each row execute function private.tx_aviso();

-- aviso de comentário
create or replace function private.txc_aviso() returns trigger
language plpgsql security definer set search_path to '' as $function$
begin perform private.call_avisos(jsonb_build_object('type','comment','id',new.id)); return new; end $function$;
create trigger txc_aviso after insert on public.tx_comments for each row execute function private.txc_aviso();

-- agendamentos (pg_cron, horário UTC; Brasília = UTC-3)
-- avisos-diarios  37 11 * * *  -> 08h37: contas e faturas vencendo hoje e amanhã; retrospectiva no dia 1
-- lembrete-noite   3  0 * * *  -> 21h03: lembrete se ninguém lançou nada no dia
-- avisos-hora      5  * * * *  -> todo hora: "nosso momento" e resumo de domingo às 20h
-- select cron.schedule('avisos-diarios', '37 11 * * *', $$select private.call_avisos('{"type":"daily"}'::jsonb)$$);
-- select cron.schedule('lembrete-noite', '3 0 * * *',  $$select private.call_avisos('{"type":"lembrete"}'::jsonb)$$);
-- select cron.schedule('avisos-hora',    '5 * * * *',  $$select private.call_avisos('{"type":"hourly"}'::jsonb)$$);
