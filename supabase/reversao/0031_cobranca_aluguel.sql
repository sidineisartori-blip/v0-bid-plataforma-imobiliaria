-- Reversao da 0031 (cobranca de aluguel). Recusa se ja houver cobranca de aluguel
-- gerada (e registro financeiro: exportar e decidir com o usuario antes).
do $$
begin
  if exists (select 1 from public.contrato_parcelas where tipo = 'aluguel' and lancamento_id is not null) then
    raise exception 'Ha cobrancas de aluguel geradas: reversao recusada (exportar e decidir antes).';
  end if;
end $$;

select cron.unschedule('bid-cobrancas');

drop trigger if exists trg_contratos_cobrancas on public.contratos;
drop function if exists privado.tg_contrato_cobrancas();
-- lancamento_estornar volta ao texto da 0030
create or replace function public.lancamento_estornar(p_id uuid, p_motivo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; v_id uuid; v_motivo text;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.estorno_de is not null then raise exception 'Um estorno nao pode ser estornado.' using errcode = 'P0001'; end if;
  if l.status <> 'realizado' then raise exception 'So um lancamento realizado pode ser estornado.' using errcode = 'P0001'; end if;
  if l.estornado_em is not null then raise exception 'Este lancamento ja foi estornado.' using errcode = 'P0001'; end if;
  v_motivo := case p_motivo
    when 'valor_errado' then 'valor errado'
    when 'duplicado' then 'lancado em dobro'
    when 'nao_aconteceu' then 'nao aconteceu'
    when 'outro' then 'outro motivo'
    else null end;
  if v_motivo is null then raise exception 'Escolha o motivo do estorno.' using errcode = 'P0001'; end if;
  update public.lancamentos set estornado_em = now(), updated_at = now() where id = p_id;
  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
    contrato_id, imovel_id, pessoa_id, negociacao_id, comissao_id, parcela_id, repasse_id, estorno_de, criado_por, origem_tabela
  ) values (
    auth.uid(), l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (' || v_motivo || '): ' || l.descricao, 200), l.valor,
    'realizado', current_date, current_date, date_trunc('month', current_date)::date,
    l.contrato_id, l.imovel_id, l.pessoa_id, l.negociacao_id, l.comissao_id, l.parcela_id, l.repasse_id, l.id, auth.uid(), 'estorno'
  ) returning id into v_id;
  return v_id;
end $$;

drop function if exists public.cobranca_desfazer(uuid);
drop function if exists public.cobranca_isentar(uuid, text);
drop function if exists public.cobranca_receber(uuid, date, text, numeric, uuid);
drop function if exists privado.cobranca_para_escrita(uuid);
drop function if exists privado.job_cobrancas();
drop function if exists privado.gerar_cobrancas(date, uuid);
drop function if exists privado.previsto_da_cobranca(uuid);
drop function if exists privado.vencimento_no_mes(date, integer);
drop function if exists privado.hoje_sp();

drop policy if exists aluguel_inserir_so_funcoes on public.contrato_parcelas;
drop policy if exists aluguel_alterar_so_funcoes on public.contrato_parcelas;
drop policy if exists aluguel_apagar_so_funcoes on public.contrato_parcelas;

drop index if exists public.contrato_parcelas_aluguel_unico;
drop index if exists public.contrato_parcelas_venc;

alter table public.contrato_parcelas
  drop column if exists forma_recebimento, drop column if exists isencao_motivo, drop column if exists recebido_por,
  drop column if exists lancamento_id, drop column if exists updated_at;

alter table public.contratos
  drop column if exists taxa_administracao_pct, drop column if exists multa_pct, drop column if exists juros_mes_pct,
  drop column if exists repasse_dias, drop column if exists primeiro_vencimento;
