-- 0050 — Logo da imobiliária no site (W2). Aditiva: 3 colunas opcionais em corretores
-- e uma função pública de leitura. Nenhuma coluna, política ou função existente muda.

alter table public.corretores
  add column if not exists site_logo_url text,         -- logo para fundo claro (cabeçalho)
  add column if not exists site_logo_escuro_url text,  -- logo para fundo escuro (rodapé)
  add column if not exists site_icone_url text;        -- símbolo (ícone da aba)

create or replace function public.site_marca(p_slug text)
returns table (logo_url text, logo_escuro_url text, icone_url text)
language sql stable security definer set search_path = '' as $$
  select c.site_logo_url, c.site_logo_escuro_url, c.site_icone_url
  from public.corretores c
  where c.slug = p_slug and c.is_active and c.site_ativo
$$;
revoke all on function public.site_marca(text) from public;
grant execute on function public.site_marca(text) to anon, authenticated;
