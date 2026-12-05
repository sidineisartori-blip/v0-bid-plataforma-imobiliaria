-- Reversao da 0034 (fechamento do mes e relatorios). Rodar so com autorizacao.
-- Tira as travas e as funcoes; a tabela fechamentos so e apagada se estiver vazia
-- (se houver meses fechados, exporte antes e apague a mao com autorizacao).
begin;
drop trigger if exists trg_lancamentos_mes_fechado on public.lancamentos;
drop trigger if exists trg_contas_mes_fechado on public.contas_financeiras;
drop function if exists privado.tg_lancamento_mes_fechado();
drop function if exists privado.tg_conta_mes_fechado();
drop function if exists public.mes_fechar(date);
drop function if exists public.mes_reabrir(date, text);
drop function if exists public.financeiro_resumo(date);
drop function if exists public.financeiro_fluxo(date, integer);
drop function if exists public.financeiro_inadimplencia();
drop function if exists privado.mes_fechado(uuid, date);
do $$
begin
  if exists (select 1 from public.fechamentos) then
    raise notice 'fechamentos tem registros: tabela mantida.';
  else
    execute 'drop table public.fechamentos';
  end if;
end $$;
commit;
-- 0034b so troca public.mes_fechar (filtro de conta que comeca depois do fim do mes):
-- a reversao acima ja apaga a funcao. Para desfazer so a 0034b, reaplicar mes_fechar da 0034
-- (sem "where s.saldo_inicial_em <= v_fim").
