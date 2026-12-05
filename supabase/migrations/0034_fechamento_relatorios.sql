-- 0034 — Fase 4, Etapa 5: fechamento do mes com trava e relatorios (FASE-4-PLANO 1.5; D5, D8)
--
-- * fechamentos: um registro por org e mes (competencia = 1o dia). Fecha o dono ou o financeiro,
--   so mes que ja terminou; guarda os saldos das contas no fim do mes. Reabre so o dono, com
--   motivo em botoes. historico guarda cada fechar/reabrir.
-- * Trava: o mes e o do caixa (realizado_em), o mesmo do Extrato e dos saldos. Em mes fechado,
--   lancamento realizado nao nasce, nao muda e nao e apagado. Fica livre so a marca do estorno
--   (estornado_em/origem_tabela) e o vinculo ao repasse (repasse_id): a correcao entra no mes
--   aberto, por estorno (D5). Previstos e cancelados nao travam.
--   O saldo inicial da conta tambem nao muda se cair num mes fechado.
-- * Relatorios (leitura dono/gestor/financeiro, conferida dentro da funcao como em financeiro_contas):
--   financeiro_resumo(mes), financeiro_fluxo(inicio, meses), financeiro_inadimplencia().
-- So aditiva. Reversao: supabase/reversao/0034_fechamento_relatorios.sql

-- 1. Tabela ----------------------------------------------------------------------------------
create table public.fechamentos (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizacoes(id) on delete cascade,
  competencia   date not null check (competencia = date_trunc('month', competencia)::date),
  fechado       boolean not null default true,
  fechado_por   uuid,
  fechado_em    timestamptz,
  saldos        jsonb not null default '[]'::jsonb,
  reaberto_por  uuid,
  reaberto_em   timestamptz,
  motivo_reabertura text,
  historico     jsonb not null default '[]'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (org_id, competencia)
);
comment on table public.fechamentos is 'Fechamento do mes do caixa (0034). Escrita so pelas funcoes mes_fechar/mes_reabrir.';
alter table public.fechamentos enable row level security;
create policy fechamentos_ler on public.fechamentos for select to authenticated
  using (privado.tenho_papel(org_id, '{dono,gestor,financeiro}'::text[]));
revoke insert, update, delete on public.fechamentos from anon, authenticated;

-- 2. Trava -------------------------------------------------------------------------------------
create function privado.mes_fechado(p_org uuid, p_data date) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_org is not null and p_data is not null and exists (
    select 1 from public.fechamentos f
     where f.org_id = p_org and f.competencia = date_trunc('month', p_data)::date and f.fechado)
$$;
revoke execute on function privado.mes_fechado(uuid, date) from public, anon, authenticated;

create function privado.tg_lancamento_mes_fechado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  livres text[] := array['estornado_em', 'origem_tabela', 'updated_at', 'repasse_id'];
  v_so_marca boolean := false;
begin
  if tg_op = 'UPDATE' then
    v_so_marca := (to_jsonb(new) - livres) = (to_jsonb(old) - livres);
  end if;
  if tg_op <> 'INSERT' and old.status = 'realizado' and not v_so_marca
     and privado.mes_fechado(old.org_id, coalesce(old.realizado_em, old.data)) then
    raise exception 'Este mes esta fechado. Corrija com um lancamento no mes aberto.' using errcode = 'P0001';
  end if;
  if tg_op <> 'DELETE' and new.status = 'realizado' and not v_so_marca
     and privado.mes_fechado(new.org_id, coalesce(new.realizado_em, new.data)) then
    raise exception 'Este mes esta fechado. Corrija com um lancamento no mes aberto.' using errcode = 'P0001';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger trg_lancamentos_mes_fechado
  before insert or update or delete on public.lancamentos
  for each row execute function privado.tg_lancamento_mes_fechado();

create function privado.tg_conta_mes_fechado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.saldo_inicial is distinct from old.saldo_inicial or new.saldo_inicial_em is distinct from old.saldo_inicial_em)
     and (privado.mes_fechado(old.org_id, old.saldo_inicial_em) or privado.mes_fechado(new.org_id, new.saldo_inicial_em)
          or exists (select 1 from public.fechamentos f where f.org_id = new.org_id and f.fechado
                      and f.competencia >= date_trunc('month', least(old.saldo_inicial_em, new.saldo_inicial_em))::date)) then
    raise exception 'O saldo inicial cai num mes fechado. Reabra o mes ou lance um ajuste no mes aberto.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger trg_contas_mes_fechado
  before update on public.contas_financeiras
  for each row execute function privado.tg_conta_mes_fechado();

-- 3. Fechar e reabrir -------------------------------------------------------------------------
create function public.mes_fechar(p_mes date) returns jsonb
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
    into v_saldos from public.financeiro_contas(v_fim) s;
  insert into public.fechamentos (org_id, competencia, fechado, fechado_por, fechado_em, saldos, historico)
  values (v_org, v_mes, true, auth.uid(), now(), v_saldos,
          jsonb_build_array(jsonb_build_object('acao', 'fechado', 'por', auth.uid(), 'em', now())))
  on conflict (org_id, competencia) do update set
    fechado = true, fechado_por = excluded.fechado_por, fechado_em = excluded.fechado_em, saldos = excluded.saldos,
    historico = public.fechamentos.historico || excluded.historico, updated_at = now();
  return v_saldos;
end $$;

