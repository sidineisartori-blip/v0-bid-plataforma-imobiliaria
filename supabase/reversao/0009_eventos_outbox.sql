-- Reverte 0009. As notificacoes criadas pelo consumidor continuam (so perdem o evento_id).
drop trigger if exists trg_matches_evento_criado on public.matches;
drop function if exists public.eventos_reconciliar();
drop function if exists public.eventos_reservar(integer);
drop function if exists privado.tg_evento_match_criado();
drop function if exists privado.publicar_evento(text, text, uuid, text, uuid, jsonb, text);
drop index if exists public.notificacoes_evento_corretor_uidx;
alter table public.notificacoes drop column if exists evento_id;
drop table if exists public.eventos_erros_publicacao;
drop table if exists public.eventos_entregas;
drop table if exists public.eventos_outbox;
