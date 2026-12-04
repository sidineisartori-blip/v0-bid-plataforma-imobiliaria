-- 0028 — Fase 3, Etapa 5: comissoes (FASE-3-PLANO 1.4; D2 e D6)
--
-- * `regras_comissao`: uma por organizacao, por modelo pronto (D2):
--     corretor_100      (padrao: sem linha = este; quem fechou recebe tudo)
--     corretor_50       (corretor 50% · imobiliaria 50%)
--     captador_vendedor (captador 30% · vendedor 40% · imobiliaria 30%)
--     personalizado     (so o dono; soma 100)
-- * `comissoes`: uma por negocio fechado e organizacao (na parceria, uma por lado).
--   Valor do negocio (D6): proposta aceita -> contrato -> o corretor informa
--   ("valor do anuncio" ou digitado). Percentual: honorarios da Autorizacao de
--   Venda (imoveis.percentual_comissao) -> contrato -> o corretor informa.
--   Status: prevista -> conferida (dono/gestor/financeiro) -> paga; ou cancelada.
-- * Parceria em 2 niveis: honorarios divididos pela divisao combinada
--   (comissao_split proponente/receptor); cada lado aplica a regra da propria
--   organizacao. Cada organizacao so ve a propria linha (com o total do outro
--   lado em valor_outro_lado), nunca o rateio interno do outro.
-- * `comissoes_partes`: quem recebe, papel, percentual e valor; montadas so pelas
--   funcoes (soma 100% conferida). A regra fica gravada na comissao (mudar a
--   regra depois nao mexe em comissao ja gerada).
-- * Escrita so por funcoes; geracao (`comissao_gerar`) so pelo servidor, a partir
--   do evento negocio.fechado (consumidor gerar_comissao).
-- So aditiva. Reversao: supabase/reversao/0028_comissoes.sql

-- 1. Regras ------------------------------------------------------------------------
create table public.regras_comissao (
  org_id          uuid primary key references public.organizacoes(id) on delete cascade,
  modelo          text not null check (modelo in ('corretor_100', 'corretor_50', 'captador_vendedor', 'personalizado')),
  pct_captador    numeric(5,2) not null check (pct_captador between 0 and 100),
  pct_vendedor    numeric(5,2) not null check (pct_vendedor between 0 and 100),
  pct_imobiliaria numeric(5,2) not null check (pct_imobiliaria between 0 and 100),
  atualizado_por  uuid references public.corretores(id) on delete set null,
  updated_at      timestamptz not null default now(),
  check (pct_captador + pct_vendedor + pct_imobiliaria = 100),
  check (pct_vendedor > 0)
);
alter table public.regras_comissao enable row level security;
grant select on public.regras_comissao to authenticated;
create policy regras_comissao_ler on public.regras_comissao for select to authenticated
  using (privado.eh_membro_ativo(org_id, (select auth.uid())));

-- 2. Comissoes ---------------------------------------------------------------------
create table public.comissoes (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizacoes(id) on delete cascade,
  chave_negocio    uuid not null,
  negociacao_id    uuid references public.negociacoes(id) on delete set null,
  parceria_id      uuid references public.parcerias(id) on delete set null,
  imovel_id        uuid references public.imoveis(id) on delete set null,
  lado             text check (lado in ('proponente', 'receptor')),
  captador_id      uuid references public.corretores(id) on delete set null,
  vendedor_id      uuid references public.corretores(id) on delete set null,
  valor_negocio    numeric(14,2) check (valor_negocio > 0),
  valor_origem     text check (valor_origem in ('proposta', 'contrato', 'anuncio', 'manual')),
  percentual       numeric(5,2) check (percentual > 0 and percentual <= 100),
  percentual_lado  numeric(5,2) not null default 100 check (percentual_lado > 0 and percentual_lado <= 100),
  valor_honorarios numeric(14,2),
  valor_lado       numeric(14,2),
  valor_outro_lado numeric(14,2),
  regra            jsonb not null,
  status           text not null default 'prevista' check (status in ('prevista', 'conferida', 'paga', 'cancelada')),
  pendencia        text check (pendencia in ('valor', 'percentual')),
  conferida_por    uuid references public.corretores(id) on delete set null,
  conferida_em     timestamptz,
  paga_em          timestamptz,
  cancelada_em     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique nulls not distinct (chave_negocio, org_id, lado),
  check (status = 'prevista' or status = 'cancelada' or (valor_lado is not null and pendencia is null))
);
create index comissoes_org_idx on public.comissoes (org_id, status);
create index comissoes_chave_idx on public.comissoes (chave_negocio);
create index comissoes_vendedor_idx on public.comissoes (vendedor_id);
create index comissoes_captador_idx on public.comissoes (captador_id);

