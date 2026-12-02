-- 0010 — Interacoes: linha do tempo unica do cliente (Fase 2, Etapa 1)
--
-- * interacoes: tudo o que aconteceu com o cliente/negocio (contato, mensagem
--   automatica, imovel enviado/recusado, visita, proposta, mudanca de etapa,
--   nota, perda, reativacao). Responsavel em corretor_id (mesmo gatilho de
--   org_id da Fase 1).
-- * Copia os dados antigos: solicitacao_eventos (9) e negociacao_historico (2),
--   com metadata.legado = {tabela, id}. follow_ups NAO e copiada: e a agenda do
--   cron, e cada envio ja vira uma linha "mensagem_auto" em solicitacao_eventos.
-- * Gravacao dupla sem mexer nas rotas: gatilhos AFTER INSERT nas tabelas
--   antigas copiam cada linha nova para interacoes, na mesma transacao. Se a
--   copia falhar, a gravacao antiga segue (aviso no log).
-- * Correcao: follow_ups aceita status 'falhou' (o cron ja grava esse valor; o
--   check recusava e o follow-up ficava 'pendente', sendo reenviado a cada rodada).
-- Tabelas antigas intactas. Aditiva.
-- Reversao: supabase/reversao/0010_interacoes.sql

create table public.interacoes (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid references public.organizacoes(id),
  corretor_id     uuid references public.corretores(id) on delete set null,
  created_by      uuid references public.corretores(id) on delete set null,
  pessoa_id       uuid references public.pessoas(id) on delete set null,
  solicitacao_id  uuid references public.solicitacoes(id) on delete cascade,
  negociacao_id   uuid references public.negociacoes(id) on delete cascade,
  parceria_id     uuid references public.parcerias(id) on delete set null,
  imovel_id       uuid references public.imoveis(id) on delete set null,
  tipo            text not null check (tipo in (
                    'contato', 'mensagem_auto', 'follow_up', 'imovel_enviado', 'imovel_recusado',
                    'visita', 'proposta', 'mudanca_etapa', 'nota', 'perda', 'reativacao')),
  canal           text check (canal in ('whatsapp', 'telefone', 'email', 'presencial', 'sistema', 'outro')),
  resultado       text,
  detalhe         text,
  metadata        jsonb not null default '{}'::jsonb,
  ocorreu_em      timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  constraint interacoes_org_id_com_responsavel check (corretor_id is null or org_id is not null),
  constraint interacoes_tem_alvo check (solicitacao_id is not null or negociacao_id is not null
                                        or pessoa_id is not null or imovel_id is not null)
);
create index interacoes_org_id_idx on public.interacoes (org_id);
create index interacoes_corretor_idx on public.interacoes (corretor_id);
create index interacoes_solicitacao_idx on public.interacoes (solicitacao_id, ocorreu_em desc);
create index interacoes_negociacao_idx on public.interacoes (negociacao_id, ocorreu_em desc);
create index interacoes_pessoa_idx on public.interacoes (pessoa_id, ocorreu_em desc);
create index interacoes_imovel_idx on public.interacoes (imovel_id);
create index interacoes_parceria_idx on public.interacoes (parceria_id);
create unique index interacoes_legado_uidx on public.interacoes ((metadata #>> '{legado,tabela}'), (metadata #>> '{legado,id}'))
  where metadata ? 'legado';

create trigger trg_interacoes_org before insert or update of org_id, corretor_id on public.interacoes
  for each row execute function privado.tg_org_responsavel();

alter table public.interacoes enable row level security;

-- Proprio responsavel: le e registra. Dono/gestor/assistente leem a org; dono/gestor registram.
-- Historico e de acrescimo: so notas podem ser editadas/apagadas (pelo autor, ou pelo dono).
create policy interacoes_ler on public.interacoes for select to authenticated
  using (corretor_id = (select auth.uid())
         or privado.tenho_papel(org_id, '{dono,gestor,assistente}'));
create policy interacoes_inserir on public.interacoes for insert to authenticated
  with check ((corretor_id = (select auth.uid()) and privado.eh_membro_ativo(org_id, (select auth.uid())))
              or privado.tenho_papel(org_id, '{dono,gestor}'));
create policy interacoes_alterar on public.interacoes for update to authenticated
  using (tipo = 'nota' and (created_by = (select auth.uid()) or privado.tenho_papel(org_id, '{dono}')))
  with check (tipo = 'nota');
create policy interacoes_apagar on public.interacoes for delete to authenticated
  using (tipo = 'nota' and (created_by = (select auth.uid()) or privado.tenho_papel(org_id, '{dono}')));

-- Copia de uma linha de solicitacao_eventos (usada no backfill e no gatilho)
create function privado.interacao_de_solicitacao_evento(e public.solicitacao_eventos) returns void
language plpgsql security definer set search_path = '' as $$
declare s record;
begin
  select corretor_id, pessoa_id into s from public.solicitacoes where id = e.solicitacao_id;
  insert into public.interacoes (corretor_id, created_by, pessoa_id, solicitacao_id, imovel_id, tipo, canal,
                                 resultado, detalhe, metadata, ocorreu_em)
  values (coalesce(e.corretor_id, s.corretor_id), e.corretor_id, s.pessoa_id, e.solicitacao_id, e.imovel_id,
          case when e.tipo in ('contato', 'mensagem_auto', 'follow_up', 'imovel_enviado', 'imovel_recusado',
                               'visita', 'proposta', 'nota') then e.tipo else 'nota' end,
          case when e.canal in ('whatsapp', 'telefone', 'email', 'presencial', 'sistema') then e.canal
               when e.canal is null then null else 'outro' end,
          case e.sucesso when true then 'ok' when false then 'falhou' end,
          e.detalhe,
          coalesce(e.metadata, '{}'::jsonb)
            || jsonb_build_object('legado', jsonb_build_object('tabela', 'solicitacao_eventos', 'id', e.id))
            || case when e.tipo not in ('contato', 'mensagem_auto', 'follow_up', 'imovel_enviado', 'imovel_recusado',
                                        'visita', 'proposta', 'nota')
                    then jsonb_build_object('tipo_original', e.tipo) else '{}'::jsonb end
            || case when e.canal is not null and e.canal not in ('whatsapp', 'telefone', 'email', 'presencial', 'sistema')
                    then jsonb_build_object('canal_original', e.canal) else '{}'::jsonb end,
          e.created_at)
  on conflict do nothing;
end $$;

-- Copia de uma linha de negociacao_historico
create function privado.interacao_de_negociacao_historico(h public.negociacao_historico) returns void
language plpgsql security definer set search_path = '' as $$
declare n record;
begin
  select corretor_id, parceria_id into n from public.negociacoes where id = h.negociacao_id;
  insert into public.interacoes (corretor_id, created_by, negociacao_id, parceria_id, tipo, canal, detalhe,
                                 metadata, ocorreu_em)
  values (n.corretor_id, h.movido_por, h.negociacao_id, n.parceria_id, 'mudanca_etapa', 'sistema',
          coalesce(h.coluna_anterior, '?') || ' -> ' || coalesce(h.coluna_nova, '?')
            || coalesce(': ' || nullif(btrim(h.notas), ''), ''),
          jsonb_build_object('de', h.coluna_anterior, 'para', h.coluna_nova,
                             'legado', jsonb_build_object('tabela', 'negociacao_historico', 'id', h.id)),
          h.created_at)
  on conflict do nothing;
end $$;

revoke execute on function privado.interacao_de_solicitacao_evento(public.solicitacao_eventos),
                         privado.interacao_de_negociacao_historico(public.negociacao_historico)
  from public, anon, authenticated;

-- Gatilhos de gravacao dupla (nao derrubam a gravacao antiga)
create function privado.tg_copiar_para_interacoes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    if tg_table_name = 'solicitacao_eventos' then
      perform privado.interacao_de_solicitacao_evento(new);
    elsif tg_table_name = 'negociacao_historico' then
      perform privado.interacao_de_negociacao_historico(new);
    end if;
  exception when others then
    raise warning 'interacoes: copia de %.% falhou: %', tg_table_name, new.id, sqlerrm;
  end;
  return null;
end $$;
revoke execute on function privado.tg_copiar_para_interacoes() from public, anon, authenticated;

create trigger trg_solicitacao_eventos_interacoes after insert on public.solicitacao_eventos
  for each row execute function privado.tg_copiar_para_interacoes();
create trigger trg_negociacao_historico_interacoes after insert on public.negociacao_historico
  for each row execute function privado.tg_copiar_para_interacoes();

-- Backfill (idempotente pelo indice unico de legado)
do $
declare e public.solicitacao_eventos; h public.negociacao_historico;
begin
  for e in select * from public.solicitacao_eventos order by created_at loop
    perform privado.interacao_de_solicitacao_evento(e);
  end loop;
  for h in select * from public.negociacao_historico order by created_at loop
    perform privado.interacao_de_negociacao_historico(h);
  end loop;
end $;

-- Correcao do status do follow-up
alter table public.follow_ups drop constraint if exists follow_ups_status_check;
alter table public.follow_ups add constraint follow_ups_status_check
  check (status = any (array['pendente', 'enviado', 'encerrado', 'falhou']));
