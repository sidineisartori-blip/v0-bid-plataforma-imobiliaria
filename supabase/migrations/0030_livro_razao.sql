-- 0030 — Fase 4, Etapa 1: livro-razao (FASE-4-PLANO 1.1; D5, D7 e D8)
--
-- * `contas_financeiras`: onde o dinheiro esta (banco ou caixa). Toda organizacao
--   tem uma "Conta principal" (criada aqui para as existentes e, para as novas, na
--   primeira leitura/gravacao do caixa). D7: o dono/financeiro pode adicionar outras.
-- * `lancamentos` (ja existia, nunca usada: 0 linhas) vira o livro-razao unico.
--   Colunas novas: conta, status (previsto/realizado/cancelado), vencimento,
--   realizado_em, competencia, contraparte (pessoa), vinculos (negociacao, comissao,
--   parcela, repasse), estorno, grupo de recorrencia, quem criou.
--   Categoria em lista fixa, amarrada ao tipo (entrada/saida).
--   Nada e apagado: realizado se corrige com ESTORNO (linha nova, mesmo valor,
--   sinal invertido nos saldos); previsto que nao aconteceu e cancelado.
--   Chave unica por origem (origem_tabela, origem_id, origem_papel) para que as
--   proximas etapas (cobranca, repasse, comissao) nao lancem duas vezes.
-- * Gravacao SO pelas funcoes (D8): politicas `restrictive` novas bloqueiam
--   insert/update/delete direto do navegador; a leitura fica restrita a dono,
--   gestor e financeiro (a politica antiga own_lancamentos deixava o "corretor do
--   lancamento" ler; agora so com papel de gestao). Politicas antigas mantidas.
-- * Funcoes: lancamento_criar, lancamento_realizar, lancamento_cancelar,
--   lancamento_estornar, conta_salvar (escrita: dono e financeiro) e
--   financeiro_contas (saldos; leitura: dono, gestor e financeiro).
-- So aditiva. Reversao: supabase/reversao/0030_livro_razao.sql

-- 1. Contas financeiras -------------------------------------------------------------
create table public.contas_financeiras (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizacoes(id) on delete cascade,
  nome             text not null check (length(btrim(nome)) between 1 and 60),
  tipo             text not null default 'banco' check (tipo in ('banco', 'caixa')),
  principal        boolean not null default false,
  saldo_inicial    numeric(14,2) not null default 0,
  saldo_inicial_em date not null default current_date,
  ativa            boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (not principal or ativa)
);
create unique index contas_financeiras_uma_principal on public.contas_financeiras (org_id) where principal;
create index contas_financeiras_org on public.contas_financeiras (org_id);
alter table public.contas_financeiras enable row level security;
grant select on public.contas_financeiras to authenticated;
create policy contas_financeiras_ler on public.contas_financeiras for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor,financeiro}'));

insert into public.contas_financeiras (org_id, nome, tipo, principal)
select o.id, 'Conta principal', 'banco', true from public.organizacoes o
on conflict do nothing;

-- 2. Lancamentos: colunas novas -----------------------------------------------------
alter table public.lancamentos
  add column conta_id      uuid references public.contas_financeiras(id) on delete restrict,
  add column status        text not null default 'realizado' check (status in ('previsto', 'realizado', 'cancelado')),
  add column vencimento    date,
  add column realizado_em  date,
  add column competencia   date,
  add column pessoa_id     uuid references public.pessoas(id) on delete set null,
  add column negociacao_id uuid references public.negociacoes(id) on delete set null,
  add column comissao_id   uuid references public.comissoes(id) on delete set null,
  add column parcela_id    uuid references public.contrato_parcelas(id) on delete set null,
  add column repasse_id    uuid references public.repasses(id) on delete set null,
  add column origem_papel  text,
  add column estorno_de    uuid references public.lancamentos(id) on delete restrict,
  add column estornado_em  timestamptz,
  add column grupo_id      uuid,
  add column criado_por    uuid references public.corretores(id) on delete set null,
  add column updated_at    timestamptz not null default now();

