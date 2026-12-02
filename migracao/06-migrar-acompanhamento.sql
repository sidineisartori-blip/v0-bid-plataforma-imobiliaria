-- ════════════════════════════════════════════════════════════════════
-- 06 · HISTORICO DE ATENDIMENTO
--   legado.lead_tracking  (25: novo/contatado/interessado/visitou/desistiu/fechado)
--   legado.agency_matches (11: imovel da carteira enviado ao cliente)
--   -> public.solicitacao_eventos (linha do tempo da solicitacao no CRM)
--
-- So cria eventos para solicitacoes que existem no destino. Idempotente:
-- cada evento guarda metadata.legado_id e nao e criado duas vezes.
-- Nao altera os campos de acompanhamento ja editados no BID novo; so
-- preenche ultimo_followup_* quando estao vazios.
-- NAO FOI EXECUTADO.
-- ════════════════════════════════════════════════════════════════════

begin;

insert into public.solicitacao_eventos (solicitacao_id, corretor_id, tipo, canal, sucesso, detalhe, metadata, created_at)
select t.request_id, s.corretor_id,
       'followup', coalesce(t.contact_method, 'whatsapp'),
       t.status not in ('desistiu'),
       concat_ws(' · ', 'Status no BID antigo: ' || t.status, nullif(t.notes, '')),
       jsonb_build_object('legado_id', t.id, 'origem', 'lead_tracking', 'status', t.status,
                          'follow_up_date', t.follow_up_date, 'contacted_at', t.contacted_at),
       coalesce(t.contacted_at, t.updated_at, t.created_at)
from legado.lead_tracking t
join public.solicitacoes s on s.id = t.request_id
where not exists (select 1 from public.solicitacao_eventos e where e.metadata->>'legado_id' = t.id::text);

insert into public.solicitacao_eventos (solicitacao_id, corretor_id, tipo, canal, sucesso, imovel_id, detalhe, metadata, created_at)
select a.buyer_request_id, s.corretor_id, 'imovel_enviado', 'whatsapp', true,
       case when exists (select 1 from public.imoveis i where i.id = a.property_listing_id) then a.property_listing_id end,
       nullif(a.notes, ''),
       jsonb_build_object('legado_id', a.id, 'origem', 'agency_matches', 'status', a.status),
       coalesce(a.updated_at, a.created_at)
from legado.agency_matches a
join public.solicitacoes s on s.id = a.buyer_request_id
where not exists (select 1 from public.solicitacao_eventos e where e.metadata->>'legado_id' = a.id::text);

-- Ultimo acompanhamento: so onde o BID novo ainda nao registrou nada
update public.solicitacoes s set
  ultimo_followup_status = u.status,
  ultimo_followup_em = u.quando,
  ultimo_contato_em = coalesce(s.ultimo_contato_em, u.quando)
from (
  select distinct on (request_id) request_id, status, coalesce(contacted_at, updated_at, created_at) quando
  from legado.lead_tracking order by request_id, coalesce(contacted_at, updated_at, created_at) desc
) u
where u.request_id = s.id and s.ultimo_followup_status is null;

commit;
