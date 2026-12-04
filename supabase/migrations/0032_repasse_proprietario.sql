-- 0032 — Fase 4, Etapa 3: repasse ao proprietario (FASE-4-PLANO 1.3; D1, D2, D3, D8)
--
-- * Ao receber o aluguel (cobranca_receber), o dinheiro e separado no razao:
--   parte do proprietario (aluguel - taxa), taxa de administracao como receita da
--   imobiliaria (categoria taxa_administracao) e multa/juros (do proprietario, D2).
-- * Nasce o REPASSE pendente: aluguel - taxa + encargos - despesas do proprietario,
--   previsto para a data do recebimento + repasse_dias do contrato (D3), com o
--   lancamento previsto de saida (repasse_proprietario).
-- * Despesas do proprietario (IPTU, condominio, manutencao, seguro, outra): a
--   imobiliaria paga (saida realizada) e desconta no repasse pendente do contrato;
--   se nao houver repasse pendente (ou nao couber), fica para o proximo.
-- * repasse_realizar / repasse_desfazer; despesa_proprietario_lancar / _cancelar.
-- * cobranca_desfazer recusa se o repasse daquele aluguel ja saiu e cancela o pendente.
-- * D8: repasses e despesas so mudam pelas funcoes. lancamento_realizar e
--   lancamento_cancelar (0030) passam a valer so para lancamento manual.
-- * contratos.proprietario_token: link do portal do proprietario (extrato de repasses).
-- So aditiva. Reversao: supabase/reversao/0032_repasse_proprietario.sql

-- 1. Repasses: vinculo com a cobranca e o razao ----------------------------------------------
alter table public.repasses
  add column parcela_id     uuid references public.contrato_parcelas(id) on delete set null,
  add column taxa_pct       numeric(5,2),
  add column encargos       numeric(12,2) not null default 0,
  add column recebido_em    date,
  add column previsto_para  date,
  add column lancamento_id  uuid references public.lancamentos(id) on delete set null,
  add column realizado_por  uuid references public.corretores(id) on delete set null;

-- valor_liquido e coluna gerada (valor_aluguel - taxa_administracao - despesas_proprietario);
-- por isso valor_aluguel guarda o que entrou para o proprietario (aluguel + multa/juros).
comment on column public.repasses.valor_aluguel is 'Aluguel recebido + multa/juros (D2), base do repasse. A parte de multa/juros esta em encargos.';

create unique index repasses_parcela_unica on public.repasses (parcela_id) where status <> 'cancelado' and parcela_id is not null;
create index repasses_contrato_status on public.repasses (contrato_id, status);

-- D8: repasse so pelas funcoes (tabela vazia hoje: nada antigo quebra)
create policy repasses_inserir_so_funcoes on public.repasses as restrictive for insert to authenticated with check (false);
create policy repasses_alterar_so_funcoes on public.repasses as restrictive for update to authenticated using (false) with check (false);
create policy repasses_apagar_so_funcoes on public.repasses as restrictive for delete to authenticated using (false);