alter table public.lancamentos
  add constraint lancamentos_categoria_por_tipo check (
    (tipo = 'entrada' and categoria in ('aluguel_recebido', 'taxa_administracao', 'honorarios_venda',
       'honorarios_locacao', 'multa_juros', 'outra_receita'))
    or (tipo = 'saida' and categoria in ('repasse_proprietario', 'comissao_corretor', 'aluguel_escritorio',
       'marketing_portais', 'salarios_prolabore', 'impostos_taxas', 'mensalidade_bid', 'tarifas_bancarias',
       'despesa_proprietario', 'outra_despesa'))),
  add constraint lancamentos_realizado_tem_data check (status <> 'realizado' or realizado_em is not null),
  add constraint lancamentos_previsto_tem_vencimento check (status <> 'previsto' or vencimento is not null),
  add constraint lancamentos_valor_positivo check (valor > 0),
  add constraint lancamentos_estorno_realizado check (estorno_de is null or status = 'realizado');

create unique index lancamentos_origem_unica on public.lancamentos (origem_tabela, origem_id, origem_papel)
  where origem_id is not null and estorno_de is null and estornado_em is null and status <> 'cancelado';
create index lancamentos_org_data on public.lancamentos (org_id, data);
create index lancamentos_conta on public.lancamentos (conta_id);
create index lancamentos_estorno_de on public.lancamentos (estorno_de) where estorno_de is not null;
create index lancamentos_grupo on public.lancamentos (grupo_id) where grupo_id is not null;

-- 3. Apertos (D8): so as funcoes gravam; so gestao le ------------------------------------
create policy razao_ler_so_gestao on public.lancamentos as restrictive for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor,financeiro}'));
create policy razao_inserir_so_funcoes on public.lancamentos as restrictive for insert to authenticated
  with check (false);
create policy razao_alterar_so_funcoes on public.lancamentos as restrictive for update to authenticated
  using (false);
create policy razao_apagar_so_funcoes on public.lancamentos as restrictive for delete to authenticated
  using (false);

-- 4. Auxiliares (fora da API) -------------------------------------------------------------
-- Organizacao ativa de quem chama, conferindo o papel (escrita: dono/financeiro).
create function privado.org_financeira(p_escrita boolean) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid;
begin
  select m.org_id into v_org from public.membros m where m.usuario_id = auth.uid() and m.status = 'ativo';
  if v_org is null then raise exception 'Sem imobiliaria ativa.' using errcode = '42501'; end if;
  if p_escrita and not privado.tenho_papel(v_org, '{dono,financeiro}') then
    raise exception 'Somente o dono ou o financeiro lanca no caixa.' using errcode = '42501';
  end if;
  if not p_escrita and not privado.tenho_papel(v_org, '{dono,gestor,financeiro}') then
    raise exception 'Somente dono, gestor ou financeiro ve o caixa.' using errcode = '42501';
  end if;
  return v_org;
end $$;
revoke execute on function privado.org_financeira(boolean) from public, anon, authenticated;

