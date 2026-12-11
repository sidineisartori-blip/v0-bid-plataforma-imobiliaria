-- 0043: acordos de parcelamento de dívida (benchmark Superlógica, P3 item 9). Autorizado em 11/12/2026.
--
-- Escolhas prontas (sem valor livre): quais encargos cobrar (tudo / perdoar juros / perdoar
-- multa e juros), em quantas vezes (1 a 6) e quando vence a primeira (3, 7 ou 15 dias).
-- * As cobranças atrasadas do contrato ficam "isento" com motivo 'acordo' (o previsto do
--   razão é cancelado, como em cobranca_isentar) e apontam para o acordo.
-- * Nascem as parcelas do acordo: contrato_parcelas tipo 'acordo', mensais, cada uma com o
--   seu lançamento previsto. parte_aluguel guarda quanto da parcela é aluguel.
-- * Receber a parcela do acordo usa a mesma cobranca_receber: a taxa de administração incide
--   só sobre a parte de aluguel; o resto (multa e juros do acordo) é encargo e vai ao
--   proprietário (D2), e o repasse nasce igual ao do aluguel. Atraso numa parcela do acordo
--   gera multa e juros do contrato, como no aluguel.
-- * acordo_desfazer: só sem parcela recebida; as parcelas ficam isentas ('acordo_desfeito')
--   e as cobranças originais voltam a ficar em aberto.
-- * Funções que só olhavam tipo 'aluguel' passam a incluir 'acordo' (create or replace; o
--   caminho do aluguel não muda). Parcelas de venda continuam de fora.
-- Só aditiva. Reversão: supabase/reversao/0043_acordos_parcelamento_reverter.sql

-- 1. Acordos -------------------------------------------------------------------------------------
create table public.acordos (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizacoes(id) on delete cascade,
  contrato_id      uuid not null references public.contratos(id) on delete cascade,
  parcelas         integer not null check (parcelas between 1 and 6),
  encargos_opcao   text not null check (encargos_opcao in ('tudo', 'perdoar_juros', 'perdoar_multa_juros')),
  primeira_em_dias integer not null check (primeira_em_dias in (3, 7, 15)),
  valor_aluguel    numeric(12,2) not null check (valor_aluguel > 0),
  valor_multa      numeric(12,2) not null default 0,
  valor_juros      numeric(12,2) not null default 0,
  valor_perdoado   numeric(12,2) not null default 0,
  valor_total      numeric(12,2) not null check (valor_total > 0),
  status           text not null default 'ativo' check (status in ('ativo', 'desfeito')),
  criado_por       uuid references public.corretores(id) on delete set null,
  criado_em        timestamptz not null default now(),
  desfeito_por     uuid references public.corretores(id) on delete set null,
  desfeito_em      timestamptz
);
create index acordos_contrato on public.acordos (contrato_id, status);

alter table public.acordos enable row level security;
-- Quem vê o contrato vê os acordos dele; escrever, só pelas funções
create policy acordos_ler on public.acordos for select to authenticated
  using (exists (select 1 from public.contratos c where c.id = contrato_id));
revoke all on public.acordos from anon;
revoke insert, update, delete on public.acordos from authenticated;

-- 2. Parcelas: vínculo com o acordo ----------------------------------------------------------------
alter table public.contrato_parcelas
  add column acordo_id        uuid references public.acordos(id) on delete set null,
  add column acordo_origem_id uuid references public.acordos(id) on delete set null,
  add column parte_aluguel    numeric(12,2);
create index contrato_parcelas_acordo on public.contrato_parcelas (acordo_id) where acordo_id is not null;
create index contrato_parcelas_acordo_origem on public.contrato_parcelas (acordo_origem_id) where acordo_origem_id is not null;
create index contrato_parcelas_venc_acordo on public.contrato_parcelas (status, data_vencimento) where tipo = 'acordo';

alter table public.contrato_parcelas drop constraint contrato_parcelas_tipo_check;
alter table public.contrato_parcelas add constraint contrato_parcelas_tipo_check
  check (tipo in ('aluguel', 'venda_parcela', 'entrada', 'balao', 'acordo'));