-- 2. Despesas do proprietario --------------------------------------------------------------
create table public.despesas_proprietario (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizacoes(id),
  contrato_id   uuid not null references public.contratos(id) on delete cascade,
  corretor_id   uuid references public.corretores(id) on delete set null,
  categoria     text not null check (categoria in ('iptu', 'condominio', 'manutencao', 'seguro', 'outra')),
  descricao     text check (char_length(descricao) <= 200),
  valor         numeric(12,2) not null check (valor > 0),
  data          date not null,
  status        text not null default 'ativa' check (status in ('ativa', 'cancelada')),
  repasse_id    uuid references public.repasses(id) on delete set null,
  lancamento_id uuid references public.lancamentos(id) on delete set null,
  chamado_id    uuid references public.chamados(id) on delete set null,
  criado_por    uuid references public.corretores(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index despesas_proprietario_contrato on public.despesas_proprietario (contrato_id, status);
create index despesas_proprietario_org on public.despesas_proprietario (org_id, data);
alter table public.despesas_proprietario enable row level security;
create policy despesas_ler on public.despesas_proprietario for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor,financeiro}') or corretor_id = auth.uid());
revoke all on public.despesas_proprietario from anon;
revoke insert, update, delete on public.despesas_proprietario from authenticated;
grant select on public.despesas_proprietario to authenticated;

-- 3. Portal do proprietario ------------------------------------------------------------------
alter table public.contratos add column proprietario_token uuid default gen_random_uuid();
create unique index contratos_proprietario_token on public.contratos (proprietario_token);

-- 4. Auxiliares do repasse --------------------------------------------------------------------
-- Lancamento previsto de saida do repasse (so se houver valor a repassar).
create function privado.previsto_do_repasse(p_repasse uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.repasses; c public.contratos; v_id uuid;
begin
  select * into r from public.repasses where id = p_repasse;
  if r.valor_liquido is null or r.valor_liquido <= 0 then
    update public.repasses set lancamento_id = null, updated_at = now() where id = r.id;
    return null;
  end if;
  select * into c from public.contratos where id = r.contrato_id;
  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, vencimento, competencia,
    contrato_id, imovel_id, pessoa_id, parcela_id, repasse_id, origem_tabela, origem_id, origem_papel
  ) values (
    c.corretor_id, r.org_id, privado.conta_principal(r.org_id), 'saida', 'repasse_proprietario',
    left('Repasse ' || to_char(r.competencia, 'MM/YYYY') || ' - ' || coalesce(nullif(c.proprietario_nome, ''), 'proprietario')
         || ' (' || c.cliente_nome || ')', 200),
    r.valor_liquido, 'previsto', r.previsto_para, r.previsto_para, r.competencia,
    c.id, c.imovel_id, c.pessoa_id, r.parcela_id, r.id, 'repasses', r.id, 'repasse'
  ) returning id into v_id;
  update public.repasses set lancamento_id = v_id, updated_at = now() where id = r.id;
  return v_id;
end $$;
revoke execute on function privado.previsto_do_repasse(uuid) from public, anon, authenticated;

-- Cancela um previsto com origem e libera a origem (indice antigo lancamentos_origem_uniq: RSK-85).
create function privado.lancamento_cancelar_origem(p_lanc uuid) returns void
language sql security definer set search_path = '' as $$
  update public.lancamentos
     set status = 'cancelado', origem_tabela = origem_tabela || ':cancelado:' || id, updated_at = now()
   where id = p_lanc and status = 'previsto' and origem_tabela not like '%:%'
$$;
revoke execute on function privado.lancamento_cancelar_origem(uuid) from public, anon, authenticated;

-- Recalcula o liquido de um repasse PENDENTE pelas despesas ligadas e acerta o previsto.
create function privado.repasse_recalcular(p_repasse uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.repasses; v_desp numeric; v_liq numeric;
begin
  select * into r from public.repasses where id = p_repasse for update;
  if r.status <> 'pendente' then return; end if;
  select coalesce(sum(valor), 0) into v_desp from public.despesas_proprietario where repasse_id = r.id and status = 'ativa';
  v_liq := r.valor_aluguel - r.taxa_administracao - v_desp;
  update public.repasses set despesas_proprietario = v_desp, updated_at = now() where id = r.id;
  -- O previsto existente muda de valor (o indice antigo de origem nao deixa criar outro: RSK-85)
  if r.lancamento_id is not null and v_liq > 0 then
    update public.lancamentos set valor = v_liq, updated_at = now() where id = r.lancamento_id and status = 'previsto';
  elsif r.lancamento_id is not null then
    perform privado.lancamento_cancelar_origem(r.lancamento_id);
    update public.repasses set lancamento_id = null where id = r.id;
  else
    perform privado.previsto_do_repasse(r.id);
  end if;
end $$;
revoke execute on function privado.repasse_recalcular(uuid) from public, anon, authenticated;

-- Liga ao repasse pendente as despesas em espera do contrato, em ordem de data, enquanto couberem.
create function privado.repasse_ligar_despesas(p_repasse uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.repasses; d record; v_liq numeric;
begin
  select * into r from public.repasses where id = p_repasse;
  if r.status <> 'pendente' then return; end if;
  v_liq := r.valor_aluguel - r.taxa_administracao
           - coalesce((select sum(valor) from public.despesas_proprietario where repasse_id = r.id and status = 'ativa'), 0);
  for d in
    select id, valor from public.despesas_proprietario
     where contrato_id = r.contrato_id and status = 'ativa' and repasse_id is null
     order by data, created_at
  loop
    exit when v_liq - d.valor <= 0;
    update public.despesas_proprietario set repasse_id = r.id, updated_at = now() where id = d.id;
    v_liq := v_liq - d.valor;
  end loop;
  perform privado.repasse_recalcular(r.id);
end $$;
revoke execute on function privado.repasse_ligar_despesas(uuid) from public, anon, authenticated;

-- 5. Recebimento passa a separar taxa e criar o repasse --------------------------------------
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

-- Desfazer recebimento: recusa se o repasse ja saiu; cancela o pendente e solta as despesas.
create or replace function public.cobranca_desfazer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; l public.lancamentos; r public.repasses; v_hoje date := privado.hoje_sp();
begin
  p := privado.cobranca_para_escrita(p_id);
  if p.status <> 'pago' then raise exception 'So um recebimento registrado pode ser desfeito.' using errcode = 'P0001'; end if;
  select * into r from public.repasses where parcela_id = p.id and status <> 'cancelado' for update;
  if found and r.status = 'realizado' then
    raise exception 'O repasse deste aluguel ja foi feito. Desfaca o repasse antes.' using errcode = 'P0001';
  end if;
  if found then
    perform privado.lancamento_cancelar_origem(r.lancamento_id);
    update public.despesas_proprietario set repasse_id = null, updated_at = now() where repasse_id = r.id;
    update public.repasses set status = 'cancelado', despesas_proprietario = 0, updated_at = now() where id = r.id;
  end if;
  for l in
    select * from public.lancamentos
     where parcela_id = p.id and origem_tabela in ('contrato_parcelas', 'contrato_parcelas_encargos', 'contrato_parcelas_taxa')
       and status = 'realizado' and estorno_de is null and estornado_em is null
     for update
  loop
    update public.lancamentos set estornado_em = now(), origem_tabela = origem_tabela || ':estornado:' || l.id, updated_at = now() where id = l.id;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, estorno_de, criado_por, origem_tabela
    ) values (
      l.corretor_id, l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (recebimento desfeito): ' || l.descricao, 200),
      l.valor, 'realizado', v_hoje, v_hoje, date_trunc('month', v_hoje)::date,
      l.contrato_id, l.imovel_id, l.pessoa_id, l.parcela_id, l.id, auth.uid(), 'estorno'
    );
  end loop;
  update public.contrato_parcelas set
    status = case when data_vencimento < v_hoje then 'atrasado' else 'aberto' end,
    data_pagamento = null, valor_pago = null, valor_multa = 0, valor_juros = 0, valor_desconto = 0,
    forma_recebimento = null, recebido_por = null, lancamento_id = null, updated_at = now()
  where id = p.id;
  perform privado.previsto_da_cobranca(p.id);
end $$;

-- 6. Funcoes da tela: repasse ------------------------------------------------------------------
create function privado.repasse_para_escrita(p_id uuid) returns public.repasses
language plpgsql security definer set search_path = '' as $$
declare r public.repasses; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into r from public.repasses where id = p_id and org_id = v_org for update;
  if not found then raise exception 'Repasse nao encontrado.' using errcode = 'P0001'; end if;
  return r;
end $$;
revoke execute on function privado.repasse_para_escrita(uuid) from public, anon, authenticated;

create function public.repasse_realizar(p_id uuid, p_data date default null, p_conta uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.repasses; c public.contratos; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid;
begin
  r := privado.repasse_para_escrita(p_id);
  if r.status <> 'pendente' then raise exception 'Este repasse ja foi feito ou cancelado.' using errcode = 'P0001'; end if;
  v_data := coalesce(p_data, v_hoje);
  if v_data > v_hoje then raise exception 'A data do repasse nao pode ser no futuro.' using errcode = 'P0001'; end if;
  if r.recebido_em is not null and v_data < r.recebido_em then
    raise exception 'O repasse nao pode ser antes do recebimento do aluguel (%).', to_char(r.recebido_em, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  select * into c from public.contratos where id = r.contrato_id;
  if r.lancamento_id is not null then
    select conta_id into v_conta from public.lancamentos where id = r.lancamento_id;
    v_conta := privado.conta_da_org(r.org_id, coalesce(p_conta, v_conta));
    perform privado.conferir_data_conta(v_conta, v_data);
    update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, conta_id = v_conta, updated_at = now()
     where id = r.lancamento_id and status = 'previsto';
  end if;
  update public.repasses set status = 'realizado', data_repasse = v_data, realizado_por = auth.uid(), updated_at = now() where id = r.id;
  perform privado.publicar_evento('repasse.realizado', 'repasse.realizado:' || r.id || ':' || to_char(now(), 'YYYYMMDDHH24MISSMS'),
    r.org_id, 'repasses', r.id,
    jsonb_build_object('contrato_id', c.id, 'corretor_id', c.corretor_id, 'cliente', c.cliente_nome,
                       'proprietario', c.proprietario_nome, 'valor', r.valor_liquido, 'data', v_data, 'competencia', r.competencia));
end $$;

create function public.repasse_desfazer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.repasses; l public.lancamentos; v_hoje date := privado.hoje_sp();
begin
  r := privado.repasse_para_escrita(p_id);
  if r.status <> 'realizado' then raise exception 'So um repasse feito pode ser desfeito.' using errcode = 'P0001'; end if;
  select * into l from public.lancamentos where id = r.lancamento_id for update;
  if found and l.status = 'realizado' and l.estornado_em is null then
    update public.lancamentos set estornado_em = now(), origem_tabela = origem_tabela || ':estornado:' || l.id, updated_at = now() where id = l.id;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, repasse_id, estorno_de, criado_por, origem_tabela
    ) values (
      l.corretor_id, l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (repasse desfeito): ' || l.descricao, 200),
      l.valor, 'realizado', v_hoje, v_hoje, date_trunc('month', v_hoje)::date,
      l.contrato_id, l.imovel_id, l.pessoa_id, l.parcela_id, l.repasse_id, l.id, auth.uid(), 'estorno'
    );
  end if;
  update public.repasses set status = 'pendente', data_repasse = null, realizado_por = null, lancamento_id = null, updated_at = now()
   where id = r.id;
  perform privado.previsto_do_repasse(r.id);
end $$;

-- 7. Funcoes da tela: despesa do proprietario ------------------------------------------------------
create function public.despesa_proprietario_lancar(
  p_contrato uuid, p_categoria text, p_valor numeric, p_data date default null, p_descricao text default null, p_conta uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; c public.contratos; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid; v_id uuid; v_lanc uuid;
  v_rotulo text; r record;
begin
  v_org := privado.org_financeira(true);
  select * into c from public.contratos where id = p_contrato and org_id = v_org and tipo = 'locacao';
  if not found then raise exception 'Contrato de locacao nao encontrado.' using errcode = 'P0001'; end if;
  v_rotulo := case p_categoria when 'iptu' then 'IPTU' when 'condominio' then 'Condominio' when 'manutencao' then 'Manutencao'
                               when 'seguro' then 'Seguro' when 'outra' then 'Despesa' else null end;
  if v_rotulo is null then raise exception 'Escolha o tipo da despesa.' using errcode = 'P0001'; end if;
  if p_valor is null or p_valor <= 0 or p_valor > 10000000 then raise exception 'Informe um valor maior que zero.' using errcode = 'P0001'; end if;
  v_data := coalesce(p_data, v_hoje);
  if v_data > v_hoje then raise exception 'A data da despesa nao pode ser no futuro.' using errcode = 'P0001'; end if;
  v_conta := privado.conta_da_org(v_org, p_conta);
  perform privado.conferir_data_conta(v_conta, v_data);

  insert into public.despesas_proprietario (org_id, contrato_id, corretor_id, categoria, descricao, valor, data, criado_por)
  values (v_org, c.id, c.corretor_id, p_categoria, nullif(left(trim(coalesce(p_descricao, '')), 200), ''), round(p_valor, 2), v_data, auth.uid())
  returning id into v_id;
  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
    contrato_id, imovel_id, pessoa_id, origem_tabela, origem_id, origem_papel, criado_por
  ) values (
    c.corretor_id, v_org, v_conta, 'saida', 'despesa_proprietario',
    left(v_rotulo || coalesce(' - ' || nullif(trim(coalesce(p_descricao, '')), ''), '') || ' (proprietario de ' || c.cliente_nome || ')', 200),
    round(p_valor, 2), 'realizado', v_data, v_data, date_trunc('month', v_data)::date,
    c.id, c.imovel_id, c.pessoa_id, 'despesas_proprietario', v_id, 'despesa', auth.uid()
  ) returning id into v_lanc;
  update public.despesas_proprietario set lancamento_id = v_lanc where id = v_id;

  -- Desconta no repasse pendente mais antigo do contrato (se couber); senao, fica para o proximo
  for r in select id from public.repasses where contrato_id = c.id and status = 'pendente' order by previsto_para, created_at loop
    perform privado.repasse_ligar_despesas(r.id);
    exit when exists (select 1 from public.despesas_proprietario where id = v_id and repasse_id is not null);
  end loop;
  return v_id;
end $$;

create function public.despesa_proprietario_cancelar(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; d public.despesas_proprietario; l public.lancamentos; v_st text; v_hoje date := privado.hoje_sp();
begin
  v_org := privado.org_financeira(true);
  select * into d from public.despesas_proprietario where id = p_id and org_id = v_org for update;
  if not found then raise exception 'Despesa nao encontrada.' using errcode = 'P0001'; end if;
  if d.status <> 'ativa' then raise exception 'Esta despesa ja foi cancelada.' using errcode = 'P0001'; end if;
  if d.repasse_id is not null then
    select status into v_st from public.repasses where id = d.repasse_id;
    if v_st = 'realizado' then
      raise exception 'Esta despesa ja foi descontada num repasse feito. Desfaca o repasse antes.' using errcode = 'P0001';
    end if;
  end if;
  select * into l from public.lancamentos where id = d.lancamento_id for update;
  if found and l.status = 'realizado' and l.estornado_em is null then
    update public.lancamentos set estornado_em = now(), origem_tabela = origem_tabela || ':estornado:' || l.id, updated_at = now() where id = l.id;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, estorno_de, criado_por, origem_tabela
    ) values (
      l.corretor_id, l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (despesa cancelada): ' || l.descricao, 200),
      l.valor, 'realizado', v_hoje, v_hoje, date_trunc('month', v_hoje)::date,
      l.contrato_id, l.imovel_id, l.pessoa_id, l.id, auth.uid(), 'estorno'
    );
  end if;
  update public.despesas_proprietario set status = 'cancelada', repasse_id = null, updated_at = now() where id = d.id;
  if d.repasse_id is not null then perform privado.repasse_recalcular(d.repasse_id); end if;
end $$;

-- 8. Generico (Extrato) so mexe em lancamento manual ------------------------------------------------
create or replace function public.lancamento_realizar(p_id uuid, p_data date default null, p_valor numeric default null, p_conta uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; v_data date; v_conta uuid;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.origem_tabela is distinct from 'manual' then
    raise exception 'Este lancamento e de uma cobranca, repasse ou despesa. Use a tela de origem.' using errcode = 'P0001';
  end if;
  if l.status <> 'previsto' then raise exception 'So um lancamento previsto pode ser marcado como pago ou recebido.' using errcode = 'P0001'; end if;
  if p_valor is not null and (p_valor <= 0 or p_valor > 100000000) then
    raise exception 'Informe um valor maior que zero.' using errcode = 'P0001';
  end if;
  v_data := coalesce(p_data, current_date);
  v_conta := privado.conta_da_org(l.org_id, coalesce(p_conta, l.conta_id));
  perform privado.conferir_data_conta(v_conta, v_data);
  update public.lancamentos set
    status = 'realizado', realizado_em = v_data, data = v_data,
    valor = coalesce(round(p_valor, 2), valor),
    conta_id = v_conta,
    updated_at = now()
  where id = p_id;
end $$;

create or replace function public.lancamento_cancelar(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.origem_tabela is distinct from 'manual' then
    raise exception 'Este lancamento e de uma cobranca, repasse ou despesa. Use a tela de origem.' using errcode = 'P0001';
  end if;
  if l.status <> 'previsto' then
    raise exception 'So um lancamento previsto pode ser cancelado. Um lancamento realizado se corrige com estorno.' using errcode = 'P0001';
  end if;
  update public.lancamentos set status = 'cancelado', updated_at = now() where id = p_id;
end $$;

revoke execute on function public.repasse_realizar(uuid, date, uuid) from public, anon;
revoke execute on function public.repasse_desfazer(uuid) from public, anon;
revoke execute on function public.despesa_proprietario_lancar(uuid, text, numeric, date, text, uuid) from public, anon;
revoke execute on function public.despesa_proprietario_cancelar(uuid) from public, anon;
grant execute on function public.repasse_realizar(uuid, date, uuid) to authenticated;
grant execute on function public.repasse_desfazer(uuid) to authenticated;
grant execute on function public.despesa_proprietario_lancar(uuid, text, numeric, date, text, uuid) to authenticated;
grant execute on function public.despesa_proprietario_cancelar(uuid) to authenticated;
