-- Reversao da 0035 (conciliacao OFX + mes.fechado). Rodar so com autorizacao.
-- As linhas conferidas ficam em conciliacoes: a tabela so e apagada se estiver vazia.
-- O dinheiro lancado pela conciliacao fica no razao (sao lancamentos normais).
begin;
drop function if exists public.conciliacao_sugestoes(uuid, jsonb);
drop function if exists public.conciliacao_resolver(uuid, text, date, numeric, text, text, text, uuid, text, text);
drop function if exists public.conciliacao_desfazer(uuid, text);
do $$
begin
  if exists (select 1 from public.conciliacoes) then
    raise notice 'conciliacoes tem registros: tabela mantida.';
  else
    execute 'drop table public.conciliacoes';
  end if;
end $$;
-- mes_fechar volta ao texto da 0034b (sem publicar mes.fechado): reaplicar
-- supabase/migrations/0034b_fechamento_contas_posteriores.sql
commit;
