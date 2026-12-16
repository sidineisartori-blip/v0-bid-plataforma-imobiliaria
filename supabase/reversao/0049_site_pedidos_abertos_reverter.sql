-- Reverte 0049: remove a função de pedidos em aberto do site.
drop function if exists public.site_pedidos_abertos(text);
