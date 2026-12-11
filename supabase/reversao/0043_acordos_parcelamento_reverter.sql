-- Reverte 0043 (acordos de parcelamento). Restaura as 6 funções como estavam (texto copiado das
-- migrações de origem) e apaga o que a 0043 criou. ANTES: exportar acordos e as parcelas tipo acordo
-- para BD/backups; se houver parcela de acordo recebida, desfazer os recebimentos primeiro.

-- de 0031_cobranca_aluguel.sql
create or replace function privado.cobranca_para_escrita(p_id uuid) returns public.contrato_parcelas
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into p from public.contrato_parcelas where id = p_id and org_id = v_org and tipo = 'aluguel' for update;
  if not found then raise exception 'Cobranca nao encontrada.' using errcode = 'P0001'; end if;
  return p;
end $$;


-- de 0033_contas_comissao_venda.sql
create or replace function privado.parcela_venda_para_escrita(p_id uuid) returns public.contrato_parcelas
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into p from public.contrato_parcelas where id = p_id and org_id = v_org and tipo <> 'aluguel' for update;
  if not found then raise exception 'Parcela nao encontrada.' using errcode = 'P0001'; end if;
  return p;
end $$;


-- de 0032_repasse_proprietario.sql
create or replace function public.cobranca_receber(
  p_id uuid, p_data date default null, p_forma text default 'pix', p_valor numeric default null, p_conta uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p public.contrato_parcelas; c public.contratos; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid;
  v_dias int; v_multa numeric; v_juros numeric; v_total numeric; v_receb numeric; v_desc numeric; v_enc numeric; v_princ numeric;
  v_taxa numeric; v_lanc uuid; v_rep uuid; v_liq numeric;
begin
  p := privado.cobranca_para_escrita(p_id);
  if p.status not in ('aberto', 'atrasado') then raise exception 'Esta cobranca ja foi recebida ou isentada.' using errcode = 'P0001'; end if;
  if p_forma not in ('pix', 'boleto', 'transferencia', 'dinheiro') then raise exception 'Escolha a forma de recebimento.' using errcode = 'P0001'; end if;
  v_data := coalesce(p_data, v_hoje);
  if v_data > v_hoje then raise exception 'A data do recebimento nao pode ser no futuro.' using errcode = 'P0001'; end if;
  select * into c from public.contratos where id = p.contrato_id;
  v_conta := privado.conta_da_org(p.org_id, p_conta);
  perform privado.conferir_data_conta(v_conta, v_data);

  v_dias := greatest(0, v_data - p.data_vencimento);
  v_multa := case when v_dias > 0 then round(p.valor * c.multa_pct / 100, 2) else 0 end;
  v_juros := case when v_dias > 0 then round(p.valor * (c.juros_mes_pct / 100 / 30) * v_dias, 2) else 0 end;
  v_total := p.valor + v_multa + v_juros;
  v_receb := coalesce(round(p_valor, 2), v_total);
  if v_receb <= 0 or v_receb > v_total then
    raise exception 'O valor recebido deve ser maior que zero e no maximo %.', to_char(v_total, 'FM999G999G990D00') using errcode = 'P0001';
  end if;
  v_desc := v_total - v_receb;
  v_enc := greatest(0, v_multa + v_juros - v_desc);
  v_princ := v_receb - v_enc;
  if v_princ <= 0 then raise exception 'O valor recebido nao cobre o aluguel.' using errcode = 'P0001'; end if;
  -- Taxa de administracao sobre o aluguel efetivamente recebido (D1)
  v_taxa := round(v_princ * c.taxa_administracao_pct / 100, 2);

  -- Parte do proprietario: o previsto vira realizado (ou nasce realizado, se faltar)
  update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, valor = v_princ - v_taxa,
         conta_id = v_conta, updated_at = now()
   where id = p.lancamento_id and status = 'previsto'
  returning id into v_lanc;
  if v_lanc is null then
    v_lanc := privado.previsto_da_cobranca(p.id);
    update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, valor = v_princ - v_taxa,
           conta_id = v_conta, updated_at = now() where id = v_lanc;
  end if;
  -- Taxa de administracao: receita da imobiliaria
  if v_taxa > 0 then
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, origem_tabela, origem_id, origem_papel, criado_por
    ) values (
      c.corretor_id, p.org_id, v_conta, 'entrada', 'taxa_administracao',
      left('Taxa de administracao ' || to_char(p.competencia, 'MM/YYYY') || ' - ' || c.cliente_nome, 200), v_taxa, 'realizado',
      v_data, v_data, p.competencia, c.id, c.imovel_id, c.pessoa_id, p.id, 'contrato_parcelas_taxa', p.id, 'taxa', auth.uid()
    );
  end if;
  -- Multa e juros: do proprietario (D2), entram no repasse
  if v_enc > 0 then
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, origem_tabela, origem_id, origem_papel, criado_por
    ) values (
      c.corretor_id, p.org_id, v_conta, 'entrada', 'multa_juros',
      left('Multa e juros ' || to_char(p.competencia, 'MM/YYYY') || ' - ' || c.cliente_nome, 200), v_enc, 'realizado',
      v_data, v_data, p.competencia, c.id, c.imovel_id, c.pessoa_id, p.id, 'contrato_parcelas_encargos', p.id, 'encargos', auth.uid()
    );
  end if;

  update public.contrato_parcelas set
    status = 'pago', data_pagamento = v_data, valor_pago = v_receb, valor_multa = v_multa, valor_juros = v_juros,
    valor_desconto = v_desc, valor_principal = p.valor, forma_recebimento = p_forma, recebido_por = auth.uid(),
    lancamento_id = v_lanc, updated_at = now()
  where id = p.id;

  -- Repasse pendente ao proprietario (D3: recebimento + repasse_dias)
  insert into public.repasses (
    corretor_id, org_id, contrato_id, parcela_id, competencia, valor_aluguel, taxa_pct, taxa_administracao, encargos,
    despesas_proprietario, status, recebido_em, previsto_para
  ) values (
    c.corretor_id, p.org_id, c.id, p.id, p.competencia, v_princ + v_enc, c.taxa_administracao_pct, v_taxa, v_enc,
    0, 'pendente', v_data, v_data + c.repasse_dias
  ) returning id into v_rep;
  perform privado.repasse_ligar_despesas(v_rep);
  select valor_liquido into v_liq from public.repasses where id = v_rep;

  perform privado.publicar_evento('pagamento.recebido', 'pagamento.recebido:' || v_lanc, p.org_id, 'contrato_parcelas', p.id,
    jsonb_build_object('contrato_id', c.id, 'corretor_id', c.corretor_id, 'cliente', c.cliente_nome,
                       'valor', v_receb, 'data', v_data, 'competencia', p.competencia));
  return jsonb_build_object('dias', v_dias, 'multa', v_multa, 'juros', v_juros, 'total', v_total,
                            'recebido', v_receb, 'desconto', v_desc, 'taxa', v_taxa,
                            'repasse', v_liq, 'repasse_em', v_data + c.repasse_dias);
