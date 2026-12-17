-- Reverte 0051: remove os links de acesso da área do cliente (os pedidos não são tocados).
drop table if exists public.cliente_acessos;
