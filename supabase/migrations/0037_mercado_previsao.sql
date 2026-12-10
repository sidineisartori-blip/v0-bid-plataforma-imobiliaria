-- 0037 — Fase 5, Etapa 5: preco e mercado (comparaveis e demanda) + previsao de caixa.
-- So acrescenta funcoes; nenhuma tabela, coluna ou politica muda.
-- * mercado_comparaveis / mercado_demanda: SO AGREGADOS de todas as imobiliarias (D6), nunca linha
--   individual; com menos de 5 na amostra devolvem so a quantidade (valores nulos). Security definer
--   porque a RLS so deixa o corretor ler os proprios imoveis/pedidos; por isso nao devolvem id, nome,
--   endereco nem valor de um imovel so.
-- * financeiro_previsao: previstos do razao por semana + saldo projetado; mesma conferencia de
--   financeiro_fluxo (dono, gestor ou financeiro da propria org).

-- Normaliza texto para comparar cidade/bairro/tipo ("JACAREZINHO " = "Jacarezinho").
create function privado.txt_norm(p text) returns text
language sql immutable set search_path = '' as $$
  select nullif(lower(btrim(translate(coalesce(p, ''),
    'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇç',
    'AAAAAaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCc'))), '')
$$;
revoke execute on function privado.txt_norm(text) from public, anon, authenticated;

-- Venda/Comprar e Locacao/Alugar: o imovel e o pedido usam palavras diferentes.
create function privado.negocio_norm(p text) returns text
language sql immutable set search_path = '' as $$
  select case
    when privado.txt_norm(p) in ('venda', 'comprar', 'compra') then 'venda'
    when privado.txt_norm(p) in ('locacao', 'alugar', 'aluguel', 'locar') then 'locacao'
    else privado.txt_norm(p) end
$$;
revoke execute on function privado.negocio_norm(text) from public, anon, authenticated;

-- Comparaveis: tenta do mais parecido para o mais amplo e para no primeiro nivel com 5+:
--   1) mesmo bairro e quartos +-1; 2) mesma cidade e quartos +-1; 3) mesma cidade, qualquer quarto.
-- p_excluir tira o proprio imovel da amostra.
create function public.mercado_comparaveis(
  p_cidade text, p_tipo_imovel text, p_tipo_negocio text,
  p_bairro text default null, p_quartos integer default null, p_excluir uuid default null)
returns table (nivel text, quantidade integer, mediana numeric, q1 numeric, q3 numeric, m2_mediana numeric, m2_quantidade integer)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_min constant int := 5;
  v_niveis text[] := array['bairro', 'cidade_quartos', 'cidade'];
  v_nivel text; v_n int; v_ultimo_n int := 0; v_ultimo text := 'cidade';
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  if privado.txt_norm(p_cidade) is null or privado.txt_norm(p_tipo_imovel) is null or privado.txt_norm(p_tipo_negocio) is null then
    raise exception 'Informe cidade, tipo de imovel e negocio.' using errcode = 'P0001';
  end if;

  foreach v_nivel in array v_niveis loop
    continue when v_nivel = 'bairro' and privado.txt_norm(p_bairro) is null;
    continue when v_nivel in ('bairro', 'cidade_quartos') and p_quartos is null;
    select count(*) into v_n
      from public.imoveis i
     where i.status in ('ativo', 'disponivel') and i.valor > 0
       and (p_excluir is null or i.id <> p_excluir)
       and privado.txt_norm(i.cidade) = privado.txt_norm(p_cidade)
       and privado.txt_norm(i.tipo_imovel) = privado.txt_norm(p_tipo_imovel)
       and privado.negocio_norm(i.tipo_negocio) = privado.negocio_norm(p_tipo_negocio)
       and (v_nivel <> 'bairro' or privado.txt_norm(i.bairro) = privado.txt_norm(p_bairro))
       and (v_nivel = 'cidade' or i.quartos between p_quartos - 1 and p_quartos + 1);
    v_ultimo_n := v_n; v_ultimo := v_nivel;
    if v_n >= v_min then
      return query
      select v_nivel, count(*)::int,
             round(percentile_cont(0.5) within group (order by i.valor)::numeric, 0),
             round(percentile_cont(0.25) within group (order by i.valor)::numeric, 0),
             round(percentile_cont(0.75) within group (order by i.valor)::numeric, 0),
             -- valor por m2 so com 5+ imoveis com area
             case when count(*) filter (where i.area_total > 0) >= v_min
               then round((percentile_cont(0.5) within group (order by i.valor / nullif(i.area_total, 0)) filter (where i.area_total > 0))::numeric, 0) end,
             (count(*) filter (where i.area_total > 0))::int
        from public.imoveis i
       where i.status in ('ativo', 'disponivel') and i.valor > 0
         and (p_excluir is null or i.id <> p_excluir)
         and privado.txt_norm(i.cidade) = privado.txt_norm(p_cidade)
         and privado.txt_norm(i.tipo_imovel) = privado.txt_norm(p_tipo_imovel)
         and privado.negocio_norm(i.tipo_negocio) = privado.negocio_norm(p_tipo_negocio)
         and (v_nivel <> 'bairro' or privado.txt_norm(i.bairro) = privado.txt_norm(p_bairro))
         and (v_nivel = 'cidade' or i.quartos between p_quartos - 1 and p_quartos + 1);
      return;
    end if;
  end loop;
  -- poucos dados: so a quantidade do nivel mais amplo tentado
  return query select v_ultimo, v_ultimo_n, null::numeric, null::numeric, null::numeric, null::numeric, 0;