create function public.mes_reabrir(p_mes date, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_mes date := date_trunc('month', p_mes)::date;
begin
  v_org := privado.org_financeira(true);
  if coalesce(privado.meu_papel(v_org), '') <> 'dono' then
    raise exception 'Somente o dono reabre um mes fechado.' using errcode = '42501';
  end if;
  if p_motivo is null or p_motivo not in ('lancamento_esquecido', 'valor_errado', 'conciliacao', 'outro') then
    raise exception 'Escolha o motivo.' using errcode = 'P0001';
  end if;
  if not privado.mes_fechado(v_org, v_mes) then raise exception 'Este mes nao esta fechado.' using errcode = 'P0001'; end if;
  update public.fechamentos set
    fechado = false, reaberto_por = auth.uid(), reaberto_em = now(), motivo_reabertura = p_motivo,
    historico = historico || jsonb_build_array(jsonb_build_object('acao', 'reaberto', 'por', auth.uid(), 'em', now(), 'motivo', p_motivo)),
    updated_at = now()
  where org_id = v_org and competencia = v_mes;
end $$;

-- 4. Relatorios -------------------------------------------------------------------------------
-- Resultado do mes por categoria: realizado (estorno subtrai do proprio tipo) e o que ainda esta
-- previsto para o mes (pelo vencimento).
create function public.financeiro_resumo(p_mes date)
returns table (tipo text, categoria text, realizado numeric, em_aberto numeric, qtd integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_ini date := date_trunc('month', p_mes)::date; v_fim date;
begin
  v_org := privado.org_financeira(false);
  v_fim := (v_ini + interval '1 month' - interval '1 day')::date;
  return query
  select l.tipo, l.categoria,
         coalesce(sum(case when l.status = 'realizado' and l.realizado_em between v_ini and v_fim
                           then case when l.estorno_de is null then l.valor else -l.valor end end), 0)::numeric,
         coalesce(sum(case when l.status = 'previsto' and coalesce(l.vencimento, l.data) between v_ini and v_fim
                           then l.valor end), 0)::numeric,
         count(*)::integer
    from public.lancamentos l
   where l.org_id = v_org
     and ((l.status = 'realizado' and l.realizado_em between v_ini and v_fim)
       or (l.status = 'previsto' and coalesce(l.vencimento, l.data) between v_ini and v_fim))
   group by l.tipo, l.categoria
   order by l.tipo, 3 desc;
end $$;

-- Previsto x realizado mes a mes (ate 24 meses).
create function public.financeiro_fluxo(p_inicio date, p_meses integer default 6)
returns table (mes date, entradas numeric, saidas numeric, entradas_previstas numeric, saidas_previstas numeric)
language plpgsql stable security definer set search_path = '' as $$
declare v_org uuid; v_ini date := date_trunc('month', p_inicio)::date; v_n int := least(greatest(coalesce(p_meses, 6), 1), 24);
begin
  v_org := privado.org_financeira(false);
  return query
  with meses as (select (v_ini + make_interval(months => i))::date as m from generate_series(0, v_n - 1) i)
  select ms.m,
         coalesce(sum(case when l.status = 'realizado' and date_trunc('month', l.realizado_em) = ms.m
                           then (case when l.tipo = 'entrada' then 1 else 0 end) * (case when l.estorno_de is null then 1 else -1 end) * l.valor end), 0)::numeric,
         coalesce(sum(case when l.status = 'realizado' and date_trunc('month', l.realizado_em) = ms.m
                           then (case when l.tipo = 'saida' then 1 else 0 end) * (case when l.estorno_de is null then 1 else -1 end) * l.valor end), 0)::numeric,
         coalesce(sum(case when l.status = 'previsto' and l.tipo = 'entrada' and date_trunc('month', coalesce(l.vencimento, l.data)) = ms.m then l.valor end), 0)::numeric,
         coalesce(sum(case when l.status = 'previsto' and l.tipo = 'saida' and date_trunc('month', coalesce(l.vencimento, l.data)) = ms.m then l.valor end), 0)::numeric
    from meses ms
    left join public.lancamentos l
      on l.org_id = v_org and l.status in ('realizado', 'previsto')
     and (date_trunc('month', l.realizado_em) = ms.m or date_trunc('month', coalesce(l.vencimento, l.data)) = ms.m)
   group by ms.m
   order by ms.m;
end $$;

-- Cobrancas vencidas e nao recebidas, com multa e juros de hoje (mesma regra de cobranca_receber).
-- Parcela de venda atrasada entra sem encargos.
create function public.financeiro_inadimplencia()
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

-- 5. Permissoes -------------------------------------------------------------------------------
revoke execute on function privado.tg_lancamento_mes_fechado() from public, anon, authenticated;
revoke execute on function privado.tg_conta_mes_fechado() from public, anon, authenticated;
revoke execute on function public.mes_fechar(date) from public, anon;
revoke execute on function public.mes_reabrir(date, text) from public, anon;
revoke execute on function public.financeiro_resumo(date) from public, anon;
revoke execute on function public.financeiro_fluxo(date, integer) from public, anon;
revoke execute on function public.financeiro_inadimplencia() from public, anon;
grant execute on function public.mes_fechar(date) to authenticated;
grant execute on function public.mes_reabrir(date, text) to authenticated;
grant execute on function public.financeiro_resumo(date) to authenticated;
grant execute on function public.financeiro_fluxo(date, integer) to authenticated;
grant execute on function public.financeiro_inadimplencia() to authenticated;
