-- 0054 — Site institucional do BID (bid.app.br): corretores credenciados e imóveis de quem participa.
-- Aditiva. Mesmo princípio da 0047: o visitante não lê tabelas; funções devolvem só colunas de vitrine.
-- Credenciado = corretor ativo, com site ativo, CRECI validado no credenciamento (creci_status = 'ativo')
-- e pelo menos 1 imóvel publicado no site (evita contas de teste vazias).

create or replace function public.bid_credenciados()
returns table (slug text, nome text, corretor text, creci text, creci_estado text, cidade text,
               avatar_url text, logo_url text, imoveis integer)
language sql stable security definer set search_path = '' as $$
  select c.slug, coalesce(nullif(c.imobiliaria_nome, ''), c.full_name), c.full_name, c.creci, c.creci_estado, c.city,
         c.avatar_url, c.site_logo_url, q.n::integer
  from public.corretores c
  join lateral (
    select count(*) n from public.imoveis i
    where i.corretor_id = c.id and i.status in ('ativo', 'disponivel') and i.publico_no_site
  ) q on true
  where c.role = 'corretor' and c.is_active and c.site_ativo and c.creci_status = 'ativo'
    and c.slug is not null and q.n > 0
  order by q.n desc, 2
$$;

create or replace function public.bid_vitrine()
returns table (id uuid, codigo text, titulo text, tipo_imovel text, tipo_negocio text, valor numeric,
               valor_aluguel numeric, valor_condominio numeric, cidade text, estado text, bairro text,
               quartos integer, suites integer, banheiros integer, vagas integer, area_total numeric,
               area_util numeric, image_urls text[], lancamento boolean, criado_em timestamptz,
               corretor_slug text, corretor_nome text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.codigo, i.titulo, i.tipo_imovel, i.tipo_negocio, i.valor::numeric, i.valor_aluguel::numeric,
         i.valor_condominio, i.cidade, coalesce(i.estado, 'PR'), i.bairro, i.quartos, i.suites, i.banheiros, i.vagas,
         i.area_total::numeric, i.area_util, i.image_urls[1:6], coalesce(i.lancamento, false), i.created_at,
         c.slug, coalesce(nullif(c.imobiliaria_nome, ''), c.full_name)
  from public.imoveis i
  join public.corretores c on c.id = i.corretor_id
  where c.role = 'corretor' and c.is_active and c.site_ativo and c.creci_status = 'ativo' and c.slug is not null
    and i.status in ('ativo', 'disponivel') and i.publico_no_site
  order by i.created_at desc
  limit 1000
$$;

revoke all on function public.bid_credenciados(), public.bid_vitrine() from public;
grant execute on function public.bid_credenciados(), public.bid_vitrine() to anon, authenticated;
