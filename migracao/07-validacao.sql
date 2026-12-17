-- ════════════════════════════════════════════════════════════════════
-- 07 · VALIDACAO (somente leitura, banco NOVO)
-- Toda linha da origem precisa estar no destino (criada ou ja existente),
-- sem duplicar, com os campos-chave iguais.
-- ════════════════════════════════════════════════════════════════════

-- 7.1 Cobertura: nenhum registro de origem sem destino
select 'property_requests' tabela, count(*) origem,
       count(*) filter (where exists (select 1 from public.solicitacoes s where s.id = r.id)) no_destino
from legado.property_requests r
union all
select 'property_listings', count(*), count(*) filter (where exists (select 1 from public.imoveis i where i.id = l.id))
from legado.property_listings l
union all
select 'properties', count(*), count(*) filter (where exists (select 1 from public.imoveis i where i.id = p.id))
from legado.properties p;

-- 7.2 Integridade dos contatos (telefone e nome identicos nas criadas pela migracao)
select count(*) as divergentes
from legado.mapa m
join legado.property_requests r on r.id = m.origem_id
join public.solicitacoes s on s.id = m.destino_id
where m.acao = 'criado' and m.origem_tabela = 'property_requests'
  and (regexp_replace(r.phone, '\D', '', 'g') <> s.cliente_phone or r.name <> s.cliente_nome or r.created_at <> s.created_at::timestamp);

-- 7.3 Duplicidade: mesmo telefone + mesmo tipo + mesma data em mais de um registro
select cliente_phone, tipo_negocio, created_at::date, count(*)
from public.solicitacoes group by 1, 2, 3 having count(*) > 1;

-- 7.4 Fotos que ainda nao estao no Storage do BID NOVO (glybcgawwsmztrkrnajx).
--     Storage do Supabase antigo conta como externa: para quando o projeto antigo for desligado.
select substring(u from '^https?://([^/]+)') as origem, count(*) as fotos_externas
from public.imoveis, unnest(image_urls) u
where u not like 'https://glybcgawwsmztrkrnajx.supabase.co/storage/%'
group by 1 order by 2 desc;

-- 7.5 Vinculo com corretor: toda solicitacao criada pela migracao tem corretor
--     (origem ou Sidinei, por decisao do usuario); zero sem corretor
select count(*) as sem_corretor
from legado.mapa m
join public.solicitacoes s on s.id = m.destino_id
where m.acao = 'criado' and m.destino_tabela = 'solicitacoes' and s.corretor_id is null;
