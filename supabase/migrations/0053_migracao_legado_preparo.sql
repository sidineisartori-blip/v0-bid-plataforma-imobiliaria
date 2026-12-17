-- 0053 · Preparo da migração do BID antigo (bid.app.br) — quarentena 'legado'
-- Cópia de migracao/01-preparo-destino.sql, aprovada em 17/12/2026 ("começar a transferência").
-- Aditiva: cria schema legado (sem acesso de anon/authenticated) e colunas jsonb opcionais.

create schema if not exists legado;
revoke all on schema legado from anon, authenticated;   -- dados crus, so service role

-- Copia fiel das tabelas de origem (mesmos nomes e tipos da producao)
create table if not exists legado.property_requests (
  id uuid primary key, name varchar, phone varchar, email varchar, property_type varchar,
  city varchar, purpose varchar, timeline varchar, bedrooms int, garage_spaces int,
  max_value numeric, trade_property boolean, trade_description text, additional_notes text,
  status varchar, created_at timestamp, updated_at timestamp, neighborhood_id uuid,
  last_viewed_at timestamp, view_count int, interested_count int, contact_count int,
  flagged_at timestamp, flagged_reason text, bathrooms int, neighborhoods text[],
  corretor_id uuid, source text, is_locked boolean,
  carregado_em timestamptz default now()
);

create table if not exists legado.property_listings (
  id uuid primary key, owner_name varchar, owner_phone varchar, property_type varchar,
  city varchar, city_custom varchar, type varchar, bedrooms int, bathrooms int, area numeric,
  garage_spaces int, address varchar, price numeric, description text, image_url text,
  active boolean, status varchar, created_at timestamp, updated_at timestamp, image_urls text[],
  neighborhood_id uuid, last_viewed_at timestamp, view_count int, contact_count int,
  inquiry_count int, flagged_at timestamp, flagged_reason text, corretor_id uuid,
  authorization_status varchar, price_rent numeric, latitude float8, longitude float8,
  carregado_em timestamptz default now()
);

create table if not exists legado.properties (
  id uuid primary key, title varchar, description text, price numeric, type varchar,
  bedrooms int, bathrooms int, area numeric, address varchar, city varchar,
  image_url text, active boolean, created_at timestamp, updated_at timestamp,
  carregado_em timestamptz default now()
);

create table if not exists legado.lead_tracking (
  id uuid primary key, request_id uuid, status varchar, follow_up_date timestamp, notes text,
  contact_method varchar, contacted_at timestamp, created_at timestamp, updated_at timestamp,
  carregado_em timestamptz default now()
);

create table if not exists legado.agency_matches (
  id uuid primary key, property_listing_id uuid, buyer_request_id uuid, status varchar,
  notes text, created_at timestamp, updated_at timestamp, corretor_id uuid,
  carregado_em timestamptz default now()
);

create table if not exists legado.lead_assignments (
  id uuid primary key, request_id uuid, from_corretor_id uuid, to_corretor_id uuid,
  reason text, assigned_by text, created_at timestamptz,
  carregado_em timestamptz default now()
);

create table if not exists legado.corretores (
  id uuid primary key, slug text, full_name text, phone text, email text, role text,
  is_active boolean, created_at timestamptz, bio text, city text, creci text, avatar_url text,
  deals_closed int, partnership_score int,
  carregado_em timestamptz default now()
);

-- Mapa explicito origem -> destino (o que a migracao criou, e de onde veio)
create table if not exists legado.mapa (
  origem_tabela text not null,
  origem_id uuid not null,
  destino_tabela text not null,
  destino_id uuid not null,
  acao text not null check (acao in ('criado', 'ja_existia', 'ignorado_duplicata')),
  observacao text,
  migrado_em timestamptz not null default now(),
  primary key (origem_tabela, origem_id)
);

-- Corretores: o Sidinei tem IDs diferentes nos dois bancos (mesmo e-mail).
-- Mapa por e-mail; quem nao existe no novo fica sem correspondencia (null).
create or replace view legado.mapa_corretores as
select o.id as id_antigo, n.id as id_novo, o.email
from legado.corretores o
left join public.corretores n on lower(n.email) = lower(o.email);

-- Campos sem coluna correspondente nao sao descartados: vao para "legado"
alter table public.solicitacoes add column if not exists legado jsonb;
alter table public.imoveis      add column if not exists legado jsonb;
comment on column public.solicitacoes.legado is 'Dados originais do BID antigo sem coluna equivalente (migracao 2026-12).';
comment on column public.imoveis.legado      is 'Dados originais do BID antigo sem coluna equivalente (migracao 2026-12).';

-- Segurança extra: RLS ligado e sem políticas (só service role lê)
alter table legado.property_requests enable row level security;
alter table legado.property_listings enable row level security;
alter table legado.properties enable row level security;
alter table legado.lead_tracking enable row level security;
alter table legado.agency_matches enable row level security;
alter table legado.lead_assignments enable row level security;
alter table legado.corretores enable row level security;
alter table legado.mapa enable row level security;
revoke all on all tables in schema legado from anon, authenticated;