create table public.comissoes_partes (
  id          uuid primary key default gen_random_uuid(),
  comissao_id uuid not null references public.comissoes(id) on delete cascade,
  org_id      uuid not null references public.organizacoes(id) on delete cascade,
  corretor_id uuid references public.corretores(id) on delete set null,
  papel       text not null check (papel in ('captador', 'vendedor', 'imobiliaria')),
  percentual  numeric(5,2) not null check (percentual > 0 and percentual <= 100),
  valor       numeric(14,2),
  unique (comissao_id, papel)
);
create index comissoes_partes_corretor_idx on public.comissoes_partes (corretor_id);

alter table public.comissoes enable row level security;
alter table public.comissoes_partes enable row level security;
grant select on public.comissoes, public.comissoes_partes to authenticated;

-- Le: dono/gestor/financeiro da organizacao, ou quem recebe (captador/vendedor)
create policy comissoes_ler on public.comissoes for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor,financeiro}')
         or vendedor_id = (select auth.uid()) or captador_id = (select auth.uid()));
create policy comissoes_partes_ler on public.comissoes_partes for select to authenticated
  using (exists (select 1 from public.comissoes c where c.id = comissoes_partes.comissao_id));
create policy d5_ex_membro on public.comissoes as restrictive for all to authenticated
  using (not (org_id = any (array(select privado.orgs_que_deixei()))))
  with check (not (org_id = any (array(select privado.orgs_que_deixei()))));
create policy d5_ex_membro on public.comissoes_partes as restrictive for all to authenticated
  using (not (org_id = any (array(select privado.orgs_que_deixei()))))
  with check (not (org_id = any (array(select privado.orgs_que_deixei()))));

-- 3. Funcoes internas --------------------------------------------------------------
-- "6%", "6,5", "6.5 %" -> 6.5; fora de (0,100] -> null
create function privado.pct_de_texto(t text) returns numeric
language sql immutable set search_path = '' as $$
  select case when v > 0 and v <= 100 then v end
  from (select nullif(substring(replace(coalesce(t, ''), ',', '.') from '[0-9]+(?:\.[0-9]+)?'), '')::numeric as v) x
$$;

-- Regra em vigor (sem linha = corretor_100)
create function privado.regra_comissao(p_org uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('modelo', r.modelo, 'captador', r.pct_captador, 'vendedor', r.pct_vendedor, 'imobiliaria', r.pct_imobiliaria)
       from public.regras_comissao r where r.org_id = p_org),
    jsonb_build_object('modelo', 'corretor_100', 'captador', 0, 'vendedor', 100, 'imobiliaria', 0))
$$;

