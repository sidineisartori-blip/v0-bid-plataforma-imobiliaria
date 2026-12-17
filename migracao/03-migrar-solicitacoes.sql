-- ════════════════════════════════════════════════════════════════════
-- 03 · SOLICITACOES  legado.property_requests -> public.solicitacoes
--
-- Regras:
--  * Mantem o ID original (o mesmo UUID da producao) e as datas.
--  * So INSERE o que ainda nao existe (on conflict do nothing): nunca
--    sobrescreve registro do BID novo (as 79 ja importadas foram editadas
--    depois e ficam como estao).
--  * Corretor: quando a origem tinha corretor (link exclusivo), traduzido
--    pelo e-mail. Sem corretor na origem = cadastro direto da plataforma
--    (source 'website'), ASSUMIDO PELO SIDINEI por decisao do usuario
--    em 2026-12-02. O valor original fica em legado.corretor_id_antigo.
--  * Campos sem coluna equivalente vao para solicitacoes.legado (jsonb).
--  * So o gatilho do evento "demanda.criada" fica desligado, e so nesta
--    transacao: pedido antigo nao entra na fila de eventos como se fosse
--    novo. Os gatilhos de organizacao (org_id) e de pessoa (CRM) RODAM:
--    a regra solicitacoes_org_id_com_responsavel exige org_id. (Revisado
--    em 2026-12-17 no ensaio: session_replication_role=replica desligava
--    tambem esses gatilhos e as chaves estrangeiras.)
-- Re-executavel. NAO FOI EXECUTADO.
-- ════════════════════════════════════════════════════════════════════

begin;
alter table public.solicitacoes disable trigger trg_solicitacoes_evento_criada;

with origem as (
  select r.*,
         coalesce(mc.id_novo, (select m.id_novo from legado.mapa_corretores m join legado.corretores c on c.id = m.id_antigo where c.slug = 'sidinei-sartori')) as corretor_novo,
         -- 'Jacarezinho/PR' e 'Jacarezinho ' -> 'Jacarezinho'
         nullif(regexp_replace(trim(r.city), '\s*/\s*[A-Z]{2}$', ''), '') as cidade_limpa
  from legado.property_requests r
  left join legado.mapa_corretores mc on mc.id_antigo = r.corretor_id
),
ins as (
  insert into public.solicitacoes (
    id, v0_id, corretor_id, cliente_nome, cliente_phone, cliente_email,
    tipo_negocio, tipo_imovel, cidade, bairro_desejado, bairros_desejados,
    quartos, banheiros, vagas, valor_max, prazo_fechar, observacoes,
    status, kanban_coluna, source, atribuido_em, created_at, updated_at, legado
  )
  select
    o.id, o.id, o.corretor_novo,
    o.name, regexp_replace(o.phone, '\D', '', 'g'), nullif(trim(o.email), ''),
    case o.purpose when 'compra' then 'Comprar' when 'locacao' then 'Alugar' else initcap(o.purpose) end,
    case o.property_type
      when 'casa' then 'Casa' when 'apartamento' then 'Apartamento' when 'terreno' then 'Terreno'
      when 'sala_comercial' then 'Sala Comercial' when 'rural' then 'Chácara / Sítio'
      else 'Outro' end,
    coalesce(o.cidade_limpa, 'Não informada'),
    o.neighborhoods[1], o.neighborhoods,
    o.bedrooms, o.bathrooms, o.garage_spaces, o.max_value,
    nullif(o.timeline, ''),
    concat_ws(E'\n',
      nullif(o.additional_notes, ''),
      case when o.trade_property then 'Aceita imóvel na troca: ' || coalesce(o.trade_description, '(sem descrição)') end),
    'ativa', 'novo',
    case when o.source = 'corretor_landing' then 'slug' else 'website' end,
    o.created_at,
    o.created_at, coalesce(o.updated_at, o.created_at),
    jsonb_strip_nulls(jsonb_build_object(
      'origem', 'bid.app.br', 'tabela', 'property_requests',
      'status', o.status, 'purpose', o.purpose, 'property_type', o.property_type,
      'city', o.city, 'timeline', o.timeline, 'source', o.source,
      'corretor_id_antigo', o.corretor_id, 'neighborhood_id_antigo', o.neighborhood_id,
      'trade_property', o.trade_property, 'trade_description', o.trade_description,
      'view_count', o.view_count, 'interested_count', o.interested_count, 'contact_count', o.contact_count,
      'flagged_at', o.flagged_at, 'flagged_reason', o.flagged_reason, 'is_locked', o.is_locked))
  from origem o
  on conflict (id) do nothing
  returning id
)
insert into legado.mapa (origem_tabela, origem_id, destino_tabela, destino_id, acao)
select 'property_requests', id, 'solicitacoes', id, 'criado' from ins
on conflict (origem_tabela, origem_id) do nothing;

-- As que ja existiam no BID novo (importacao anterior) ficam registradas
insert into legado.mapa (origem_tabela, origem_id, destino_tabela, destino_id, acao, observacao)
select 'property_requests', r.id, 'solicitacoes', r.id, 'ja_existia', 'importada antes de 2026-06-12; nao alterada'
from legado.property_requests r
where exists (select 1 from public.solicitacoes s where s.id = r.id)
on conflict (origem_tabela, origem_id) do nothing;

alter table public.solicitacoes enable trigger trg_solicitacoes_evento_criada;

commit;

-- Para revisao humana: mesmo telefone ja existe no BID novo com outro ID
-- (pode ser o mesmo cliente pedindo outro imovel, ou duplicata real)
select r.id, r.name, r.created_at, s.id as id_existente, s.created_at as criado_existente
from legado.property_requests r
join public.solicitacoes s
  on right(regexp_replace(s.cliente_phone, '\D', '', 'g'), 11) = right(regexp_replace(r.phone, '\D', '', 'g'), 11)
 and s.id <> r.id
order by r.name;
