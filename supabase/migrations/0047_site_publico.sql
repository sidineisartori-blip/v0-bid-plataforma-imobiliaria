-- 0047 — Leitura pública do novo site da imobiliária (piloto Sartori, W2). Aditiva.
-- Mesmo princípio da 0039: o visitante não lê tabelas; funções devolvem só colunas da vitrine.
-- Endereço: só bairro, cidade e UF (D-W7). Nada de proprietário, rua, número ou autorização.

create or replace function public.site_info(p_slug text)
returns table (id uuid, slug text, nome text, corretor text, creci text, cidade text, telefone text,
               avatar_url text, instagram text, facebook text, bio text, boas_vindas text)
language sql stable security definer set search_path = '' as $$
  select c.id, c.slug, coalesce(nullif(c.imobiliaria_nome, ''), c.full_name), c.full_name, c.creci, c.city,
         c.phone, c.avatar_url, c.instagram, c.facebook, c.bio, c.site_boas_vindas
  from public.corretores c
  where c.slug = p_slug and c.is_active and c.site_ativo
$$;

create or replace function public.site_catalogo(p_slug text)
returns table (id uuid, codigo text, titulo text, tipo_imovel text, tipo_negocio text, valor numeric,
               valor_aluguel numeric, valor_condominio numeric, cidade text, estado text, bairro text,
               quartos integer, suites integer, banheiros integer, vagas integer, area_total numeric,
               area_util numeric, image_urls text[], lancamento boolean, criado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.codigo, i.titulo, i.tipo_imovel, i.tipo_negocio, i.valor::numeric, i.valor_aluguel::numeric,
         i.valor_condominio, i.cidade, coalesce(i.estado, 'PR'), i.bairro, i.quartos, i.suites, i.banheiros, i.vagas,
         i.area_total::numeric, i.area_util, i.image_urls[1:6], coalesce(i.lancamento, false), i.created_at
  from public.imoveis i
  join public.corretores c on c.id = i.corretor_id
  where c.slug = p_slug and c.is_active and c.site_ativo
    and i.status in ('ativo', 'disponivel') and i.publico_no_site
  order by i.created_at desc
  limit 500
$$;

create or replace function public.site_imovel(p_slug text, p_ref text)
returns table (id uuid, codigo text, titulo text, descricao text, tipo_imovel text, tipo_negocio text,
               valor numeric, valor_aluguel numeric, valor_condominio numeric, valor_iptu numeric,
               cidade text, estado text, bairro text, quartos integer, suites integer, banheiros integer,
               vagas integer, area_total numeric, area_util numeric, image_urls text[], video_url text,
               aceita_animal boolean, piscina boolean, mobiliado boolean, tem_quintal boolean, criado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, i.codigo, i.titulo, i.descricao, i.tipo_imovel, i.tipo_negocio, i.valor::numeric,
         i.valor_aluguel::numeric, i.valor_condominio, i.valor_iptu, i.cidade, coalesce(i.estado, 'PR'), i.bairro,
         i.quartos, i.suites, i.banheiros, i.vagas, i.area_total::numeric, i.area_util, i.image_urls, i.video_url,
         coalesce(i.aceita_animal, false), coalesce(i.piscina, false), coalesce(i.mobiliado, false),
         coalesce(i.tem_quintal, false), i.created_at
  from public.imoveis i
  join public.corretores c on c.id = i.corretor_id
  where c.slug = p_slug and c.is_active and c.site_ativo
    and i.status in ('ativo', 'disponivel') and i.publico_no_site
    and (upper(i.codigo) = upper(p_ref) or i.id::text = p_ref)
  limit 1
$$;

revoke all on function public.site_info(text), public.site_catalogo(text), public.site_imovel(text, text) from public;
grant execute on function public.site_info(text), public.site_catalogo(text), public.site_imovel(text, text) to anon, authenticated;
