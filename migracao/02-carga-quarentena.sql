-- ════════════════════════════════════════════════════════════════════
-- 02 · CARGA NA QUARENTENA (legado.*)
--
-- PASSO A — no banco ANTIGO (producao), somente leitura. Para cada tabela,
-- rode a consulta abaixo e copie o resultado (um unico JSON):
--
--   select coalesce(json_agg(t), '[]')::text from public.property_requests t;
--   select coalesce(json_agg(t), '[]')::text from public.property_listings t;
--   select coalesce(json_agg(t), '[]')::text from public.properties t;        -- fotos em base64: resultado grande
--   select coalesce(json_agg(t), '[]')::text from public.lead_tracking t;
--   select coalesce(json_agg(t), '[]')::text from public.agency_matches t;
--   select coalesce(json_agg(t), '[]')::text from public.lead_assignments t;
--   select coalesce(json_agg(t), '[]')::text from public.corretores t;
--
-- PASSO B — no banco NOVO, cole cada JSON no lugar de :json e rode.
-- Re-executavel: a quarentena e sempre atualizada com a foto mais recente
-- da producao (on conflict do update). Nada fora do schema legado e tocado.
-- ════════════════════════════════════════════════════════════════════

-- Exemplo (repita trocando a tabela):
insert into legado.property_requests
select * from json_populate_recordset(null::legado.property_requests, :'json'::json)
on conflict (id) do update set
  name = excluded.name, phone = excluded.phone, email = excluded.email,
  property_type = excluded.property_type, city = excluded.city, purpose = excluded.purpose,
  timeline = excluded.timeline, bedrooms = excluded.bedrooms, garage_spaces = excluded.garage_spaces,
  max_value = excluded.max_value, trade_property = excluded.trade_property,
  trade_description = excluded.trade_description, additional_notes = excluded.additional_notes,
  status = excluded.status, updated_at = excluded.updated_at, bathrooms = excluded.bathrooms,
  neighborhoods = excluded.neighborhoods, corretor_id = excluded.corretor_id, source = excluded.source,
  carregado_em = now();

update legado.property_requests set carregado_em = now() where carregado_em is null;

-- Conferencia: a contagem precisa bater com a producao no momento da copia
select 'property_requests' t, count(*) from legado.property_requests
union all select 'property_listings', count(*) from legado.property_listings
union all select 'properties', count(*) from legado.properties
union all select 'lead_tracking', count(*) from legado.lead_tracking
union all select 'agency_matches', count(*) from legado.agency_matches
union all select 'lead_assignments', count(*) from legado.lead_assignments
union all select 'corretores', count(*) from legado.corretores;
