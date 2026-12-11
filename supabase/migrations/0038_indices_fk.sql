-- 0038 (H7): indices para chaves estrangeiras usadas pelas telas mais abertas.
-- Aditiva: so cria indices. Aprovada pelo usuario em 11/12. Testada em transacao desfeita (13 criados, 0 restantes).
-- Reversao: supabase/reversao/0038_indices_fk_reverter.sql
create index if not exists idx_notificacoes_corretor_id on public.notificacoes (corretor_id);
create index if not exists idx_notificacoes_solicitacao_id on public.notificacoes (solicitacao_id);
create index if not exists idx_notificacoes_imovel_id on public.notificacoes (imovel_id);
create index if not exists idx_matches_property_corretor_id on public.matches (property_corretor_id);
create index if not exists idx_matches_request_corretor_id on public.matches (request_corretor_id);
create index if not exists idx_parcerias_match_id on public.parcerias (match_id);
create index if not exists idx_parcerias_corretor_proponente_id on public.parcerias (corretor_proponente_id);
create index if not exists idx_parcerias_corretor_receptor_id on public.parcerias (corretor_receptor_id);
create index if not exists idx_negociacoes_parceria_id on public.negociacoes (parceria_id);
create index if not exists idx_lancamentos_parcela_id on public.lancamentos (parcela_id);
create index if not exists idx_lancamentos_repasse_id on public.lancamentos (repasse_id);
create index if not exists idx_follow_ups_corretor_id on public.follow_ups (corretor_id);
create index if not exists idx_follow_ups_solicitacao_id on public.follow_ups (solicitacao_id);