end $$;


-- de 0031_cobranca_aluguel.sql
create or replace function privado.job_cobrancas() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_hoje date := privado.hoje_sp(); r record; n int;
begin
  n := privado.gerar_cobrancas(v_hoje + 35);
  for r in
    update public.contrato_parcelas p set status = 'atrasado', updated_at = now()
      from public.contratos c
     where c.id = p.contrato_id and p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento < v_hoje
    returning p.id, p.org_id, p.contrato_id, p.valor, p.data_vencimento, c.corretor_id, c.cliente_nome
  loop
    perform privado.publicar_evento('cobranca.atrasada', 'cobranca.atrasada:' || r.id, r.org_id, 'contrato_parcelas', r.id,
      jsonb_build_object('contrato_id', r.contrato_id, 'corretor_id', r.corretor_id, 'cliente', r.cliente_nome,
                         'valor', r.valor, 'vencimento', r.data_vencimento));
  end loop;
  for r in
    select p.id, p.org_id, p.contrato_id, p.valor, p.data_vencimento, c.corretor_id, c.cliente_nome
      from public.contrato_parcelas p join public.contratos c on c.id = p.contrato_id
     where p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento = v_hoje + 3
  loop
    perform privado.publicar_evento('cobranca.vencendo', 'cobranca.vencendo:' || r.id, r.org_id, 'contrato_parcelas', r.id,
      jsonb_build_object('contrato_id', r.contrato_id, 'corretor_id', r.corretor_id, 'cliente', r.cliente_nome,
                         'valor', r.valor, 'vencimento', r.data_vencimento));
  end loop;
  return n;
