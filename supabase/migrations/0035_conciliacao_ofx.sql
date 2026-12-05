-- 0035 — Fase 4, Etapa 6: conciliacao bancaria por arquivo OFX (FASE-4-PLANO 1.6; D6, D8)
--
-- O arquivo OFX e lido no servidor e NAO e guardado (nem credencial bancaria). Para cada linha do
-- extrato do banco, conciliacao_sugestoes procura o que ela paga ou recebe (mesmo valor, data ate
-- 3 dias de distancia):
--   previsto      -> conta manual prevista (A pagar e receber)
--   cobranca      -> aluguel em aberto (valor puro ou com multa e juros do dia do credito)
--   parcela_venda -> parcela de venda em aberto
--   repasse       -> repasse pendente ao proprietario
--   realizado     -> lancamento que ja esta no caixa (so marca como conferido, nao lanca de novo)
-- O financeiro escolhe em botoes: "E este" (casar), "Criar lancamento" (categoria em lista) ou
-- "Ignorar". conciliacao_resolver chama a funcao de origem de cada caso (D8: nada grava direto).
-- Cada linha resolvida fica em conciliacoes (unica por conta + FITID do banco): reimportar o mesmo
-- arquivo nao duplica nada.
-- Tambem: mes_fechar passa a publicar mes.fechado (plano secao 2; faltou na 0034).
-- So aditiva. Reversao: supabase/reversao/0035_conciliacao_ofx.sql

-- 1. Tabela ----------------------------------------------------------------------------------
create table public.conciliacoes (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizacoes(id) on delete cascade,
  conta_id      uuid not null references public.contas_financeiras(id) on delete cascade,
  fitid         text not null check (length(fitid) between 1 and 255),
  data          date not null,
  valor         numeric(14,2) not null check (valor <> 0),
  descricao     text,
  situacao      text not null check (situacao in ('casado', 'criado', 'ignorado')),
  origem        text check (origem in ('previsto', 'cobranca', 'parcela_venda', 'repasse', 'realizado')),
  alvo_id       uuid,
  lancamento_id uuid,
  criado_por    uuid,
  created_at    timestamptz not null default now(),
  unique (conta_id, fitid)
);
comment on table public.conciliacoes is 'Linhas do extrato bancario (OFX) ja conferidas (0035). Escrita so por conciliacao_resolver/desfazer.';
create index conciliacoes_lancamento on public.conciliacoes (lancamento_id) where lancamento_id is not null;
alter table public.conciliacoes enable row level security;
create policy conciliacoes_ler on public.conciliacoes for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor,financeiro}'::text[]));
revoke insert, update, delete on public.conciliacoes from anon, authenticated;

-- 2. Sugestoes ---------------------------------------------------------------------------------
-- p_itens: [{"fitid": "...", "data": "AAAA-MM-DD", "valor": -150.00}, ...] (valor com sinal do banco)
create function public.conciliacao_sugestoes(p_conta uuid, p_itens jsonb)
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

