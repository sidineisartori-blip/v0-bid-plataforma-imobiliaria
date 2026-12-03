-- Reversao da 0018 (limite de cadastro). Nao mexe em dados.
drop trigger if exists trg_imoveis_limite_plano on public.imoveis;
drop trigger if exists trg_solicitacoes_limite_plano on public.solicitacoes;
drop function if exists privado.tg_limite_plano_imoveis();
drop function if exists privado.tg_limite_plano_solicitacoes();
drop function if exists privado.imovel_conta_no_plano(text);
drop function if exists privado.pedido_conta_no_plano(text, text);
-- volta privado.limite_plano ao texto da 0017 (sem 'imoveis'/'solicitacoes')
create or replace function privado.limite_plano(p_corretor uuid, p_tipo text)
returns integer language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select case p_tipo when 'leads_por_imovel' then p.limite_leads_por_imovel
                        when 'parcerias_por_lead' then p.limite_parcerias_por_lead end
       from public.corretores c join public.planos p on p.id = c.plano
      where c.id = p_corretor),
    (select case p_tipo when 'leads_por_imovel' then p.limite_leads_por_imovel
                        when 'parcerias_por_lead' then p.limite_parcerias_por_lead end
       from public.planos p where p.id = 'free'),
    -1)
$$;
