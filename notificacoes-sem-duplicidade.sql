-- Notificacoes duplicadas (achado no teste de 2026-12-02: 1 pedido = 20 avisos).
-- Dois gatilhos antigos criavam notificacoes alem das que o codigo ja cria:
--  * trigger_notificar_match  -> "Novo match externo!" para TODO match, ate os
--    internos (imovel e pedido do mesmo corretor). O codigo (lib/match-auto,
--    /api/matching, /api/matching/solicitacao) ja avisa com o tipo certo.
--  * trigger_notificar_lead   -> "Novo lead ... pela sua pagina publica" em
--    QUALQUER solicitacao com corretor, inclusive as cadastradas pelo proprio
--    corretor. O lead publico ja e avisado por /api/public/lead.
-- Executado no Supabase em 2026-12-02. Re-executavel. Nenhum dado alterado.

drop trigger if exists trigger_notificar_match on public.matches;
drop trigger if exists trigger_notificar_lead on public.solicitacoes;
