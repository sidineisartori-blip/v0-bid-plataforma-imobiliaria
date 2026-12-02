-- 0003 — Organizacoes e membros (Fase 1, Etapa 3). So aditiva.
--
-- * organizacoes + membros, com RLS: o usuario so le a(s) propria(s) organizacao(oes)
--   e os membros dela. Escrita so pela service role nesta etapa (nao ha tela de
--   gestao de membros ainda; politicas de escrita entram junto com ela).
-- * minhas_orgs() e meu_papel(org): base das politicas por organizacao (Etapa 5).
--   pode_ver_tudo() fica para a Etapa 5, porque o ajuste 13.1 mudou a regra do
--   papel "financeiro" (so ERP).
-- * Gatilho em corretores: todo corretor novo ganha a organizacao individual e
--   entra como "dono" (vale para qualquer caminho de cadastro).
-- * Backfill: 1 organizacao por corretor existente.
-- * Correcao: handle_new_user_onboarding gravava colunas inexistentes
--   (estado_creci, tipo, cidade, nome_imobiliaria, matching_ativo) e derrubava
--   todo cadastro feito pela tela /cadastro. Agora grava as colunas reais, com o
--   mesmo mapeamento da rota /api/auth/onboarding.
-- Reversao: supabase/reversao/0003_organizacoes_membros.sql

create table public.organizacoes (
  id          uuid primary key default gen_random_uuid(),
  tipo        text not null default 'autonomo' check (tipo in ('autonomo', 'imobiliaria')),
  nome        text not null,
  slug        text unique,
  documento   text,
  criada_por  uuid references public.corretores(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.membros (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizacoes(id) on delete cascade,
  usuario_id  uuid not null references public.corretores(id) on delete cascade,
  papel       text not null check (papel in ('dono', 'gestor', 'corretor', 'financeiro', 'assistente')),
  status      text not null default 'ativo' check (status in ('ativo', 'convidado', 'suspenso')),
  unidade_id  uuid,  -- reservado (filial/equipe, Fase 3)
  created_at  timestamptz not null default now(),
  unique (org_id, usuario_id)
);

create index membros_usuario_ativo_idx on public.membros (usuario_id, org_id) where status = 'ativo';
create index organizacoes_criada_por_idx on public.organizacoes (criada_por);

create trigger set_organizacoes_updated_at before update on public.organizacoes
  for each row execute function public.set_updated_at();

-- Funcoes de apoio as politicas (security definer evita recursao de RLS em membros)
create function public.minhas_orgs() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.org_id from public.membros m
  where m.usuario_id = (select auth.uid()) and m.status = 'ativo'
$$;

create function public.meu_papel(p_org uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.papel from public.membros m
  where m.org_id = p_org and m.usuario_id = (select auth.uid()) and m.status = 'ativo'
  limit 1
$$;

revoke execute on function public.minhas_orgs(), public.meu_papel(uuid) from public, anon;
grant execute on function public.minhas_orgs(), public.meu_papel(uuid) to authenticated, service_role;

alter table public.organizacoes enable row level security;
alter table public.membros enable row level security;

create policy organizacoes_select_membro on public.organizacoes
  for select to authenticated
  using (id in (select public.minhas_orgs()));

create policy membros_select_mesma_org on public.membros
  for select to authenticated
  using (org_id in (select public.minhas_orgs()));

-- Organizacao individual para cada corretor novo
create function public.criar_org_do_corretor() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  if exists (select 1 from public.membros where usuario_id = new.id) then
    return new;
  end if;
  insert into public.organizacoes (tipo, nome, criada_por)
  values (
    case when coalesce(new.imobiliaria_nome, '') <> '' then 'imobiliaria' else 'autonomo' end,
    coalesce(nullif(new.imobiliaria_nome, ''), new.full_name),
    new.id
  )
  returning id into v_org;
  insert into public.membros (org_id, usuario_id, papel) values (v_org, new.id, 'dono');
  return new;
exception when others then
  -- nunca derruba o cadastro; o backfill desta migracao e idempotente e pode ser rodado de novo
  raise warning 'criar_org_do_corretor falhou para %: %', new.id, sqlerrm;
  return new;
end $$;

create trigger trg_corretores_cria_org after insert on public.corretores
  for each row execute function public.criar_org_do_corretor();

revoke execute on function public.criar_org_do_corretor() from public, anon, authenticated;

-- Backfill (idempotente): uma organizacao por corretor que ainda nao tem
insert into public.organizacoes (tipo, nome, criada_por, created_at)
select case when coalesce(c.imobiliaria_nome, '') <> '' then 'imobiliaria' else 'autonomo' end,
       coalesce(nullif(c.imobiliaria_nome, ''), c.full_name), c.id, coalesce(c.created_at, now())
from public.corretores c
where not exists (select 1 from public.membros m where m.usuario_id = c.id);

insert into public.membros (org_id, usuario_id, papel, created_at)
select o.id, o.criada_por, 'dono', o.created_at
from public.organizacoes o
where o.criada_por is not null
  and not exists (select 1 from public.membros m where m.org_id = o.id);

-- Correcao do gatilho de cadastro (colunas reais de corretores)
create or replace function public.handle_new_user_onboarding() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_slug text;
begin
  if new.raw_user_meta_data->>'creci' is null then
    return new;
  end if;
  if exists (select 1 from public.corretores where id = new.id) then
    return new;
  end if;
  v_slug := coalesce(nullif(new.raw_user_meta_data->>'slug', ''), new.id::text);
  insert into public.corretores (
    id, full_name, email, phone, creci, creci_estado, creci_tipo, creci_status,
    city, imobiliaria_nome, slug, plano, is_active
  ) values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.email,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'creci',
    new.raw_user_meta_data->>'estado_creci',
    coalesce(new.raw_user_meta_data->>'tipo', 'PF'),
    'pendente',
    new.raw_user_meta_data->>'cidade',
    nullif(new.raw_user_meta_data->>'nome_imobiliaria', ''),
    v_slug,
    'free',
    true
  ) on conflict (id) do nothing;
  return new;
end $$;

revoke execute on function public.handle_new_user_onboarding() from public, anon, authenticated;
