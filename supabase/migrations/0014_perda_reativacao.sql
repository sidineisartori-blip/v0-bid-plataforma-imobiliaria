-- 0014 — Perda e reativacao de leads (Fase 2, Etapa 4)
--
-- * "Perdido" e um estado do lead (status = 'perdida'), nao uma coluna do
--   Kanban: o card sai do quadro e vai para o filtro "Perdidos". Matching,
--   engajamento e pagina publica ja olham so status = 'ativa'.
-- * Perder exige motivo; follow-ups pendentes sao encerrados na hora.
-- * Reativar volta o lead para 'ativa' / "Em Contato", registra a interacao e
--   publica demanda.reativada (aviso ao responsavel quando outra pessoa reativou).
-- * ultima_interacao_em: data da ultima interacao feita por gente (nao conta
--   mensagem automatica nem follow-up do sistema). Alimenta "Para reativar".
-- * Imoveis recusados nao mudam o banco: sao interacoes 'imovel_recusado'.
-- Aditiva. Reversao: supabase/reversao/0014_perda_reativacao.sql

alter table public.solicitacoes
  add column perdida_em timestamptz,
  add column motivo_perda text
    check (motivo_perda in ('preco', 'desistiu', 'comprou_com_outro', 'sem_retorno', 'outro')),
  add column motivo_perda_detalhe text,
  add column reativada_em timestamptz,
  add column ultima_interacao_em timestamptz;

alter table public.solicitacoes add constraint solicitacoes_perdida_com_motivo
  check (status is distinct from 'perdida' or (perdida_em is not null and motivo_perda is not null));

create index solicitacoes_perdidas_idx on public.solicitacoes (corretor_id, perdida_em) where status = 'perdida';

-- Backfill: ultima interacao feita por gente, por pedido
update public.solicitacoes s
   set ultima_interacao_em = x.ultima
  from (select solicitacao_id, max(ocorreu_em) ultima from public.interacoes
         where solicitacao_id is not null and tipo not in ('mensagem_auto', 'follow_up')
         group by solicitacao_id) x
 where x.solicitacao_id = s.id;

-- Interacao nova atualiza a data no pedido (falha aqui nao derruba a interacao)
create function privado.tg_interacao_atualiza_pedido() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.solicitacao_id is null or new.tipo in ('mensagem_auto', 'follow_up') then
    return null;
  end if;
  begin
    update public.solicitacoes set ultima_interacao_em = new.ocorreu_em
     where id = new.solicitacao_id
       and (ultima_interacao_em is null or ultima_interacao_em < new.ocorreu_em);
  exception when others then
    raise warning 'interacoes: ultima_interacao_em de % falhou: %', new.solicitacao_id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function privado.tg_interacao_atualiza_pedido() from public, anon, authenticated;

create trigger trg_interacoes_atualiza_pedido after insert on public.interacoes
  for each row execute function privado.tg_interacao_atualiza_pedido();

-- Regras da perda e da reativacao (antes de gravar)
create function privado.tg_solicitacao_perda_validar() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;
  if new.status = 'perdida' then
    if old.status is distinct from 'ativa' then
      raise exception 'so lead ativo pode ser marcado como perdido' using errcode = 'check_violation';
    end if;
    new.perdida_em := now();
  elsif old.status = 'perdida' and new.status = 'ativa' then
    new.reativada_em := now();
    new.kanban_coluna := 'em_contato';
  end if;
  return new;
end $$;
revoke execute on function privado.tg_solicitacao_perda_validar() from public, anon, authenticated;

create trigger trg_solicitacoes_perda_validar before update of status on public.solicitacoes
  for each row execute function privado.tg_solicitacao_perda_validar();

-- Historico, follow-ups e evento (depois de gravar)
create function privado.tg_solicitacao_perda_registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_rotulo text;
begin
  if new.status = 'perdida' and old.status is distinct from 'perdida' then
    -- Fora do bloco de protecao: lead perdido nao pode continuar recebendo follow-up
    update public.follow_ups set status = 'encerrado' where solicitacao_id = new.id and status = 'pendente';
  end if;

  begin
    if new.status = 'perdida' and old.status is distinct from 'perdida' then
      v_rotulo := case new.motivo_perda
        when 'preco' then 'preço' when 'desistiu' then 'cliente desistiu'
        when 'comprou_com_outro' then 'fechou com outro' when 'sem_retorno' then 'sem retorno'
        else 'outro motivo' end;
      insert into public.interacoes (corretor_id, created_by, pessoa_id, solicitacao_id, tipo, canal, resultado, detalhe, metadata, ocorreu_em)
      values (new.corretor_id, coalesce((select auth.uid()), new.corretor_id), new.pessoa_id, new.id, 'perda', 'sistema',
              new.motivo_perda,
              'Lead marcado como perdido: ' || v_rotulo || coalesce(' — ' || nullif(btrim(new.motivo_perda_detalhe), ''), ''),
              jsonb_build_object('motivo', new.motivo_perda), now());
    elsif old.status = 'perdida' and new.status = 'ativa' then
      insert into public.interacoes (corretor_id, created_by, pessoa_id, solicitacao_id, tipo, canal, resultado, detalhe, metadata, ocorreu_em)
      values (new.corretor_id, coalesce((select auth.uid()), new.corretor_id), new.pessoa_id, new.id, 'reativacao', 'sistema',
              'reativado', 'Lead reativado (estava perdido desde ' || to_char(old.perdida_em at time zone 'America/Sao_Paulo', 'DD/MM/YYYY') || ')',
              jsonb_build_object('perdida_em', old.perdida_em, 'motivo_anterior', old.motivo_perda), now());
      perform privado.publicar_evento('demanda.reativada',
        'demanda.reativada:' || new.id || ':' || extract(epoch from new.reativada_em)::bigint, new.org_id, 'solicitacoes', new.id,
        jsonb_build_object('solicitacao_id', new.id, 'corretor_id', new.corretor_id, 'reativada_por', (select auth.uid()),
                           'perdida_em', old.perdida_em, 'motivo_anterior', old.motivo_perda));
    end if;
  exception when others then
    begin
      insert into public.eventos_erros_publicacao (tipo, agregado, agregado_id, erro)
      values ('demanda.' || new.status, 'solicitacoes', new.id, sqlerrm);
    exception when others then
      raise warning 'solicitacoes: registro de perda/reativacao de % falhou: %', new.id, sqlerrm;
    end;
  end;
  return null;
end $$;
revoke execute on function privado.tg_solicitacao_perda_registrar() from public, anon, authenticated;

create trigger trg_solicitacoes_perda_registrar after update of status on public.solicitacoes
  for each row execute function privado.tg_solicitacao_perda_registrar();