end $$;

-- Demanda: pedidos ativos na cidade para o mesmo negocio e tipo (ou sem tipo), e a faixa do valor
-- maximo que eles aceitam (so com 5+ pedidos com valor). Tambem so agregado.
create function public.mercado_demanda(p_cidade text, p_tipo_imovel text, p_tipo_negocio text, p_valor numeric default null)
returns table (pedidos integer, com_valor integer, valor_max_mediana numeric, valor_max_q1 numeric, valor_max_q3 numeric, cabem_no_valor integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_min constant int := 5; v_n int; v_v int;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  if privado.txt_norm(p_cidade) is null or privado.txt_norm(p_tipo_negocio) is null then
    raise exception 'Informe cidade e negocio.' using errcode = 'P0001';
  end if;
  select count(*), count(*) filter (where s.valor_max > 0)
    into v_n, v_v
    from public.solicitacoes s
   where s.status = 'ativa'
     and privado.txt_norm(s.cidade) = privado.txt_norm(p_cidade)
     and privado.negocio_norm(s.tipo_negocio) = privado.negocio_norm(p_tipo_negocio)
     and (s.tipo_imovel is null or privado.txt_norm(s.tipo_imovel) = privado.txt_norm(p_tipo_imovel));

  if v_v < v_min then
    -- menos de 5: so a quantidade (e "cabem no valor" so aparece com amostra suficiente)
    return query select v_n, v_v, null::numeric, null::numeric, null::numeric, null::integer;
    return;
  end if;
  return query
  select v_n, v_v,
         round(percentile_cont(0.5) within group (order by s.valor_max)::numeric, 0),
         round(percentile_cont(0.25) within group (order by s.valor_max)::numeric, 0),
         round(percentile_cont(0.75) within group (order by s.valor_max)::numeric, 0),
         case when p_valor > 0 then (count(*) filter (where s.valor_max >= p_valor))::int end
    from public.solicitacoes s
   where s.status = 'ativa' and s.valor_max > 0
     and privado.txt_norm(s.cidade) = privado.txt_norm(p_cidade)
     and privado.negocio_norm(s.tipo_negocio) = privado.negocio_norm(p_tipo_negocio)
     and (s.tipo_imovel is null or privado.txt_norm(s.tipo_imovel) = privado.txt_norm(p_tipo_imovel));
end $$;

-- Previsao de caixa: saldo de hoje (todas as contas ativas, ate hoje) + previstos por semana.
-- Semana 0 = previstos vencidos (antes de hoje) que continuam em aberto.
create function public.financeiro_previsao(p_dias integer default 90)
returns table (semana integer, inicio date, fim date, entradas numeric, saidas numeric, saldo_projetado numeric)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_org uuid; v_hoje date := privado.hoje_sp();
  v_dias int := case when p_dias in (30, 60, 90) then p_dias else 90 end;
  v_saldo numeric;
begin
  v_org := privado.org_financeira(false);

  select coalesce(sum(c.saldo_inicial + coalesce((
           select sum((case when l.tipo = 'entrada' then 1 else -1 end) * (case when l.estorno_de is null then 1 else -1 end) * l.valor)
             from public.lancamentos l
            where l.conta_id = c.id and l.status = 'realizado'
              and l.realizado_em >= c.saldo_inicial_em and l.realizado_em <= v_hoje), 0)), 0)
    into v_saldo
    from public.contas_financeiras c
   where c.org_id = v_org and c.ativa and c.saldo_inicial_em <= v_hoje;

  return query
  with semanas as (
    select 0 as s, null::date as ini, (v_hoje - 1) as fim
    union all
    select i, v_hoje + (i - 1) * 7, least(v_hoje + i * 7 - 1, v_hoje + v_dias - 1)
      from generate_series(1, ceil(v_dias / 7.0)::int) i
  ), somas as (
    select sm.s, sm.ini, sm.fim,
           coalesce(sum(l.valor) filter (where l.tipo = 'entrada'), 0)::numeric as e,
           coalesce(sum(l.valor) filter (where l.tipo = 'saida'), 0)::numeric as sd
      from semanas sm
      left join public.lancamentos l
        on l.org_id = v_org and l.status = 'previsto' and l.estorno_de is null
       and l.vencimento <= sm.fim and (sm.ini is null or l.vencimento >= sm.ini)
     group by sm.s, sm.ini, sm.fim
  )
  select so.s, so.ini, so.fim, so.e, so.sd,
         (v_saldo + sum(so.e - so.sd) over (order by so.s))::numeric
    from somas so
   order by so.s;
end $$;

revoke execute on function public.mercado_comparaveis(text, text, text, text, integer, uuid) from public, anon;
revoke execute on function public.mercado_demanda(text, text, text, numeric) from public, anon;
revoke execute on function public.financeiro_previsao(integer) from public, anon;
grant execute on function public.mercado_comparaveis(text, text, text, text, integer, uuid) to authenticated;
grant execute on function public.mercado_demanda(text, text, text, numeric) to authenticated;
grant execute on function public.financeiro_previsao(integer) to authenticated;
