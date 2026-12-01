-- Areas de atuacao: varias cidades, cada uma 'cidade toda' ou bairros especificos (PRD 6.0.1).
-- Executado no Supabase em 2026-12-01. Re-executavel.
alter table public.corretores add column if not exists areas_atuacao jsonb not null default '[]'::jsonb;
update public.corretores set areas_atuacao = jsonb_build_array(jsonb_build_object('cidade', city, 'toda', coalesce(array_length(bairros_atuacao,1),0) = 0, 'bairros', to_jsonb(coalesce(bairros_atuacao, '{}'::text[]))))
where city is not null and trim(city) <> '' and areas_atuacao = '[]'::jsonb;
