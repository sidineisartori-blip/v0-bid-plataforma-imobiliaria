-- Reverte 0047: remove as funções de leitura do novo site.
drop function if exists public.site_imovel(text, text);
drop function if exists public.site_catalogo(text);
drop function if exists public.site_info(text);
