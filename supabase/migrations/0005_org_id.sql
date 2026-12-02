-- 0005 — org_id nas tabelas de negocio (Fase 1, Etapa 4). So aditiva.
--
-- Grupo A (21 tabelas com corretor_id): coluna org_id -> organizacoes, indice,
-- backfill pela organizacao do corretor e gatilho privado.tg_org_responsavel:
--   * INSERT sem org_id: preenche pela organizacao do corretor (o codigo atual,
--     que grava so corretor_id, continua funcionando sem mudanca);
--   * usuario logado (authenticated/anon): org_id e IMUTAVEL; trocar o responsavel
--     so dono/gestor; o responsavel precisa ser membro ativo da organizacao;
--   * plataforma (service role, crons, gatilhos do banco): quando a redistribuicao
--     de leads troca corretor_id, org_id acompanha o novo responsavel (ou fica
--     nulo, se o registro voltou para a plataforma sem corretor). Trocar so o
--     org_id, sem trocar o responsavel, e bloqueado para todos.
--   * check: com responsavel, org_id e obrigatorio.
-- Grupo C: matches (org_imovel_id, org_solicitacao_id) e parcerias
--   (org_proponente_id, org_receptor_id), sempre derivados dos corretores.
-- Nenhuma politica RLS muda nesta etapa.
-- Reversao: supabase/reversao/0005_org_id.sql

-- Funcoes de apoio (fora da API)
create function privado.org_do_corretor(p_usuario uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid[];
begin
  if p_usuario is null then return null; end if;
  select array_agg(m.org_id) into v from public.membros m
  where m.usuario_id = p_usuario and m.status = 'ativo';
  if v is null then return null; end if;
  if array_length(v, 1) > 1 then
    raise exception 'Corretor % pertence a mais de uma organizacao: informe org_id.', p_usuario
      using errcode = 'P0001';
  end if;
  return v[1];
end $$;

create function privado.eh_membro_ativo(p_org uuid, p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros m
                 where m.org_id = p_org and m.usuario_id = p_usuario and m.status = 'ativo')
$$;

revoke execute on function privado.org_do_corretor(uuid), privado.eh_membro_ativo(uuid, uuid) from public;
grant usage on schema privado to anon;
grant execute on function privado.org_do_corretor(uuid), privado.eh_membro_ativo(uuid, uuid)
  to anon, authenticated, service_role;

-- Gatilho do grupo A (security invoker: precisa saber QUEM esta gravando)
create function privado.tg_org_responsavel() returns trigger
language plpgsql set search_path = '' as $$
declare v_plataforma boolean := current_user not in ('authenticated', 'anon');
begin
  if tg_op = 'INSERT' then
    if new.org_id is null then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    end if;
  elsif v_plataforma then
    if new.corretor_id is distinct from old.corretor_id then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    elsif old.org_id is not null and new.org_id is distinct from old.org_id then
      raise exception 'org_id e imutavel (registro %).', old.id using errcode = 'P0001';
    elsif new.org_id is null then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    end if;
  else
    if old.org_id is not null and new.org_id is distinct from old.org_id then
      raise exception 'org_id e imutavel.' using errcode = '42501';
    end if;
    if new.org_id is null then
      new.org_id := privado.org_do_corretor(new.corretor_id);
    end if;
    if new.corretor_id is distinct from old.corretor_id and new.org_id is not null
       and coalesce(privado.meu_papel(new.org_id), '') not in ('dono', 'gestor') then
      raise exception 'Somente dono ou gestor pode trocar o responsavel.' using errcode = '42501';
    end if;
  end if;

  if new.org_id is not null and new.corretor_id is not null
     and not privado.eh_membro_ativo(new.org_id, new.corretor_id) then
    raise exception 'Responsavel % nao e membro ativo da organizacao %.', new.corretor_id, new.org_id
      using errcode = '42501';
  end if;
  return new;
end $$;

-- Gatilhos do grupo C
create function privado.tg_orgs_match() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.org_imovel_id := privado.org_do_corretor(new.property_corretor_id);
  new.org_solicitacao_id := privado.org_do_corretor(new.request_corretor_id);
  return new;
end $$;

create function privado.tg_orgs_parceria() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.org_proponente_id := privado.org_do_corretor(new.corretor_proponente_id);
  new.org_receptor_id := privado.org_do_corretor(new.corretor_receptor_id);
  return new;
end $$;

revoke execute on function privado.tg_org_responsavel(), privado.tg_orgs_match(), privado.tg_orgs_parceria()
  from public, anon, authenticated;

-- Grupo A: coluna, FK, indice, backfill, gatilho, check
-- (gatilhos de updated_at desligados so durante o backfill, para nao mexer nas datas)
alter table public.contratos disable trigger trg_contratos_updated_at;
alter table public.repasses disable trigger trg_repasses_updated_at;

do $$
declare t text;
begin
  foreach t in array array[
    'imoveis','solicitacoes','contratos','contrato_parcelas','contrato_encargos','contrato_reajustes',
    'venda_planos','repasses','lancamentos','chamados','vistorias','fichas_cadastrais','follow_ups',
    'notificacoes','negociacoes','hub_canais','bid_opcoes','assinaturas','pagamentos',
    'avaliacoes_cliente','corretor_strikes']
  loop
    execute format('alter table public.%I add column org_id uuid references public.organizacoes(id)', t);
    execute format('create index %I on public.%I (org_id)', t || '_org_id_idx', t);
    execute format('update public.%I set org_id = privado.org_do_corretor(corretor_id) where corretor_id is not null', t);
    execute format('create trigger %I before insert or update of org_id, corretor_id on public.%I '
                   'for each row execute function privado.tg_org_responsavel()', 'trg_' || t || '_org', t);
    execute format('alter table public.%I add constraint %I check (corretor_id is null or org_id is not null)',
                   t, t || '_org_id_com_responsavel');
  end loop;
end $$;

alter table public.contratos enable trigger trg_contratos_updated_at;
alter table public.repasses enable trigger trg_repasses_updated_at;

-- Grupo C
alter table public.matches
  add column org_imovel_id uuid references public.organizacoes(id),
  add column org_solicitacao_id uuid references public.organizacoes(id);
create index matches_org_imovel_id_idx on public.matches (org_imovel_id);
create index matches_org_solicitacao_id_idx on public.matches (org_solicitacao_id);
update public.matches set org_imovel_id = privado.org_do_corretor(property_corretor_id),
                          org_solicitacao_id = privado.org_do_corretor(request_corretor_id);
create trigger trg_matches_orgs
  before insert or update of imovel_id, solicitacao_id, property_corretor_id, request_corretor_id
  on public.matches for each row execute function privado.tg_orgs_match();

alter table public.parcerias
  add column org_proponente_id uuid references public.organizacoes(id),
  add column org_receptor_id uuid references public.organizacoes(id);
create index parcerias_org_proponente_id_idx on public.parcerias (org_proponente_id);
create index parcerias_org_receptor_id_idx on public.parcerias (org_receptor_id);
update public.parcerias set org_proponente_id = privado.org_do_corretor(corretor_proponente_id),
                            org_receptor_id = privado.org_do_corretor(corretor_receptor_id);
create trigger trg_parcerias_orgs
  before insert or update of corretor_proponente_id, corretor_receptor_id
  on public.parcerias for each row execute function privado.tg_orgs_parceria();