alter table public.contrato_parcelas drop constraint contrato_parcelas_isencao_motivo_check;
alter table public.contrato_parcelas add constraint contrato_parcelas_isencao_motivo_check
  check (isencao_motivo in ('acordo', 'carencia', 'erro', 'pago_fora', 'contrato_encerrado', 'acordo_desfeito'));

-- D8: parcela de acordo só muda pelas funções (mesmo desenho das de aluguel)
create policy acordo_inserir_so_funcoes on public.contrato_parcelas as restrictive for insert to authenticated
  with check (tipo <> 'acordo');
create policy acordo_alterar_so_funcoes on public.contrato_parcelas as restrictive for update to authenticated
  using (tipo <> 'acordo') with check (tipo <> 'acordo');
create policy acordo_apagar_so_funcoes on public.contrato_parcelas as restrictive for delete to authenticated
  using (tipo <> 'acordo');

-- 3. Funções existentes que passam a reconhecer o acordo ------------------------------------------
create or replace function privado.cobranca_para_escrita(p_id uuid) returns public.contrato_parcelas
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into p from public.contrato_parcelas where id = p_id and org_id = v_org and tipo in ('aluguel', 'acordo') for update;
  if not found then raise exception 'Cobranca nao encontrada.' using errcode = 'P0001'; end if;
  return p;
end $$;

create or replace function privado.parcela_venda_para_escrita(p_id uuid) returns public.contrato_parcelas
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into p from public.contrato_parcelas where id = p_id and org_id = v_org and tipo not in ('aluguel', 'acordo') for update;
  if not found then raise exception 'Parcela nao encontrada.' using errcode = 'P0001'; end if;
  return p;
end $$;

