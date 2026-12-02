-- ════════════════════════════════════════════════════════════════════
-- 08 · REVERSAO (banco NOVO)
-- Desfaz SOMENTE o que a migracao criou (legado.mapa acao='criado').
-- Registros que ja existiam antes, ou criados no BID novo, nao sao tocados.
-- Antes de rodar: confira a contagem do SELECT e faca backup.
-- NAO FOI EXECUTADO.
-- ════════════════════════════════════════════════════════════════════

-- Conferencia (rode primeiro)
select destino_tabela, count(*) from legado.mapa where acao = 'criado' group by 1;

begin;
set local session_replication_role = replica;

delete from public.solicitacao_eventos e
where e.metadata->>'origem' in ('lead_tracking', 'agency_matches') and e.metadata ? 'legado_id';

delete from public.solicitacoes s
using legado.mapa m
where m.acao = 'criado' and m.destino_tabela = 'solicitacoes' and s.id = m.destino_id
  and s.updated_at <= m.migrado_em + interval '1 minute';   -- nao apaga o que ja foi trabalhado depois

delete from public.imoveis i
using legado.mapa m
where m.acao = 'criado' and m.destino_tabela = 'imoveis' and i.id = m.destino_id
  and i.updated_at <= m.migrado_em + interval '1 minute';

delete from legado.mapa where acao = 'criado';
commit;

-- Fotos copiadas ficam em storage 'imoveis/legado/<id>/': remover pelo painel
-- do Supabase se necessario. As originais (Vercel Blob / base64) nao sao apagadas.
