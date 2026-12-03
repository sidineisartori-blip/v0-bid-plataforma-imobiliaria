-- Reverte 0014. ATENCAO: leads perdidos voltam a ser ativos antes de remover as colunas
-- (senao ficariam com status 'perdida' sem tela para reativar). As interacoes 'perda' /
-- 'reativacao' e os eventos demanda.reativada ficam como historico.
drop trigger if exists trg_solicitacoes_perda_registrar on public.solicitacoes;
drop trigger if exists trg_solicitacoes_perda_validar on public.solicitacoes;
drop trigger if exists trg_interacoes_atualiza_pedido on public.interacoes;
update public.solicitacoes set status = 'ativa' where status = 'perdida';
drop function if exists privado.tg_solicitacao_perda_registrar();
drop function if exists privado.tg_solicitacao_perda_validar();
drop function if exists privado.tg_interacao_atualiza_pedido();
alter table public.solicitacoes drop constraint if exists solicitacoes_perdida_com_motivo;
drop index if exists public.solicitacoes_perdidas_idx;
alter table public.solicitacoes
  drop column if exists perdida_em,
  drop column if exists motivo_perda,
  drop column if exists motivo_perda_detalhe,
  drop column if exists reativada_em,
  drop column if exists ultima_interacao_em;
