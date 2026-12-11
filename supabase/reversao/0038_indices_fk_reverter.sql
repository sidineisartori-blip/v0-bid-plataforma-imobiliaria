-- Reversão da proposta H6 (índices de chaves estrangeiras).
drop index if exists public.idx_notificacoes_corretor_id;
drop index if exists public.idx_notificacoes_solicitacao_id;
drop index if exists public.idx_notificacoes_imovel_id;
drop index if exists public.idx_matches_property_corretor_id;
drop index if exists public.idx_matches_request_corretor_id;
drop index if exists public.idx_parcerias_match_id;
drop index if exists public.idx_parcerias_corretor_proponente_id;
drop index if exists public.idx_parcerias_corretor_receptor_id;
drop index if exists public.idx_negociacoes_parceria_id;
drop index if exists public.idx_lancamentos_parcela_id;
drop index if exists public.idx_lancamentos_repasse_id;
drop index if exists public.idx_follow_ups_corretor_id;
drop index if exists public.idx_follow_ups_solicitacao_id;
