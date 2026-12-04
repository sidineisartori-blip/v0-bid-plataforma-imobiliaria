-- 0029 — Fase 3, Etapa 6: painel do gestor (FASE-3-PLANO 1.5)
--
-- `public.painel_equipe(p_mes)`: numeros da equipe no mes para dono e gestor.
-- * SECURITY INVOKER: roda com as permissoes de quem chama, entao a RLS de
--   negociacoes, visitas, propostas e comissoes decide o que entra (o plano
--   falava em views com security_invoker; a funcao faz o mesmo e ainda recusa
--   quem nao e dono/gestor, em vez de devolver "so o que ele ve").
-- * So linhas da propria organizacao (org_id): visitas e propostas que o gestor
--   ve por ser parte de uma parceria de outra imobiliaria ficam de fora.
-- * Mes no fuso de Sao Paulo. Devolve ids; os nomes vem do servidor.
-- Nenhuma tabela nova, nenhum dado muda. Reversao: supabase/reversao/0029_painel_gestor.sql

create function public.painel_equipe(p_mes date) returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_org uuid;
  v_ini timestamptz;
  v_fim timestamptz;
begin
  select m.org_id into v_org from public.membros m where m.usuario_id = auth.uid() and m.status = 'ativo';
  if v_org is null or not privado.tenho_papel(v_org, '{dono,gestor}') then
    raise exception 'Somente o dono ou o gestor ve o painel da equipe.' using errcode = '42501';
  end if;
  v_ini := (date_trunc('month', p_mes)::date)::timestamp at time zone 'America/Sao_Paulo';
  v_fim := ((date_trunc('month', p_mes) + interval '1 month')::date)::timestamp at time zone 'America/Sao_Paulo';

  return jsonb_build_object(
    'org_id', v_org,
    'inicio', v_ini,
    'fim', v_fim,
    'membros', coalesce((
      select jsonb_agg(jsonb_build_object('usuario_id', m.usuario_id, 'papel', m.papel) order by m.created_at)
      from public.membros m where m.org_id = v_org and m.status = 'ativo'), '[]'::jsonb),
    -- Funil: negocios abertos hoje, por etapa (a etapa e normalizada na tela)
    'funil', coalesce((
      select jsonb_agg(jsonb_build_object('corretor_id', x.corretor_id, 'coluna', x.coluna, 'total', x.total))
      from (select n.corretor_id, n.coluna, count(*) as total from public.negociacoes n
            where n.org_id = v_org group by 1, 2) x), '[]'::jsonb),
    -- Negocios fechados no mes = comissoes geradas no mes (uma por negocio e organizacao)
    'fechados', coalesce((
      select jsonb_agg(jsonb_build_object('corretor_id', x.vendedor_id, 'total', x.total))
      from (select c.vendedor_id, count(*) as total from public.comissoes c
            where c.org_id = v_org and c.status <> 'cancelada' and c.created_at >= v_ini and c.created_at < v_fim
            group by 1) x), '[]'::jsonb),
    'comissoes', coalesce((
      select jsonb_agg(jsonb_build_object('corretor_id', x.vendedor_id, 'prevista', x.prevista, 'paga', x.paga, 'pendentes', x.pendentes))
      from (select c.vendedor_id,
                   coalesce(sum(c.valor_lado) filter (where c.status in ('prevista', 'conferida') and c.created_at >= v_ini and c.created_at < v_fim), 0) as prevista,
                   coalesce(sum(c.valor_lado) filter (where c.status = 'paga' and c.paga_em >= v_ini and c.paga_em < v_fim), 0) as paga,
                   count(*) filter (where c.status = 'prevista' and c.pendencia is not null) as pendentes
            from public.comissoes c where c.org_id = v_org group by 1) x), '[]'::jsonb),
    'imobiliaria_paga', coalesce((
      select sum(p.valor) from public.comissoes_partes p join public.comissoes c on c.id = p.comissao_id
      where c.org_id = v_org and p.papel = 'imobiliaria' and c.status = 'paga' and c.paga_em >= v_ini and c.paga_em < v_fim), 0),
    'visitas', coalesce((
      select jsonb_agg(jsonb_build_object('corretor_id', x.corretor_id, 'total', x.total, 'realizadas', x.realizadas))
      from (select v.corretor_id, count(*) filter (where v.status <> 'cancelada') as total,
                   count(*) filter (where v.status = 'realizada') as realizadas
            from public.visitas v
            where v.org_id = v_org and v.agendada_para >= v_ini and v.agendada_para < v_fim group by 1) x), '[]'::jsonb),
    'propostas', coalesce((
      select jsonb_agg(jsonb_build_object('corretor_id', x.corretor_id, 'total', x.total, 'aceitas', x.aceitas))
      from (select p.corretor_id, count(*) as total, count(*) filter (where p.status = 'aceita') as aceitas
            from public.propostas p
            where p.org_id = v_org and p.created_at >= v_ini and p.created_at < v_fim group by 1) x), '[]'::jsonb)
  );
end $$;
revoke execute on function public.painel_equipe(date) from public, anon;
grant execute on function public.painel_equipe(date) to authenticated;