-- Igual à 0032; só o bloco "Acordo" é novo (no aluguel, v_princ e v_enc não mudam).
create or replace function public.cobranca_receber(
  p_id uuid, p_data date default null, p_forma text default 'pix', p_valor numeric default null, p_conta uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p public.contrato_parcelas; c public.contratos; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid;
  v_dias int; v_multa numeric; v_juros numeric; v_total numeric; v_receb numeric; v_desc numeric; v_enc numeric; v_princ numeric;
  v_taxa numeric; v_lanc uuid; v_rep uuid; v_liq numeric; v_alug numeric;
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
  -- Acordo (0043): só a parte de aluguel paga taxa; multa e juros acordados viram encargo (D2)
  if p.tipo = 'acordo' then
    v_alug := least(v_princ, round(v_princ * coalesce(p.parte_aluguel, p.valor) / p.valor, 2));
    if v_alug <= 0 then v_alug := v_princ; end if;
    v_enc := v_enc + (v_princ - v_alug);
    v_princ := v_alug;
  end if;
  v_taxa := round(v_princ * c.taxa_administracao_pct / 100, 2);
  update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, valor = v_princ - v_taxa,
         conta_id = v_conta, updated_at = now()
   where id = p.lancamento_id and status = 'previsto'
  returning id into v_lanc;
  if v_lanc is null then
    v_lanc := privado.previsto_da_cobranca(p.id);
    update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, valor = v_princ - v_taxa,
           conta_id = v_conta, updated_at = now() where id = v_lanc;
  end if;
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

create or replace function privado.job_cobrancas() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_hoje date := privado.hoje_sp(); r record; n int;
begin
  n := privado.gerar_cobrancas(v_hoje + 35);
  for r in
    update public.contrato_parcelas p set status = 'atrasado', updated_at = now()
      from public.contratos c
     where c.id = p.contrato_id and p.tipo in ('aluguel', 'acordo') and p.status = 'aberto' and p.data_vencimento < v_hoje
    returning p.id, p.org_id, p.contrato_id, p.valor, p.data_vencimento, c.corretor_id, c.cliente_nome
  loop
    perform privado.publicar_evento('cobranca.atrasada', 'cobranca.atrasada:' || r.id, r.org_id, 'contrato_parcelas', r.id,
      jsonb_build_object('contrato_id', r.contrato_id, 'corretor_id', r.corretor_id, 'cliente', r.cliente_nome,
                         'valor', r.valor, 'vencimento', r.data_vencimento));
  end loop;
  for r in
    select p.id, p.org_id, p.contrato_id, p.valor, p.data_vencimento, c.corretor_id, c.cliente_nome
      from public.contrato_parcelas p join public.contratos c on c.id = p.contrato_id
     where p.tipo in ('aluguel', 'acordo') and p.status = 'aberto' and p.data_vencimento = v_hoje + 3
  loop
    perform privado.publicar_evento('cobranca.vencendo', 'cobranca.vencendo:' || r.id, r.org_id, 'contrato_parcelas', r.id,
      jsonb_build_object('contrato_id', r.contrato_id, 'corretor_id', r.corretor_id, 'cliente', r.cliente_nome,
                         'valor', r.valor, 'vencimento', r.data_vencimento));
  end loop;
  return n;
end $$;

create or replace function public.financeiro_inadimplencia()
returns table(parcela_id uuid, contrato_id uuid, tipo text, cliente text, competencia date, vencimento date, dias integer,
              valor numeric, multa numeric, juros numeric, total numeric, corretor_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_hoje date := privado.hoje_sp();
begin
  v_org := privado.org_financeira(false);
  return query
  select p.id, c.id, p.tipo, c.cliente_nome, p.competencia, p.data_vencimento, (v_hoje - p.data_vencimento)::integer,
         p.valor,
         case when p.tipo in ('aluguel', 'acordo') then round(p.valor * c.multa_pct / 100, 2) else 0 end,
         case when p.tipo in ('aluguel', 'acordo') then round(p.valor * (c.juros_mes_pct / 100 / 30) * (v_hoje - p.data_vencimento), 2) else 0 end,
         p.valor
           + case when p.tipo in ('aluguel', 'acordo') then round(p.valor * c.multa_pct / 100, 2) else 0 end
           + case when p.tipo in ('aluguel', 'acordo') then round(p.valor * (c.juros_mes_pct / 100 / 30) * (v_hoje - p.data_vencimento), 2) else 0 end,
         c.corretor_id
    from public.contrato_parcelas p
    join public.contratos c on c.id = p.contrato_id
   where p.org_id = v_org and p.status in ('aberto', 'atrasado') and p.data_vencimento < v_hoje
   order by p.data_vencimento, c.cliente_nome;
end $$;

create or replace function public.conciliacao_sugestoes(p_conta uuid, p_itens jsonb)
returns table(fitid text, ja_conciliado text, sugestoes jsonb)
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
    select i.fitid, 'previsto'::text as origem, l.id, l.descricao, l.valor, coalesce(l.vencimento, l.data) as quando,
           abs(coalesce(l.vencimento, l.data) - i.data) as dist
      from it i join public.lancamentos l
        on l.org_id = v_org and l.status = 'previsto' and l.origem_tabela = 'manual'
       and l.tipo = case when i.valor > 0 then 'entrada' else 'saida' end
       and l.valor = abs(i.valor) and abs(coalesce(l.vencimento, l.data) - i.data) <= 3
    union all
    select i.fitid, 'cobranca', p.id, case when p.tipo = 'acordo' then 'Acordo ' else 'Aluguel ' end || coalesce(c.cliente_nome, ''),
           abs(i.valor), p.data_vencimento, abs(p.data_vencimento - i.data)
      from it i join public.contrato_parcelas p
        on p.org_id = v_org and p.tipo in ('aluguel', 'acordo') and p.status in ('aberto', 'atrasado') and i.valor > 0
      join public.contratos c on c.id = p.contrato_id
     where (p.valor = i.valor and abs(p.data_vencimento - i.data) <= 3)
        or (i.data > p.data_vencimento and i.data <= p.data_vencimento + 120
            and p.valor + round(p.valor * c.multa_pct / 100, 2)
                + round(p.valor * (c.juros_mes_pct / 100 / 30) * (i.data - p.data_vencimento), 2) = i.valor)
    union all
    select i.fitid, 'parcela_venda', p.id, 'Parcela de venda ' || coalesce(c.cliente_nome, ''), p.valor, p.data_vencimento,
           abs(p.data_vencimento - i.data)
      from it i join public.contrato_parcelas p
        on p.org_id = v_org and p.tipo not in ('aluguel', 'acordo') and p.status in ('aberto', 'atrasado') and i.valor > 0
       and p.valor = i.valor and abs(p.data_vencimento - i.data) <= 3
      join public.contratos c on c.id = p.contrato_id
    union all
    select i.fitid, 'repasse', r.id, 'Repasse ' || coalesce(c.proprietario_nome, ''), r.valor_liquido,
           coalesce(r.previsto_para, r.recebido_em), abs(coalesce(r.previsto_para, r.recebido_em, i.data) - i.data)
      from it i join public.repasses r
        on r.org_id = v_org and r.status = 'pendente' and i.valor < 0 and r.valor_liquido = -i.valor
       and case when r.recebido_em is not null
                then i.data between r.recebido_em and coalesce(r.previsto_para, r.recebido_em) + 3
                else abs(coalesce(r.previsto_para, i.data) - i.data) <= 3 end
      join public.contratos c on c.id = r.contrato_id
    union all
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

-- 4. Funções novas ----------------------------------------------------------------------------------
-- Cria o acordo com as cobranças ATRASADAS de aluguel do contrato (dono e financeiro).
create function public.acordo_criar(p_contrato uuid, p_parcelas integer, p_encargos text, p_primeira_em integer)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; c public.contratos; v_hoje date := privado.hoje_sp(); r public.contrato_parcelas;
  v_alug numeric := 0; v_multa numeric := 0; v_juros numeric := 0; v_enc numeric; v_total numeric; v_perd numeric;
  v_acordo uuid; v_base numeric; v_valor numeric; v_parte numeric; v_soma numeric := 0; v_soma_parte numeric := 0;
  v_venc date; v_id uuid; v_lanc uuid; v_qtd int := 0; i int;
begin
  v_org := privado.org_financeira(true);
  if p_parcelas is null or p_parcelas < 1 or p_parcelas > 6 then raise exception 'Escolha de 1 a 6 parcelas.' using errcode = 'P0001'; end if;
  if p_encargos not in ('tudo', 'perdoar_juros', 'perdoar_multa_juros') then raise exception 'Escolha o que fazer com multa e juros.' using errcode = 'P0001'; end if;
  if p_primeira_em not in (3, 7, 15) then raise exception 'Escolha quando vence a primeira parcela.' using errcode = 'P0001'; end if;
  select * into c from public.contratos where id = p_contrato and org_id = v_org and tipo = 'locacao' for update;
  if not found then raise exception 'Contrato nao encontrado.' using errcode = 'P0001'; end if;

  for r in
    select * from public.contrato_parcelas
     where contrato_id = c.id and tipo = 'aluguel' and status = 'atrasado'
     order by data_vencimento for update
  loop
    v_qtd := v_qtd + 1;
    v_alug := v_alug + r.valor;
    v_multa := v_multa + round(r.valor * c.multa_pct / 100, 2);
    v_juros := v_juros + round(r.valor * (c.juros_mes_pct / 100 / 30) * greatest(0, v_hoje - r.data_vencimento), 2);
  end loop;
  if v_qtd = 0 then raise exception 'Este contrato nao tem cobranca atrasada.' using errcode = 'P0001'; end if;

  v_enc := case p_encargos when 'tudo' then v_multa + v_juros when 'perdoar_juros' then v_multa else 0 end;
  v_perd := v_multa + v_juros - v_enc;
  v_total := v_alug + v_enc;

  insert into public.acordos (org_id, contrato_id, parcelas, encargos_opcao, primeira_em_dias, valor_aluguel,
                              valor_multa, valor_juros, valor_perdoado, valor_total, criado_por)
  values (v_org, c.id, p_parcelas, p_encargos, p_primeira_em, v_alug, v_multa, v_juros, v_perd, v_total, auth.uid())
  returning id into v_acordo;

  -- Originais: isentas por acordo (o previsto do razão é cancelado, como em cobranca_isentar)
  update public.lancamentos l set status = 'cancelado', updated_at = now()
    from public.contrato_parcelas p
   where p.contrato_id = c.id and p.tipo = 'aluguel' and p.status = 'atrasado'
     and l.id = p.lancamento_id and l.status = 'previsto';
  update public.contrato_parcelas set status = 'isento', isencao_motivo = 'acordo', acordo_origem_id = v_acordo, updated_at = now()
   where contrato_id = c.id and tipo = 'aluguel' and status = 'atrasado';

  -- Parcelas do acordo: iguais, a última leva os centavos; vencimentos mensais
  v_base := trunc(v_total / p_parcelas, 2);
  for i in 1..p_parcelas loop
    v_valor := case when i = p_parcelas then v_total - v_soma else v_base end;
    v_parte := case when i = p_parcelas then v_alug - v_soma_parte else round(v_valor * v_alug / v_total, 2) end;
    v_soma := v_soma + v_valor;
    v_soma_parte := v_soma_parte + v_parte;
    v_venc := (v_hoje + p_primeira_em + make_interval(months => i - 1))::date;
    insert into public.contrato_parcelas (contrato_id, corretor_id, org_id, tipo, competencia, data_vencimento, valor,
                                          status, numero_parcela, total_parcelas, acordo_id, parte_aluguel, observacao)
    values (c.id, c.corretor_id, v_org, 'acordo', date_trunc('month', v_venc)::date, v_venc, v_valor,
            'aberto', i, p_parcelas, v_acordo, v_parte, 'Acordo de parcelamento')
    returning id into v_id;
    v_lanc := privado.previsto_da_cobranca(v_id);
    update public.lancamentos set descricao = left('Acordo ' || i || '/' || p_parcelas || ' - ' || c.cliente_nome, 200), updated_at = now()
     where id = v_lanc;
  end loop;

  return jsonb_build_object('acordo_id', v_acordo, 'cobrancas', v_qtd, 'aluguel', v_alug, 'encargos', v_enc,
                            'perdoado', v_perd, 'total', v_total, 'parcelas', p_parcelas, 'valor_parcela', v_base);
end $$;

-- Desfaz o acordo (só se nenhuma parcela dele foi recebida): as originais voltam a ficar em aberto.
create function public.acordo_desfazer(p_acordo uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; a public.acordos; v_hoje date := privado.hoje_sp(); r record;
begin
  v_org := privado.org_financeira(true);
  select * into a from public.acordos where id = p_acordo and org_id = v_org for update;
  if not found then raise exception 'Acordo nao encontrado.' using errcode = 'P0001'; end if;
  if a.status <> 'ativo' then raise exception 'Este acordo ja foi desfeito.' using errcode = 'P0001'; end if;
  if exists (select 1 from public.contrato_parcelas where acordo_id = a.id and status = 'pago') then
    raise exception 'Ja ha parcela do acordo recebida. Desfaca o recebimento antes.' using errcode = 'P0001';
  end if;
  -- Parcelas do acordo: isentas, previsto cancelado
  update public.lancamentos l set status = 'cancelado', updated_at = now()
    from public.contrato_parcelas p
   where p.acordo_id = a.id and l.id = p.lancamento_id and l.status = 'previsto';
  update public.contrato_parcelas set status = 'isento', isencao_motivo = 'acordo_desfeito', updated_at = now()
   where acordo_id = a.id and status in ('aberto', 'atrasado');
  -- Originais: voltam a ficar em aberto, com o previsto de novo
  for r in select id from public.contrato_parcelas where acordo_origem_id = a.id and status = 'isento' and isencao_motivo = 'acordo' for update
  loop
    -- O índice antigo lancamentos_origem_uniq não ignora cancelados: a origem do previsto cancelado
    -- ganha o sufixo ':cancelado:<id>' (mesmo desenho do ':estornado:' da cobranca_desfazer)
    update public.lancamentos set origem_tabela = origem_tabela || ':cancelado:' || id, updated_at = now()
     where origem_tabela = 'contrato_parcelas' and origem_id = r.id and status = 'cancelado';
    update public.contrato_parcelas set
      status = case when data_vencimento < v_hoje then 'atrasado' else 'aberto' end,
      isencao_motivo = null, acordo_origem_id = null, lancamento_id = null, updated_at = now()
     where id = r.id;
    perform privado.previsto_da_cobranca(r.id);
  end loop;
  update public.acordos set status = 'desfeito', desfeito_por = auth.uid(), desfeito_em = now() where id = a.id;
end $$;

revoke execute on function public.acordo_criar(uuid, integer, text, integer), public.acordo_desfazer(uuid) from public, anon;
grant execute on function public.acordo_criar(uuid, integer, text, integer), public.acordo_desfazer(uuid) to authenticated;
