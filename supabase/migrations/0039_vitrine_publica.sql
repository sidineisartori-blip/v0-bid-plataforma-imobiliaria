-- 0039 — Vitrine pública do site do corretor (S-1, aprovado em 11/12/2026, D-W1)
-- O visitante (anon) não tem política de leitura em public.imoveis. Em vez de abrir a tabela
-- (que tem CPF/telefone do proprietário e dados de autorização), esta função devolve só as
-- colunas da vitrine, só de corretor ativo com site ativo, só imóveis ativos/disponíveis e
-- marcados como públicos. Nenhuma política existente é alterada. Aditiva.

create or replace function public.vitrine_corretor(p_slug text)
returns table (
  id uuid, titulo text, bairro text, cidade text, valor numeric, quartos integer,
  banheiros integer, vagas integer, area_total numeric, tipo_imovel text, tipo_negocio text,
  image_urls text[], lancamento boolean, aceita_animal boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.titulo, i.bairro, i.cidade, i.valor::numeric, i.quartos::integer,
         i.banheiros::integer, i.vagas::integer, i.area_total::numeric, i.tipo_imovel, i.tipo_negocio,
         i.image_urls, coalesce(i.lancamento, false), coalesce(i.aceita_animal, false)
  from public.imoveis i
  join public.corretores c on c.id = i.corretor_id
  where c.slug = p_slug
    and c.is_active and c.site_ativo
    and i.status in ('ativo', 'disponivel')
    and i.publico_no_site
  order by i.lancamento desc nulls last, i.created_at desc
  limit 300
$$;

revoke all on function public.vitrine_corretor(text) from public;
grant execute on function public.vitrine_corretor(text) to anon, authenticated;

comment on function public.vitrine_corretor(text) is
  'Vitrine pública do site do corretor: só colunas públicas (sem dados do proprietário). Ver docs/WEBSITE-BUILDER-ARCHITECTURE.md §9.2';
