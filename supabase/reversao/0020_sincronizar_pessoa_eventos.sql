-- Reversao da 0020 (sincronizacao pessoa <-> registros + demanda.criada e
-- negocio.fechado). Os eventos ja publicados ficam no outbox (historico).
-- Itens de revisao resolvidos com os status novos voltam a 'pessoas_diferentes'
-- (resolvidos, sem acao) para caber no check antigo; os 'dados_divergentes'
-- pendentes sao fechados do mesmo jeito, porque a tela antiga nao sabe trata-los.
drop trigger if exists trg_negociacoes_evento_fechado on public.negociacoes;
drop trigger if exists trg_solicitacoes_evento_criada on public.solicitacoes;
drop trigger if exists trg_imoveis_pessoa_sincronizar on public.imoveis;
drop trigger if exists trg_solicitacoes_pessoa_sincronizar on public.solicitacoes;
drop function if exists privado.tg_evento_negocio_fechado();
drop function if exists privado.tg_evento_demanda_criada();
drop function if exists privado.tg_sincronizar_pessoa();
drop function if exists privado.pessoa_contar_vinculos(uuid);

update public.pessoas_revisao set status = 'pessoas_diferentes', resolvido_em = coalesce(resolvido_em, now())
where status in ('atualizado', 'mantido', 'separado') or (motivo = 'dados_divergentes' and status = 'pendente');
alter table public.pessoas_revisao drop constraint pessoas_revisao_status_check;
alter table public.pessoas_revisao add constraint pessoas_revisao_status_check
  check (status in ('pendente', 'mesma_pessoa', 'pessoas_diferentes'));
drop index if exists public.pessoas_revisao_pendente_pessoa_idx;
alter table public.pessoas_revisao drop column if exists registro;
alter table public.pessoas_revisao drop column if exists dados_novos;
