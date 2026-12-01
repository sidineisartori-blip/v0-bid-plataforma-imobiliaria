-- Bairros de Jacarezinho/PR — cidade onde o teste do BID comeca.
-- Fontes: Plano Municipal de Assistencia Social da prefeitura e Wikipedia;
-- nomes, grafias e areas rurais confirmados pelo usuario em 2026-12-01.
-- Executado no Supabase em 2026-12-01. Re-executavel (nao duplica).
with cid as (select id from cities where name ilike 'jacarezinho' and state = 'PR' limit 1),
nomes(name) as (values
  -- urbanos
  ('Centro'),('Aeroporto'),('Novo Aeroporto'),('Jardim Alto Aeroporto'),('Dom Pedro Filipak'),
  ('Nova Jacarezinho'),('Jardim São Luiz'),('Jardim São Luiz II'),('Nossa Senhora das Graças'),
  ('Jardim Castro'),('Vila São Pedro'),('Vila Setti'),('Vila Rondon'),('Vila Maria'),('Vila Leão'),
  ('Vila Sylas Peixoto'),('Residencial Pompeia I'),('Residencial Pompeia II'),('Residencial Pompeia III'),
  ('Jardim Paraíso'),('Jardim Cristo Rei'),('Jardim Delamura'),('Jardim Maria Angélica'),('Jardim Marina'),
  ('Jardim Panorama'),('Jardim Morada do Sol'),('Parque Bela Vista'),('Parque Industrial'),
  ('Parque dos Estudantes'),('Parque Universitário'),('Parque dos Mirantes'),
  -- rurais
  ('Ouro Grande'),('Monjolinho'),('Vila Rural'),('Água da Prata'),('Água Feia'),('Pedra Rajada'))
insert into neighborhoods (city_id, name, active, slug)
select cid.id, n.name, true,
  trim(both '-' from regexp_replace(lower(translate(n.name, 'áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ', 'aaaaeeiooouc' || 'aaaaeeiooouc')), '[^a-z0-9]+', '-', 'g'))
from nomes n, cid
where not exists (select 1 from neighborhoods x where x.city_id = cid.id and lower(x.name) = lower(n.name));
