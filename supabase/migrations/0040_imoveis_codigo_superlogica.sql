-- 0040 — Campos para importar o catálogo da Superlógica (piloto Sartori, autorizado em 11/12/2026). Aditiva.
alter table public.imoveis
  add column if not exists codigo text,            -- código legível (ex.: CA0014_SSDF), usado na URL do imóvel
  add column if not exists id_externo text,        -- ID no sistema de origem
  add column if not exists origem_externa text,    -- 'superlogica'
  add column if not exists area_util numeric,
  add column if not exists suites integer,
  add column if not exists video_url text,
  add column if not exists valor_condominio numeric,
  add column if not exists valor_iptu numeric,
  add column if not exists iptu_numero text;

create unique index if not exists imoveis_corretor_codigo_uniq
  on public.imoveis (corretor_id, codigo) where codigo is not null;

comment on column public.imoveis.codigo is 'Código legível do imóvel; preserva o código da Superlógica para manter as URLs indexadas';
