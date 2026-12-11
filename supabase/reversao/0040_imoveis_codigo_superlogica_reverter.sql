-- Reverte 0040 (apaga os campos importados da Superlógica). Rodar antes a reversão dos dados, se houver.
drop index if exists public.imoveis_corretor_codigo_uniq;
alter table public.imoveis
  drop column if exists codigo, drop column if exists id_externo, drop column if exists origem_externa,
  drop column if exists area_util, drop column if exists suites, drop column if exists video_url,
  drop column if exists valor_condominio, drop column if exists valor_iptu, drop column if exists iptu_numero;
