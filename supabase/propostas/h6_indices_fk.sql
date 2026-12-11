-- PROPOSTA H6 (NÃO APLICADA). Lote prioritário de índices para chaves estrangeiras.
-- Aditiva: só cria índices. Aplicar somente com aprovação do usuário.
-- Banco hoje é pequeno (maior tabela ~200 linhas): ganho atual é baixo; evita varredura completa quando o volume crescer.
-- Reversão: supabase/reversao/h6_indices_fk.sql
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
