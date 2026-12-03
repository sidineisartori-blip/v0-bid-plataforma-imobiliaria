-- 0018 — Limite de cadastro do plano (RSK-14): imoveis ativos e pedidos ativos
--
-- Usa os limites que ja existiam em planos (limite_imoveis, limite_solicitacoes;
-- -1 = sem limite). Trava SO o que o proprio corretor faz logado (auth.uid()
-- presente): cadastrar ou voltar a ativar (reativar lead perdido, reativar
-- imovel pausado). A plataforma (service role) continua distribuindo leads e
-- ativando imoveis autorizados pelo proprietario; leads distribuidos (pagina
-- publica, organico, landing) nao contam no limite de pedidos.
--
-- Ninguem perde nada: quem ja esta acima do limite mantem tudo ativo, so nao
-- cadastra/reativa outro ate ficar abaixo do limite ou evoluir o plano.
-- So aditivo: funcoes e 2 gatilhos.

create or replace function privado.limite_plano(p_corretor uuid, p_tipo text)
returns integer language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select case p_tipo when 'leads_por_imovel' then p.limite_leads_por_imovel
                        when 'parcerias_por_lead' then p.limite_parcerias_por_lead
                        when 'imoveis' then p.limite_imoveis
                        when 'solicitacoes' then p.limite_solicitacoes end
       from public.corretores c join public.planos p on p.id = c.plano
      where c.id = p_corretor),
    (select case p_tipo when 'leads_por_imovel' then p.limite_leads_por_imovel
                        when 'parcerias_por_lead' then p.limite_parcerias_por_lead
                        when 'imoveis' then p.limite_imoveis
                        when 'solicitacoes' then p.limite_solicitacoes end
       from public.planos p where p.id = 'free'),
    -1)
$$;

create or replace function privado.imovel_conta_no_plano(p_status text)
returns boolean language sql immutable set search_path = ''
as $$ select coalesce(p_status, 'aguardando_assinatura') in ('aguardando_assinatura', 'ativo', 'disponivel') $$;

create or replace function privado.pedido_conta_no_plano(p_status text, p_source text)
returns boolean language sql immutable set search_path = ''
as $$ select coalesce(p_status, 'ativa') = 'ativa'
         and coalesce(p_source, 'plataforma') not in ('slug', 'organico', 'landing_page') $$;

create or replace function privado.tg_limite_plano_imoveis()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  lim integer;
  qtd integer;
begin
  if (select auth.uid()) is null or new.corretor_id is null
     or not privado.imovel_conta_no_plano(new.status) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    -- upsert de um imovel que ja existe (edicao): quem decide e o gatilho de UPDATE
    if exists (select 1 from public.imoveis where id = new.id) then return new; end if;
  elsif privado.imovel_conta_no_plano(old.status) and old.corretor_id is not distinct from new.corretor_id then
    return new; -- ja contava: edicao comum
  end if;
  lim := privado.limite_plano(new.corretor_id, 'imoveis');
  if lim < 0 then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('bid_imoveis_' || new.corretor_id::text, 0));
  select count(*) into qtd from public.imoveis
   where corretor_id = new.corretor_id and id is distinct from new.id
     and privado.imovel_conta_no_plano(status);
  if qtd >= lim then
    raise exception 'BID_LIMITE_PLANO_IMOVEIS'
      using errcode = 'P0001',
            hint = 'Voce atingiu o numero de imoveis ativos do seu plano. Evolua o plano para cadastrar mais.';
  end if;
  return new;
end $$;

create or replace function privado.tg_limite_plano_solicitacoes()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  lim integer;
  qtd integer;
begin
  if (select auth.uid()) is null or new.corretor_id is null
     or not privado.pedido_conta_no_plano(new.status, new.source) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if exists (select 1 from public.solicitacoes where id = new.id) then return new; end if;
  elsif privado.pedido_conta_no_plano(old.status, old.source) and old.corretor_id is not distinct from new.corretor_id then
    return new;
  end if;
  lim := privado.limite_plano(new.corretor_id, 'solicitacoes');
  if lim < 0 then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('bid_pedidos_' || new.corretor_id::text, 0));
  select count(*) into qtd from public.solicitacoes
   where corretor_id = new.corretor_id and id is distinct from new.id
     and privado.pedido_conta_no_plano(status, source);
  if qtd >= lim then
    raise exception 'BID_LIMITE_PLANO_PEDIDOS'
      using errcode = 'P0001',
            hint = 'Voce atingiu o numero de pedidos ativos do seu plano. Evolua o plano para cadastrar mais.';
  end if;
  return new;
end $$;

revoke execute on function privado.imovel_conta_no_plano(text) from public, anon;
revoke execute on function privado.pedido_conta_no_plano(text, text) from public, anon;
revoke execute on function privado.tg_limite_plano_imoveis() from public, anon, authenticated;
revoke execute on function privado.tg_limite_plano_solicitacoes() from public, anon, authenticated;

create trigger trg_imoveis_limite_plano
  before insert or update of status, corretor_id on public.imoveis
  for each row execute function privado.tg_limite_plano_imoveis();

create trigger trg_solicitacoes_limite_plano
  before insert or update of status, corretor_id, source on public.solicitacoes
  for each row execute function privado.tg_limite_plano_solicitacoes();