-- 3. Resolver uma linha ------------------------------------------------------------------------
create function public.conciliacao_resolver(
  p_conta uuid, p_fitid text, p_data date, p_valor numeric, p_descricao text,
  p_acao text, p_origem text default null, p_alvo uuid default null, p_categoria text default null, p_forma text default 'transferencia'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_conta uuid; v_tipo text; v_lanc uuid; v_desc text; v_sit text; l public.lancamentos;
  v_forma text := case when p_forma in ('pix', 'boleto', 'transferencia', 'dinheiro') then p_forma else 'transferencia' end;
begin
  v_org := privado.org_financeira(true);
  select c.id into v_conta from public.contas_financeiras c where c.id = p_conta and c.org_id = v_org;
  if v_conta is null then raise exception 'Escolha a conta do extrato.' using errcode = 'P0001'; end if;
  if p_fitid is null or length(p_fitid) not between 1 and 255 or p_data is null or p_valor is null or p_valor = 0 then
    raise exception 'Linha do extrato invalida.' using errcode = 'P0001';
  end if;
  if p_data > privado.hoje_sp() then raise exception 'A data do extrato nao pode ser no futuro.' using errcode = 'P0001'; end if;
  v_tipo := case when p_valor > 0 then 'entrada' else 'saida' end;
  v_desc := left(coalesce(nullif(btrim(p_descricao), ''), 'Extrato do banco'), 200);
  -- marca primeiro: a mesma linha nao e resolvida duas vezes (indice unico conta + fitid)
  begin
    insert into public.conciliacoes (org_id, conta_id, fitid, data, valor, descricao, situacao, origem, alvo_id, criado_por)
    values (v_org, v_conta, p_fitid, p_data, round(p_valor, 2), v_desc,
            case p_acao when 'casar' then 'casado' when 'criar' then 'criado' when 'ignorar' then 'ignorado' end,
            case when p_acao = 'casar' then p_origem end, case when p_acao = 'casar' then p_alvo end, auth.uid());
  exception
    when unique_violation then raise exception 'Esta linha do extrato ja foi conferida.' using errcode = 'P0001';
    when not_null_violation or check_violation then raise exception 'Escolha o que fazer com a linha.' using errcode = 'P0001';
  end;

  if p_acao = 'ignorar' then
    v_lanc := null;
  elsif p_acao = 'criar' then
    if p_categoria is null or not exists (
      select 1 where (v_tipo = 'entrada' and p_categoria in ('honorarios_venda', 'honorarios_locacao', 'taxa_administracao', 'outra_receita'))
                  or (v_tipo = 'saida' and p_categoria in ('aluguel_escritorio', 'marketing_portais', 'salarios_prolabore', 'impostos_taxas',
                                                          'mensalidade_bid', 'tarifas_bancarias', 'comissao_corretor', 'outra_despesa'))) then
      raise exception 'Escolha a categoria.' using errcode = 'P0001';
    end if;
    v_lanc := public.lancamento_criar(v_tipo, p_categoria, v_desc, abs(p_valor), p_data, true, v_conta, 'unica', null, null);
  elsif p_acao = 'casar' then
    if p_alvo is null then raise exception 'Escolha o lancamento.' using errcode = 'P0001'; end if;
    if p_origem = 'previsto' then
      select * into l from public.lancamentos where id = p_alvo and org_id = v_org;
      if l.id is null or l.tipo <> v_tipo or l.valor <> abs(p_valor) then
        raise exception 'O valor do extrato nao bate com este lancamento.' using errcode = 'P0001';
      end if;
      perform public.lancamento_realizar(p_alvo, p_data, null, v_conta);
      v_lanc := p_alvo;
    elsif p_origem = 'cobranca' then
      if v_tipo <> 'entrada' then raise exception 'Cobranca so casa com credito no extrato.' using errcode = 'P0001'; end if;
      perform public.cobranca_receber(p_alvo, p_data, v_forma, abs(p_valor), v_conta);
      select lancamento_id into v_lanc from public.contrato_parcelas where id = p_alvo;
    elsif p_origem = 'parcela_venda' then
      if v_tipo <> 'entrada' or not exists (select 1 from public.contrato_parcelas where id = p_alvo and org_id = v_org and valor = abs(p_valor)) then
        raise exception 'O valor do extrato nao bate com esta parcela.' using errcode = 'P0001';
      end if;
      perform public.parcela_venda_receber(p_alvo, p_data, v_forma, v_conta);
      select lancamento_id into v_lanc from public.contrato_parcelas where id = p_alvo;
    elsif p_origem = 'repasse' then
      if v_tipo <> 'saida' or not exists (select 1 from public.repasses where id = p_alvo and org_id = v_org and valor_liquido = abs(p_valor)) then
        raise exception 'O valor do extrato nao bate com este repasse.' using errcode = 'P0001';
      end if;
      perform public.repasse_realizar(p_alvo, p_data, v_conta);
      select lancamento_id into v_lanc from public.repasses where id = p_alvo;
    elsif p_origem = 'realizado' then
      select * into l from public.lancamentos where id = p_alvo and org_id = v_org;
      if l.id is null or l.status <> 'realizado' or l.estorno_de is not null or l.estornado_em is not null
         or l.tipo <> v_tipo or l.valor <> abs(p_valor) or l.conta_id is distinct from v_conta then
        raise exception 'O valor do extrato nao bate com este lancamento.' using errcode = 'P0001';
      end if;
      if exists (select 1 from public.conciliacoes where lancamento_id = p_alvo) then
        raise exception 'Este lancamento ja foi conferido com outra linha do extrato.' using errcode = 'P0001';
      end if;
      v_lanc := p_alvo;
    else
      raise exception 'Escolha o lancamento.' using errcode = 'P0001';
    end if;
  else
    raise exception 'Escolha o que fazer com a linha.' using errcode = 'P0001';
  end if;

  update public.conciliacoes set lancamento_id = v_lanc where conta_id = v_conta and fitid = p_fitid
    returning situacao into v_sit;
  return jsonb_build_object('situacao', v_sit, 'lancamento_id', v_lanc);
end $$;

-- Desfaz so a marca: linha ignorada, ou cujo lancamento ja foi estornado/desfeito na tela de origem.
-- Dinheiro lancado nao se desfaz aqui (estorno e desfazer ficam nas telas de origem).
create function public.conciliacao_desfazer(p_conta uuid, p_fitid text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; k public.conciliacoes;
begin
  v_org := privado.org_financeira(true);
  select * into k from public.conciliacoes where conta_id = p_conta and fitid = p_fitid and org_id = v_org;
  if k.id is null then raise exception 'Esta linha ainda nao foi conferida.' using errcode = 'P0001'; end if;
  if k.situacao <> 'ignorado' and exists (
       select 1 from public.lancamentos l where l.id = k.lancamento_id and l.status = 'realizado' and l.estornado_em is null) then
    raise exception 'Esta linha ja lancou no caixa. Desfaca pela tela de origem (estorno ou desfazer) antes.' using errcode = 'P0001';
  end if;
  delete from public.conciliacoes where id = k.id;
end $$;

-- 4. mes.fechado (plano secao 2) ----------------------------------------------------------------
create or replace function public.mes_fechar(p_mes date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_mes date := date_trunc('month', p_mes)::date; v_saldos jsonb; v_fim date;
begin
  v_org := privado.org_financeira(true);
  if p_mes is null then raise exception 'Escolha o mes.' using errcode = 'P0001'; end if;
  if v_mes >= date_trunc('month', privado.hoje_sp())::date then
    raise exception 'So da para fechar um mes que ja terminou.' using errcode = 'P0001';
  end if;
  if privado.mes_fechado(v_org, v_mes) then raise exception 'Este mes ja esta fechado.' using errcode = 'P0001'; end if;
  v_fim := (v_mes + interval '1 month' - interval '1 day')::date;
  select coalesce(jsonb_agg(jsonb_build_object('conta_id', s.id, 'nome', s.nome, 'saldo', s.saldo) order by s.principal desc, s.nome), '[]'::jsonb)
    into v_saldos from public.financeiro_contas(v_fim) s where s.saldo_inicial_em <= v_fim;
  insert into public.fechamentos (org_id, competencia, fechado, fechado_por, fechado_em, saldos, historico)
  values (v_org, v_mes, true, auth.uid(), now(), v_saldos,
          jsonb_build_array(jsonb_build_object('acao', 'fechado', 'por', auth.uid(), 'em', now())))
  on conflict (org_id, competencia) do update set
    fechado = true, fechado_por = excluded.fechado_por, fechado_em = excluded.fechado_em, saldos = excluded.saldos,
    historico = public.fechamentos.historico || excluded.historico, updated_at = now();
  perform privado.publicar_evento('mes.fechado', 'mes.fechado:' || v_org || ':' || v_mes || ':' || to_char(now(), 'YYYYMMDDHH24MISSMS'),
    v_org, 'fechamentos', (select id from public.fechamentos where org_id = v_org and competencia = v_mes),
    jsonb_build_object('competencia', v_mes, 'por', auth.uid(), 'saldos', v_saldos));
  return v_saldos;
end $$;

-- 5. Permissoes -------------------------------------------------------------------------------
revoke execute on function public.conciliacao_sugestoes(uuid, jsonb) from public, anon;
revoke execute on function public.conciliacao_resolver(uuid, text, date, numeric, text, text, text, uuid, text, text) from public, anon;
revoke execute on function public.conciliacao_desfazer(uuid, text) from public, anon;
grant execute on function public.conciliacao_sugestoes(uuid, jsonb) to authenticated;
grant execute on function public.conciliacao_resolver(uuid, text, date, numeric, text, text, text, uuid, text, text) to authenticated;
grant execute on function public.conciliacao_desfazer(uuid, text) to authenticated;