-- Conta principal da organizacao (cria se faltar).
create function privado.conta_principal(p_org uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.contas_financeiras where org_id = p_org and principal;
  if v_id is null then
    insert into public.contas_financeiras (org_id, nome, tipo, principal) values (p_org, 'Conta principal', 'banco', true)
    on conflict do nothing returning id into v_id;
    if v_id is null then select id into v_id from public.contas_financeiras where org_id = p_org and principal; end if;
  end if;
  return v_id;
end $$;
revoke execute on function privado.conta_principal(uuid) from public, anon, authenticated;

-- Lancamento da organizacao de quem chama, para escrita.
create function privado.lancamento_para_escrita(p_id uuid) returns public.lancamentos
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into l from public.lancamentos where id = p_id and org_id = v_org for update;
  if not found then raise exception 'Lancamento nao encontrado.' using errcode = 'P0001'; end if;
  return l;
end $$;
revoke execute on function privado.lancamento_para_escrita(uuid) from public, anon, authenticated;

-- Conta da organizacao (a informada, ativa) ou a principal.
create function privado.conta_da_org(p_org uuid, p_conta uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if p_conta is null then return privado.conta_principal(p_org); end if;
  if not exists (select 1 from public.contas_financeiras where id = p_conta and org_id = p_org and ativa) then
    raise exception 'Conta nao encontrada.' using errcode = 'P0001';
  end if;
  return p_conta;
end $$;
revoke execute on function privado.conta_da_org(uuid, uuid) from public, anon, authenticated;

-- 5. Funcoes da tela -----------------------------------------------------------------------
-- Cria um lancamento (ou 12, com recorrencia mensal). p_realizado: ja aconteceu
-- (entra no saldo na data) ou previsto (vence na data). Devolve o id do primeiro.
create function public.lancamento_criar(
  p_tipo text, p_categoria text, p_descricao text, p_valor numeric, p_data date,
  p_realizado boolean default true, p_conta uuid default null, p_recorrencia text default 'unica',
  p_contrato uuid default null, p_pessoa uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_conta uuid; v_desc text; v_grupo uuid; v_n int; v_id uuid; v_primeiro uuid; v_venc date; i int;
begin
  v_org := privado.org_financeira(true);
  if p_tipo not in ('entrada', 'saida') then raise exception 'Escolha entrada ou saida.' using errcode = 'P0001'; end if;
  if p_valor is null or p_valor <= 0 or p_valor > 100000000 then
    raise exception 'Informe um valor maior que zero.' using errcode = 'P0001';
  end if;
  if p_data is null then raise exception 'Informe a data.' using errcode = 'P0001'; end if;
  if p_recorrencia not in ('unica', 'mensal') then raise exception 'Recorrencia invalida.' using errcode = 'P0001'; end if;
  v_conta := privado.conta_da_org(v_org, p_conta);
  if p_contrato is not null and not exists (select 1 from public.contratos where id = p_contrato and org_id = v_org) then
    raise exception 'Contrato nao encontrado.' using errcode = 'P0001';
  end if;
  if p_pessoa is not null and not exists (select 1 from public.pessoas where id = p_pessoa and org_id = v_org) then
    raise exception 'Pessoa nao encontrada.' using errcode = 'P0001';
  end if;
  v_desc := left(coalesce(nullif(btrim(p_descricao), ''), 'Lancamento'), 200);
  v_n := case when p_recorrencia = 'mensal' then 12 else 1 end;
  v_grupo := case when v_n > 1 then gen_random_uuid() end;

  for i in 0 .. v_n - 1 loop
    v_venc := (p_data + make_interval(months => i))::date;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, vencimento, realizado_em,
      competencia, contrato_id, pessoa_id, grupo_id, criado_por, origem_tabela
    ) values (
      auth.uid(), v_org, v_conta, p_tipo, p_categoria, v_desc, round(p_valor, 2),
      case when p_realizado and i = 0 then 'realizado' else 'previsto' end,
      v_venc, v_venc, case when p_realizado and i = 0 then v_venc end,
      date_trunc('month', v_venc)::date, p_contrato, p_pessoa, v_grupo, auth.uid(), 'manual'
    ) returning id into v_id;
    if i = 0 then v_primeiro := v_id; end if;
  end loop;
  return v_primeiro;
end $$;

-- Previsto -> realizado (pago/recebido). Valor e conta podem mudar na hora.
create function public.lancamento_realizar(p_id uuid, p_data date default null, p_valor numeric default null, p_conta uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; v_data date;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.status <> 'previsto' then raise exception 'So um lancamento previsto pode ser marcado como pago ou recebido.' using errcode = 'P0001'; end if;
  if p_valor is not null and (p_valor <= 0 or p_valor > 100000000) then
    raise exception 'Informe um valor maior que zero.' using errcode = 'P0001';
  end if;
  v_data := coalesce(p_data, current_date);
  update public.lancamentos set
    status = 'realizado', realizado_em = v_data, data = v_data,
    valor = coalesce(round(p_valor, 2), valor),
    conta_id = privado.conta_da_org(l.org_id, coalesce(p_conta, l.conta_id)),
    updated_at = now()
  where id = p_id;
end $$;

-- Previsto que nao vai acontecer.
create function public.lancamento_cancelar(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.status <> 'previsto' then
    raise exception 'So um lancamento previsto pode ser cancelado. Um lancamento realizado se corrige com estorno.' using errcode = 'P0001';
  end if;
  update public.lancamentos set status = 'cancelado', updated_at = now() where id = p_id;
end $$;

-- Realizado -> estorno: linha nova, mesmo valor, sinal invertido nos saldos. Data de hoje.
create function public.lancamento_estornar(p_id uuid, p_motivo text) returns uuid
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

-- Cria ou altera uma conta (D7). A principal nao pode ser desativada.
create function public.conta_salvar(
  p_id uuid, p_nome text, p_tipo text default 'banco', p_saldo_inicial numeric default 0,
  p_saldo_inicial_em date default null, p_ativa boolean default true
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid; v_principal boolean;
begin
  v_org := privado.org_financeira(true);
  if p_tipo not in ('banco', 'caixa') then raise exception 'Escolha banco ou caixa.' using errcode = 'P0001'; end if;
  if p_nome is null or length(btrim(p_nome)) not between 1 and 60 then
    raise exception 'De um nome para a conta (ate 60 letras).' using errcode = 'P0001';
  end if;
  if p_saldo_inicial is null or abs(p_saldo_inicial) > 100000000 then
    raise exception 'Saldo inicial invalido.' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.contas_financeiras (org_id, nome, tipo, saldo_inicial, saldo_inicial_em)
    values (v_org, btrim(p_nome), p_tipo, round(p_saldo_inicial, 2), coalesce(p_saldo_inicial_em, current_date))
    returning id into v_id;
    return v_id;
  end if;
  select principal into v_principal from public.contas_financeiras where id = p_id and org_id = v_org;
  if not found then raise exception 'Conta nao encontrada.' using errcode = 'P0001'; end if;
  if v_principal and not p_ativa then raise exception 'A conta principal nao pode ser desativada.' using errcode = 'P0001'; end if;
  update public.contas_financeiras set
    nome = btrim(p_nome), tipo = p_tipo, saldo_inicial = round(p_saldo_inicial, 2),
    saldo_inicial_em = coalesce(p_saldo_inicial_em, saldo_inicial_em), ativa = p_ativa, updated_at = now()
  where id = p_id;
  return p_id;
end $$;

-- Saldos por conta ate a data (realizados a partir da data do saldo inicial).
-- Estorno inverte o sinal. Garante a conta principal.
create function public.financeiro_contas(p_ate date default null)
returns table (id uuid, nome text, tipo text, principal boolean, ativa boolean, saldo_inicial numeric,
               saldo_inicial_em date, entradas numeric, saidas numeric, saldo numeric)
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_ate date := coalesce(p_ate, current_date);
begin
  v_org := privado.org_financeira(false);
  perform privado.conta_principal(v_org);
  return query
  select c.id, c.nome, c.tipo, c.principal, c.ativa, c.saldo_inicial, c.saldo_inicial_em,
         coalesce(sum(case when l.estorno_de is null and l.tipo = 'entrada' then l.valor
                           when l.estorno_de is not null and l.tipo = 'saida' then l.valor end), 0)::numeric as entradas,
         coalesce(sum(case when l.estorno_de is null and l.tipo = 'saida' then l.valor
                           when l.estorno_de is not null and l.tipo = 'entrada' then l.valor end), 0)::numeric as saidas,
         (c.saldo_inicial + coalesce(sum(
            (case when l.tipo = 'entrada' then 1 else -1 end) * (case when l.estorno_de is null then 1 else -1 end) * l.valor), 0))::numeric as saldo
    from public.contas_financeiras c
    left join public.lancamentos l
      on l.conta_id = c.id and l.status = 'realizado' and l.realizado_em >= c.saldo_inicial_em and l.realizado_em <= v_ate
   where c.org_id = v_org
   group by c.id
   order by c.principal desc, c.nome;
end $$;

revoke execute on function public.lancamento_criar(text, text, text, numeric, date, boolean, uuid, text, uuid, uuid) from public, anon;
revoke execute on function public.lancamento_realizar(uuid, date, numeric, uuid) from public, anon;
revoke execute on function public.lancamento_cancelar(uuid) from public, anon;
revoke execute on function public.lancamento_estornar(uuid, text) from public, anon;
revoke execute on function public.conta_salvar(uuid, text, text, numeric, date, boolean) from public, anon;
revoke execute on function public.financeiro_contas(date) from public, anon;
grant execute on function public.lancamento_criar(text, text, text, numeric, date, boolean, uuid, text, uuid, uuid) to authenticated;
grant execute on function public.lancamento_realizar(uuid, date, numeric, uuid) to authenticated;
grant execute on function public.lancamento_cancelar(uuid) to authenticated;
grant execute on function public.lancamento_estornar(uuid, text) to authenticated;
grant execute on function public.conta_salvar(uuid, text, text, numeric, date, boolean) to authenticated;
grant execute on function public.financeiro_contas(date) to authenticated;
