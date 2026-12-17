-- ════════════════════════════════════════════════════════════════════
-- 04 · IMOVEIS
--   legado.property_listings (anuncios de proprietarios/corretor) -> public.imoveis
--   legado.properties        (catalogo antigo do admin)           -> public.imoveis
--
-- Regras: mesmo ID e datas da origem; so insere o que nao existe; o
-- catalogo antigo (Sartori Imoveis) e assumido pelo Sidinei (decisao 2026-12-02);
-- fotos ficam com a URL de origem e sao copiadas para o Storage no passo 05.
-- Nenhum gatilho desligado: em imoveis nao ha evento no INSERT, o gatilho
-- de autorizacao so age no UPDATE, e os de organizacao (org_id, exigido
-- por imoveis_org_id_com_responsavel) e de pessoa precisam rodar.
-- O anuncio ja era publico e aprovado no BID antigo (authorization_status = 'legado').
-- Re-executavel. NAO FOI EXECUTADO.
-- ════════════════════════════════════════════════════════════════════

begin;

-- 4.1 Anuncios
with ins as (
  insert into public.imoveis (
    id, v0_id, corretor_id, titulo, descricao, tipo_negocio, tipo_imovel, cidade, endereco,
    latitude, longitude, quartos, banheiros, vagas, area_total, valor, valor_aluguel,
    image_urls, status, matching_ativo, publico_no_site, prop_nome, prop_whatsapp,
    authorization_status, source, created_at, updated_at, legado
  )
  select
    l.id, l.id, mc.id_novo,
    initcap(coalesce(nullif(l.property_type, ''), 'Imóvel')) || ' para ' || case when l.type = 'locacao' then 'locação' else 'venda' end
      || ' em ' || coalesce(nullif(l.city_custom, ''), regexp_replace(l.city, '\s*/\s*[A-Z]{2}$', '')),
    l.description,
    case when l.type = 'locacao' then 'Locacao' else 'Venda' end,
    initcap(coalesce(nullif(l.property_type, ''), 'Outro')),
    coalesce(nullif(l.city_custom, ''), regexp_replace(l.city, '\s*/\s*[A-Z]{2}$', '')),
    l.address, l.latitude, l.longitude, l.bedrooms, l.bathrooms, l.garage_spaces, l.area,
    l.price, l.price_rent,
    coalesce(l.image_urls, case when l.image_url is not null then array[l.image_url] end, '{}'),
    case when l.active and l.status = 'aprovado' then 'disponivel' else 'pausado' end,
    l.active and l.status = 'aprovado', l.active and l.status = 'aprovado',
    l.owner_name, regexp_replace(l.owner_phone, '\D', '', 'g'),
    'legado', case when mc.id_novo is not null then 'corretor' else 'website' end,
    l.created_at, coalesce(l.updated_at, l.created_at),
    jsonb_strip_nulls(jsonb_build_object(
      'origem', 'bid.app.br', 'tabela', 'property_listings', 'status', l.status, 'active', l.active,
      'city', l.city, 'city_custom', l.city_custom, 'authorization_status', l.authorization_status,
      'corretor_id_antigo', l.corretor_id, 'view_count', l.view_count, 'contact_count', l.contact_count,
      'inquiry_count', l.inquiry_count, 'flagged_reason', l.flagged_reason))
  from legado.property_listings l
  left join legado.mapa_corretores mc on mc.id_antigo = l.corretor_id
  on conflict (id) do nothing
  returning id
)
insert into legado.mapa (origem_tabela, origem_id, destino_tabela, destino_id, acao)
select 'property_listings', id, 'imoveis', id, 'criado' from ins
on conflict (origem_tabela, origem_id) do nothing;

-- 4.2 Catalogo antigo (fotos em base64 dentro do banco; convertidas no passo 05)
with ins as (
  insert into public.imoveis (
    id, v0_id, corretor_id, titulo, descricao, tipo_negocio, tipo_imovel, cidade, endereco,
    quartos, banheiros, area_total, valor, image_urls, status, matching_ativo, publico_no_site,
    authorization_status, source, created_at, updated_at, legado
  )
  select
    p.id, p.id, (select m.id_novo from legado.mapa_corretores m join legado.corretores c on c.id = m.id_antigo where c.slug = 'sidinei-sartori'), initcap(p.title), p.description,
    case when p.type ilike '%loca%' or p.type ilike '%alug%' or p.title ilike '%loca%' then 'Locacao' else 'Venda' end,
    case when p.title ilike '%sobrado%' or p.title ilike '%casa%' then 'Casa' else initcap(coalesce(p.type, 'Outro')) end,
    coalesce(nullif(regexp_replace(trim(p.city), '\s*/\s*[A-Z]{2}$', ''), ''), 'Jacarezinho'),
    p.address, p.bedrooms, p.bathrooms, p.area, p.price,
    case when p.image_url is not null then array[p.image_url] else '{}' end,
    case when p.active then 'disponivel' else 'pausado' end, coalesce(p.active, false), coalesce(p.active, false),
    'legado', 'website', p.created_at, coalesce(p.updated_at, p.created_at),
    jsonb_build_object('origem', 'bid.app.br', 'tabela', 'properties', 'type', p.type, 'city', p.city)
  from legado.properties p
  on conflict (id) do nothing
  returning id
)
insert into legado.mapa (origem_tabela, origem_id, destino_tabela, destino_id, acao)
select 'properties', id, 'imoveis', id, 'criado' from ins
on conflict (origem_tabela, origem_id) do nothing;

insert into legado.mapa (origem_tabela, origem_id, destino_tabela, destino_id, acao, observacao)
select t, id, 'imoveis', id, 'ja_existia', 'importado antes; nao alterado'
from (select 'property_listings' t, id from legado.property_listings
      union all select 'properties', id from legado.properties) x
where exists (select 1 from public.imoveis i where i.id = x.id)
on conflict (origem_tabela, origem_id) do nothing;

commit;