end $$;


-- de 0034_fechamento_relatorios.sql
create or replace function public.financeiro_inadimplencia()
returns table (parcela_id uuid, contrato_id uuid, tipo text, cliente text, competencia date, vencimento date,
               dias integer, valor numeric, multa numeric, juros numeric, total numeric, corretor_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_hoje date := privado.hoje_sp();
begin
  v_org := privado.org_financeira(false);
  return query
  select p.id, c.id, p.tipo, c.cliente_nome, p.competencia, p.data_vencimento, (v_hoje - p.data_vencimento)::integer,
         p.valor,
         case when p.tipo = 'aluguel' then round(p.valor * c.multa_pct / 100, 2) else 0 end,
         case when p.tipo = 'aluguel' then round(p.valor * (c.juros_mes_pct / 100 / 30) * (v_hoje - p.data_vencimento), 2) else 0 end,
         p.valor
           + case when p.tipo = 'aluguel' then round(p.valor * c.multa_pct / 100, 2) else 0 end
           + case when p.tipo = 'aluguel' then round(p.valor * (c.juros_mes_pct / 100 / 30) * (v_hoje - p.data_vencimento), 2) else 0 end,
         c.corretor_id
    from public.contrato_parcelas p
    join public.contratos c on c.id = p.contrato_id
   where p.org_id = v_org and p.status in ('aberto', 'atrasado') and p.data_vencimento < v_hoje
   order by p.data_vencimento, c.cliente_nome;
end $$;


-- de 0035_conciliacao_ofx.sql
create or replace function public.conciliacao_sugestoes(p_conta uuid, p_itens jsonb)
returns table (fitid text, ja_conciliado text, sugestoes jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_conta uuid;
begin
  v_org := privado.org_financeira(false);
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) > 1000 then
    raise exception 'Arquivo grande demais ou vazio (ate 1000 linhas).' using errcode = 'P0001';
  end if;
  select c.id into v_conta from public.contas_financeiras c where c.id = p_conta and c.org_id = v_org;
  if v_conta is null then raise exception 'Escolha a conta do extrato.' using errcode = 'P0001'; end if;
  return query
  with it as (
    select (x ->> 'fitid')::text as fitid, (x ->> 'data')::date as data, round((x ->> 'valor')::numeric, 2) as valor
      from jsonb_array_elements(p_itens) x
  ),
  cand as (
    -- conta manual prevista
    select i.fitid, 'previsto'::text as origem, l.id, l.descricao, l.valor, coalesce(l.vencimento, l.data) as quando,
           abs(coalesce(l.vencimento, l.data) - i.data) as dist
      from it i join public.lancamentos l
        on l.org_id = v_org and l.status = 'previsto' and l.origem_tabela = 'manual'
       and l.tipo = case when i.valor > 0 then 'entrada' else 'saida' end
       and l.valor = abs(i.valor) and abs(coalesce(l.vencimento, l.data) - i.data) <= 3
    union all
    -- aluguel em aberto: valor puro perto do vencimento, ou com multa e juros do dia do credito
    select i.fitid, 'cobranca', p.id, 'Aluguel ' || coalesce(c.cliente_nome, ''), abs(i.valor), p.data_vencimento,
           abs(p.data_vencimento - i.data)
      from it i join public.contrato_parcelas p
        on p.org_id = v_org and p.tipo = 'aluguel' and p.status in ('aberto', 'atrasado') and i.valor > 0
      join public.contratos c on c.id = p.contrato_id
     where (p.valor = i.valor and abs(p.data_vencimento - i.data) <= 3)
        or (i.data > p.data_vencimento and i.data <= p.data_vencimento + 120
            and p.valor + round(p.valor * c.multa_pct / 100, 2)
                + round(p.valor * (c.juros_mes_pct / 100 / 30) * (i.data - p.data_vencimento), 2) = i.valor)
    union all
    -- parcela de venda em aberto
    select i.fitid, 'parcela_venda', p.id, 'Parcela de venda ' || coalesce(c.cliente_nome, ''), p.valor, p.data_vencimento,
           abs(p.data_vencimento - i.data)
      from it i join public.contrato_parcelas p
        on p.org_id = v_org and p.tipo <> 'aluguel' and p.status in ('aberto', 'atrasado') and i.valor > 0
       and p.valor = i.valor and abs(p.data_vencimento - i.data) <= 3
      join public.contratos c on c.id = p.contrato_id
    union all
    -- repasse pendente ao proprietario (sai depois do recebimento)
    select i.fitid, 'repasse', r.id, 'Repasse ' || coalesce(c.proprietario_nome, ''), r.valor_liquido,
           coalesce(r.previsto_para, r.recebido_em), abs(coalesce(r.previsto_para, r.recebido_em, i.data) - i.data)
      from it i join public.repasses r
        on r.org_id = v_org and r.status = 'pendente' and i.valor < 0 and r.valor_liquido = -i.valor
       and case when r.recebido_em is not null
                then i.data between r.recebido_em and coalesce(r.previsto_para, r.recebido_em) + 3
                else abs(coalesce(r.previsto_para, i.data) - i.data) <= 3 end
      join public.contratos c on c.id = r.contrato_id
    union all
    -- ja esta no caixa desta conta e ainda nao foi conferido
    select i.fitid, 'realizado', l.id, l.descricao, l.valor, l.realizado_em, abs(l.realizado_em - i.data)
      from it i join public.lancamentos l
        on l.org_id = v_org and l.conta_id = v_conta and l.status = 'realizado'
       and l.estorno_de is null and l.estornado_em is null
       and l.tipo = case when i.valor > 0 then 'entrada' else 'saida' end
       and l.valor = abs(i.valor) and abs(l.realizado_em - i.data) <= 3
       and not exists (select 1 from public.conciliacoes k where k.lancamento_id = l.id)
  )
  select i.fitid,
         k.situacao,
         coalesce((select jsonb_agg(jsonb_build_object('origem', c.origem, 'id', c.id, 'descricao', c.descricao,
                                                       'valor', c.valor, 'data', c.quando, 'dias', c.dist)
                                    order by c.dist, (c.origem = 'realizado') desc, c.quando)
                     from cand c where c.fitid = i.fitid), '[]'::jsonb)
    from it i
    left join public.conciliacoes k on k.conta_id = v_conta and k.fitid = i.fitid;
end $$;


drop function if exists public.acordo_criar(uuid, integer, text, integer);
drop function if exists public.acordo_desfazer(uuid);
drop policy if exists acordo_inserir_so_funcoes on public.contrato_parcelas;
drop policy if exists acordo_alterar_so_funcoes on public.contrato_parcelas;
drop policy if exists acordo_apagar_so_funcoes on public.contrato_parcelas;
delete from public.contrato_parcelas where tipo = 'acordo' and status <> 'pago';
update public.contrato_parcelas set isencao_motivo = 'erro' where isencao_motivo = 'acordo_desfeito';
alter table public.contrato_parcelas drop constraint contrato_parcelas_tipo_check;
alter table public.contrato_parcelas add constraint contrato_parcelas_tipo_check check (tipo in ('aluguel', 'venda_parcela', 'entrada', 'balao'));
alter table public.contrato_parcelas drop constraint contrato_parcelas_isencao_motivo_check;
alter table public.contrato_parcelas add constraint contrato_parcelas_isencao_motivo_check check (isencao_motivo in ('acordo', 'carencia', 'erro', 'pago_fora', 'contrato_encerrado'));
alter table public.contrato_parcelas drop column if exists acordo_id, drop column if exists acordo_origem_id, drop column if exists parte_aluguel;
drop table if exists public.acordos;
