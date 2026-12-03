-- 0017 — Limite do plano nos matches (RSK-14 / IMP-10, regra do usuario em 03/12)
--
-- (a) Cada imovel recebe no maximo N leads de outros corretores (matches de
--     parceria), contados por ordem de chegada e para sempre: se nenhum fechar,
--     so evoluindo o plano. Os matches alem do limite continuam sendo gravados
--     (o algoritmo de matching nao muda), mas ficam BLOQUEADOS para o dono do
--     imovel: ele ve que chegou um lead e nao consegue aceitar ate evoluir.
-- (b) Cada lead (solicitacao) pode tentar parceria com no maximo M imoveis
--     (aceites do lado do lead), para sempre.
--
-- Limites na tabela planos (-1 = sem limite). Conta so o que acontecer a partir
-- de 03/12/2026 00:00 (Brasilia): quem ja tinha matches nao e bloqueado de
-- surpresa. Match interno (mesmo corretor nos dois lados) nao conta nem trava.
-- Ao evoluir o plano o limite novo vale na hora (o bloqueio e calculado).
--
-- So aditivo: 2 colunas, funcoes, 2 campos calculados, 1 gatilho.

alter table public.planos
  add column if not exists limite_leads_por_imovel integer not null default -1
    check (limite_leads_por_imovel >= -1),
  add column if not exists limite_parcerias_por_lead integer not null default -1
    check (limite_parcerias_por_lead >= -1);

update public.planos set limite_leads_por_imovel = 2, limite_parcerias_por_lead = 1 where id = 'free';
update public.planos set limite_leads_por_imovel = 5, limite_parcerias_por_lead = 3 where id = 'pro';

create or replace function privado.inicio_limite_plano()
returns timestamptz language sql immutable set search_path = ''
as $$ select '2026-12-03 00:00:00-03'::timestamptz $$;

-- Limite do plano atual do corretor; plano ausente ou desconhecido = free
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

-- (a) O match esta alem do limite de leads do imovel?
create or replace function privado.lead_bloqueado_plano(p_match uuid)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare
  m public.matches%rowtype;
  lim integer;
  antes integer;
begin
  select * into m from public.matches where id = p_match;
  if not found or not coalesce(m.is_partnership, false)
     or m.created_at < privado.inicio_limite_plano() then
    return false;
  end if;
  lim := privado.limite_plano(m.property_corretor_id, 'leads_por_imovel');
  if lim < 0 then return false; end if;
  select count(*) into antes from public.matches x
   where x.imovel_id = m.imovel_id
     and coalesce(x.is_partnership, false)
     and x.created_at >= privado.inicio_limite_plano()
     and (x.created_at, x.id) < (m.created_at, m.id);
  return antes >= lim;
end $$;

-- (b) Tentativas de parceria ja feitas pelo lead (aceites do lado do lead)
create or replace function privado.tentativas_parceria_lead(p_solicitacao uuid, p_exceto uuid)
returns integer language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.matches x
   where x.solicitacao_id = p_solicitacao
     and x.id is distinct from p_exceto
     and coalesce(x.is_partnership, false)
     and x.aceite_solicitacao_em >= privado.inicio_limite_plano()
$$;

create or replace function privado.tentativas_esgotadas_plano(p_match uuid)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
declare
  m public.matches%rowtype;
  lim integer;
begin
  select * into m from public.matches where id = p_match;
  if not found or not coalesce(m.is_partnership, false) or m.aceite_solicitacao_em is not null then
    return false;
  end if;
  lim := privado.limite_plano(m.request_corretor_id, 'parcerias_por_lead');
  if lim < 0 then return false; end if;
  return privado.tentativas_parceria_lead(m.solicitacao_id, m.id) >= lim;
end $$;

revoke execute on function privado.inicio_limite_plano() from public, anon;
revoke execute on function privado.limite_plano(uuid, text) from public, anon;
revoke execute on function privado.lead_bloqueado_plano(uuid) from public, anon;
revoke execute on function privado.tentativas_parceria_lead(uuid, uuid) from public, anon, authenticated;
revoke execute on function privado.tentativas_esgotadas_plano(uuid) from public, anon;
grant execute on function privado.inicio_limite_plano() to authenticated;
grant execute on function privado.limite_plano(uuid, text) to authenticated;
grant execute on function privado.lead_bloqueado_plano(uuid) to authenticated;
grant execute on function privado.tentativas_esgotadas_plano(uuid) to authenticated;

-- Campos calculados para a API (select 'lead_bloqueado_plano, tentativas_esgotadas_plano').
-- Invoker: so quem enxerga a linha do match pela RLS chega a chamar.
create or replace function public.lead_bloqueado_plano(m public.matches)
returns boolean language sql stable set search_path = ''
as $$ select privado.lead_bloqueado_plano(m.id) $$;

create or replace function public.tentativas_esgotadas_plano(m public.matches)
returns boolean language sql stable set search_path = ''
as $$ select privado.tentativas_esgotadas_plano(m.id) $$;

revoke execute on function public.lead_bloqueado_plano(public.matches) from public, anon;
revoke execute on function public.tentativas_esgotadas_plano(public.matches) from public, anon;
grant execute on function public.lead_bloqueado_plano(public.matches) to authenticated, service_role;
grant execute on function public.tentativas_esgotadas_plano(public.matches) to authenticated, service_role;

-- Trava no banco: vale para qualquer caminho (rota, service role, PostgREST)
create or replace function privado.tg_limite_plano_aceite()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  lim integer;
begin
  if not coalesce(new.is_partnership, false) then
    return new;
  end if;
  if old.aceite_imovel_em is null and new.aceite_imovel_em is not null
     and privado.lead_bloqueado_plano(new.id) then
    raise exception 'BID_LIMITE_PLANO_IMOVEL'
      using errcode = 'P0001',
            hint = 'O imovel ja recebeu o numero de leads do plano. Evolua o plano para aceitar este lead.';
  end if;
  if old.aceite_solicitacao_em is null and new.aceite_solicitacao_em is not null then
    lim := privado.limite_plano(new.request_corretor_id, 'parcerias_por_lead');
    if lim >= 0 then
      -- serializa aceites simultaneos do mesmo lead
      perform pg_advisory_xact_lock(hashtextextended('bid_lead_' || new.solicitacao_id::text, 0));
      if privado.tentativas_parceria_lead(new.solicitacao_id, new.id) >= lim then
        raise exception 'BID_LIMITE_PLANO_LEAD'
          using errcode = 'P0001',
                hint = 'Este lead ja tentou parceria com o numero de imoveis do plano. Evolua o plano para oferecer outro imovel.';
      end if;
    end if;
  end if;
  return new;
end $$;

revoke execute on function privado.tg_limite_plano_aceite() from public, anon, authenticated;

create trigger trg_matches_limite_plano
  before update of aceite_imovel_em, aceite_solicitacao_em on public.matches
  for each row execute function privado.tg_limite_plano_aceite();
