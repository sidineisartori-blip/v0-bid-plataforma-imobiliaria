-- Reverte 0050: remove a função e as 3 colunas de logo do site.
drop function if exists public.site_marca(text);
alter table public.corretores
  drop column if exists site_icone_url,
  drop column if exists site_logo_escuro_url,
  drop column if exists site_logo_url;