-- Valores da comissao e partes a partir de valor, percentual e regra gravada.
create function privado.comissao_recalcular(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.comissoes;
  v_cap numeric; v_ven numeric; v_imo numeric;
  v_cap_id uuid; v_soma numeric; v_resto numeric;
begin
  select * into c from public.comissoes where id = p_id for update;
  if not found then return; end if;

  c.valor_honorarios := case when c.valor_negocio is not null and c.percentual is not null
                             then round(c.valor_negocio * c.percentual / 100, 2) end;
  c.valor_lado := case when c.valor_honorarios is not null then round(c.valor_honorarios * c.percentual_lado / 100, 2) end;
  c.valor_outro_lado := case when c.lado is not null and c.valor_honorarios is not null then c.valor_honorarios - c.valor_lado end;
  c.pendencia := case when c.valor_negocio is null then 'valor' when c.percentual is null then 'percentual' end;

  update public.comissoes set valor_honorarios = c.valor_honorarios, valor_lado = c.valor_lado,
    valor_outro_lado = c.valor_outro_lado, pendencia = c.pendencia, updated_at = now()
  where id = p_id;

  -- Partes: captador diferente do vendedor recebe a parte de captador; senao soma no vendedor
  v_cap := (c.regra->>'captador')::numeric;
  v_ven := (c.regra->>'vendedor')::numeric;
  v_imo := (c.regra->>'imobiliaria')::numeric;
  v_cap_id := case when c.captador_id is not null and c.captador_id is distinct from c.vendedor_id then c.captador_id end;
  if v_cap_id is null then v_ven := v_ven + v_cap; v_cap := 0; end if;
  if v_cap + v_ven + v_imo <> 100 then
    raise exception 'Regra de comissao invalida (soma diferente de 100%%).' using errcode = 'P0001';
  end if;

  delete from public.comissoes_partes where comissao_id = p_id;
  if v_ven > 0 then
    insert into public.comissoes_partes (comissao_id, org_id, corretor_id, papel, percentual, valor)
    values (p_id, c.org_id, c.vendedor_id, 'vendedor', v_ven, round(c.valor_lado * v_ven / 100, 2));
  end if;
  if v_cap > 0 then
    insert into public.comissoes_partes (comissao_id, org_id, corretor_id, papel, percentual, valor)
    values (p_id, c.org_id, v_cap_id, 'captador', v_cap, round(c.valor_lado * v_cap / 100, 2));
  end if;
  if v_imo > 0 then
    insert into public.comissoes_partes (comissao_id, org_id, corretor_id, papel, percentual, valor)
    values (p_id, c.org_id, null, 'imobiliaria', v_imo, round(c.valor_lado * v_imo / 100, 2));
  end if;

  -- Centavos do arredondamento ficam com o vendedor: a soma bate com valor_lado
  if c.valor_lado is not null then
    select sum(valor) into v_soma from public.comissoes_partes where comissao_id = p_id;
    v_resto := c.valor_lado - coalesce(v_soma, 0);
    if v_resto <> 0 then
      update public.comissoes_partes set valor = valor + v_resto where comissao_id = p_id and papel = 'vendedor';
    end if;
  end if;
end $$;

-- 4. Geracao (so servidor) ---------------------------------------------------------
create function public.comissao_gerar(p_negociacao uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n public.negociacoes;
  p public.parcerias;
  v_imovel public.imoveis;
  v_chave uuid;
  v_valor numeric; v_origem text; v_pct numeric;
  v_ctr record;
  v_split numeric;
  v_criadas int := 0;
  v_id uuid;
  v_lado record;
begin
  select * into n from public.negociacoes where id = p_negociacao;
  if not found then return 0; end if;
  v_chave := coalesce(n.parceria_id, n.id);

  if n.parceria_id is not null then
    select * into p from public.parcerias where id = n.parceria_id;
    select i.* into v_imovel from public.matches m join public.imoveis i on i.id = m.imovel_id where m.id = p.match_id;
  end if;

  -- Valor (D6): proposta aceita do negocio (ou da parceria)
  select pr.valor, pr.imovel_id into v_valor, v_id from public.propostas pr
  where pr.status = 'aceita' and (pr.negociacao_id = n.id or (n.parceria_id is not null and pr.parceria_id = n.parceria_id))
  order by pr.respondida_em desc nulls last, pr.created_at desc limit 1;
  if v_valor is not null then v_origem := 'proposta'; end if;
  if v_imovel.id is null and v_id is not null then
    select * into v_imovel from public.imoveis where id = v_id;
  end if;

  -- Contrato ligado (parceria ou imovel), se houver
  select ct.valor_contrato, ct.percentual_comissao into v_ctr from public.contratos ct
  where ct.status <> 'cancelado'
    and ((n.parceria_id is not null and ct.parceria_id = n.parceria_id) or (v_imovel.id is not null and ct.imovel_id = v_imovel.id))
  order by ct.created_at desc limit 1;
  if v_valor is null and v_ctr.valor_contrato is not null and v_ctr.valor_contrato > 0 then
    v_valor := v_ctr.valor_contrato; v_origem := 'contrato';
  end if;

  v_pct := coalesce(privado.pct_de_texto(v_imovel.percentual_comissao),
                    case when v_ctr.percentual_comissao > 0 and v_ctr.percentual_comissao <= 100 then v_ctr.percentual_comissao end);

  if n.parceria_id is null then
    if n.org_id is null or n.corretor_id is null then return 0; end if;
    insert into public.comissoes (org_id, chave_negocio, negociacao_id, imovel_id, captador_id, vendedor_id,
                                  valor_negocio, valor_origem, percentual, regra)
    values (n.org_id, v_chave, n.id, v_imovel.id,
            case when v_imovel.org_id = n.org_id then v_imovel.corretor_id end, n.corretor_id,
            v_valor, v_origem, v_pct, privado.regra_comissao(n.org_id))
    on conflict do nothing returning id into v_id;
    if v_id is not null then perform privado.comissao_recalcular(v_id); v_criadas := 1; end if;
    return v_criadas;
  end if;

  -- Parceria: um lado por organizacao; divisao combinada "proponente/receptor"
  v_split := privado.pct_de_texto(split_part(coalesce(p.comissao_split, ''), '/', 1));
  if v_split is null or v_split >= 100 then v_split := 50; end if;
  for v_lado in
    select 'proponente'::text as lado, p.corretor_proponente_id as corretor, p.org_proponente_id as org, v_split as pct
    union all
    select 'receptor', p.corretor_receptor_id, p.org_receptor_id, 100 - v_split
  loop
    if v_lado.org is null or v_lado.corretor is null then continue; end if;
    v_id := null;
    insert into public.comissoes (org_id, chave_negocio, negociacao_id, parceria_id, imovel_id, lado, captador_id, vendedor_id,
                                  valor_negocio, valor_origem, percentual, percentual_lado, regra)
    values (v_lado.org, v_chave,
            (select x.id from public.negociacoes x where x.parceria_id = p.id and x.corretor_id = v_lado.corretor order by x.created_at limit 1),
            p.id, v_imovel.id, v_lado.lado,
            case when v_imovel.corretor_id = v_lado.corretor then v_lado.corretor end, v_lado.corretor,
            v_valor, v_origem, v_pct, v_lado.pct, privado.regra_comissao(v_lado.org))
    on conflict do nothing returning id into v_id;
    if v_id is not null then perform privado.comissao_recalcular(v_id); v_criadas := v_criadas + 1; end if;
  end loop;
  return v_criadas;
end $$;
revoke execute on function public.comissao_gerar(uuid) from public, anon, authenticated;
grant execute on function public.comissao_gerar(uuid) to service_role;

-- 5. Acoes do usuario --------------------------------------------------------------
-- Quem pode mexer: dono/gestor/financeiro da organizacao ou o vendedor (so informar)
create function privado.comissao_para_usuario(p_id uuid, p_so_gestao boolean) returns public.comissoes
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes;
begin
  select * into c from public.comissoes where id = p_id;
  if not found then raise exception 'Comissao nao encontrada.' using errcode = 'P0001'; end if;
  if c.org_id = any (array(select privado.orgs_que_deixei())) then
    raise exception 'Comissao nao encontrada.' using errcode = 'P0001';
  end if;
  if privado.tenho_papel(c.org_id, '{dono,gestor,financeiro}') then return c; end if;
  if not p_so_gestao and c.vendedor_id = auth.uid() then return c; end if;
  raise exception 'Somente dono, gestor ou financeiro pode fazer isso.' using errcode = '42501';
end $$;
revoke execute on function privado.comissao_para_usuario(uuid, boolean) from public, anon, authenticated;

-- Informar valor (anuncio ou digitado) e/ou percentual. Vale para os dois lados
-- da parceria (o negocio e um so), enquanto ninguem conferiu.
create function public.comissao_informar(p_id uuid, p_origem text, p_valor numeric, p_percentual numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.comissoes;
  v_valor numeric; v_tipo text; v_venda numeric; v_aluguel numeric;
  r record;
begin
  c := privado.comissao_para_usuario(p_id, false);
  if exists (select 1 from public.comissoes where chave_negocio = c.chave_negocio and status <> 'prevista') then
    raise exception 'A comissao ja foi conferida: peca ao financeiro para cancelar e gerar de novo.' using errcode = 'P0001';
  end if;
  if p_origem is not null and p_origem not in ('anuncio', 'manual') then
    raise exception 'Origem do valor invalida.' using errcode = 'P0001';
  end if;
  if p_percentual is not null and (p_percentual <= 0 or p_percentual > 100) then
    raise exception 'Percentual invalido.' using errcode = 'P0001';
  end if;

  if p_origem = 'anuncio' then
    select i.valor, i.valor_aluguel, lower(coalesce(i.tipo_negocio, '')) into v_venda, v_aluguel, v_tipo
    from public.imoveis i where i.id = c.imovel_id;
    v_valor := case when v_tipo like '%loca%' or v_tipo like '%alug%' then coalesce(v_aluguel, v_venda) else coalesce(v_venda, v_aluguel) end;
    if v_valor is null or v_valor <= 0 then
      raise exception 'O imovel nao tem valor no anuncio: digite o valor.' using errcode = 'P0001';
    end if;
  elsif p_origem = 'manual' then
    if p_valor is null or p_valor <= 0 or p_valor > 1000000000 then
      raise exception 'Valor invalido.' using errcode = 'P0001';
    end if;
    v_valor := round(p_valor, 2);
  end if;

  for r in select id from public.comissoes where chave_negocio = c.chave_negocio loop
    update public.comissoes set
      valor_negocio = coalesce(v_valor, valor_negocio),
      valor_origem = coalesce(p_origem, valor_origem),
      percentual = coalesce(round(p_percentual, 2), percentual)
    where id = r.id;
    perform privado.comissao_recalcular(r.id);
  end loop;
end $$;

create function public.comissao_conferir(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes;
begin
  c := privado.comissao_para_usuario(p_id, true);
  if c.status <> 'prevista' then raise exception 'So comissao prevista pode ser conferida.' using errcode = 'P0001'; end if;
  if c.pendencia is not null then raise exception 'Informe o valor e o percentual antes de conferir.' using errcode = 'P0001'; end if;
  update public.comissoes set status = 'conferida', conferida_por = auth.uid(), conferida_em = now(), updated_at = now() where id = p_id;
  perform privado.publicar_evento('comissao.conferida', 'comissao.conferida:' || p_id::text, c.org_id, 'comissoes', p_id,
    jsonb_build_object('valor_lado', c.valor_lado, 'por', auth.uid()));
end $$;

create function public.comissao_marcar_paga(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes;
begin
  c := privado.comissao_para_usuario(p_id, true);
  if c.status <> 'conferida' then raise exception 'Confira a comissao antes de marcar como paga.' using errcode = 'P0001'; end if;
  update public.comissoes set status = 'paga', paga_em = now(), updated_at = now() where id = p_id;
end $$;

create function public.comissao_cancelar(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes;
begin
  c := privado.comissao_para_usuario(p_id, true);
  if c.status = 'paga' then raise exception 'Comissao paga nao pode ser cancelada.' using errcode = 'P0001'; end if;
  update public.comissoes set status = 'cancelada', cancelada_em = now(), updated_at = now() where id = p_id;
end $$;

-- Regra da organizacao (so o dono). Vale para as proximas comissoes.
create function public.comissao_definir_regra(p_modelo text, p_captador numeric default null, p_vendedor numeric default null, p_imobiliaria numeric default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
  v_cap numeric; v_ven numeric; v_imo numeric;
begin
  select m.org_id into v_org from public.membros m where m.usuario_id = auth.uid() and m.status = 'ativo';
  if v_org is null or not privado.tenho_papel(v_org, '{dono}') then
    raise exception 'Somente o dono define a regra de comissao.' using errcode = '42501';
  end if;
  case p_modelo
    when 'corretor_100' then v_cap := 0; v_ven := 100; v_imo := 0;
    when 'corretor_50' then v_cap := 0; v_ven := 50; v_imo := 50;
    when 'captador_vendedor' then v_cap := 30; v_ven := 40; v_imo := 30;
    when 'personalizado' then v_cap := coalesce(p_captador, 0); v_ven := coalesce(p_vendedor, 0); v_imo := coalesce(p_imobiliaria, 0);
    else raise exception 'Escolha um modelo da lista.' using errcode = 'P0001';
  end case;
  if v_cap < 0 or v_ven <= 0 or v_imo < 0 or v_cap + v_ven + v_imo <> 100 then
    raise exception 'Os percentuais precisam somar 100%% (vendedor maior que zero).' using errcode = 'P0001';
  end if;
  insert into public.regras_comissao (org_id, modelo, pct_captador, pct_vendedor, pct_imobiliaria, atualizado_por, updated_at)
  values (v_org, p_modelo, v_cap, v_ven, v_imo, auth.uid(), now())
  on conflict (org_id) do update set modelo = excluded.modelo, pct_captador = excluded.pct_captador,
    pct_vendedor = excluded.pct_vendedor, pct_imobiliaria = excluded.pct_imobiliaria,
    atualizado_por = excluded.atualizado_por, updated_at = now();
end $$;

revoke execute on function privado.pct_de_texto(text), privado.regra_comissao(uuid), privado.comissao_recalcular(uuid) from public, anon, authenticated;
revoke execute on function public.comissao_informar(uuid, text, numeric, numeric), public.comissao_conferir(uuid),
  public.comissao_marcar_paga(uuid), public.comissao_cancelar(uuid), public.comissao_definir_regra(text, numeric, numeric, numeric) from public, anon;
grant execute on function public.comissao_informar(uuid, text, numeric, numeric), public.comissao_conferir(uuid),
  public.comissao_marcar_paga(uuid), public.comissao_cancelar(uuid), public.comissao_definir_regra(text, numeric, numeric, numeric) to authenticated;
