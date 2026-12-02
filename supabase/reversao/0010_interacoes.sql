-- Reverte 0010. As tabelas antigas nunca deixaram de ser gravadas.
-- Atencao: antes de voltar o check de follow_ups, os registros com 'falhou' viram 'encerrado'.
drop trigger if exists trg_solicitacao_eventos_interacoes on public.solicitacao_eventos;
drop trigger if exists trg_negociacao_historico_interacoes on public.negociacao_historico;
drop function if exists privado.tg_copiar_para_interacoes();
drop function if exists privado.interacao_de_solicitacao_evento(public.solicitacao_eventos);
drop function if exists privado.interacao_de_negociacao_historico(public.negociacao_historico);
drop table if exists public.interacoes;
update public.follow_ups set status = 'encerrado' where status = 'falhou';
alter table public.follow_ups drop constraint if exists follow_ups_status_check;
alter table public.follow_ups add constraint follow_ups_status_check
  check (status = any (array['pendente', 'enviado', 'encerrado']));
