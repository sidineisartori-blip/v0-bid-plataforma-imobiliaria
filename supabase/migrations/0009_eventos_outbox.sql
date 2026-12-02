-- 0009 — Eventos: outbox transacional (Fase 1, Etapa 7; plano 13.3)
--
-- * eventos_outbox: um evento por fato de negocio, gravado na MESMA transacao
--   do registro (gatilho AFTER). chave_idempotencia unica: publicar duas vezes
--   nao duplica.
-- * eventos_entregas: uma linha por (evento, consumidor). Reprocessar so repete
--   quem falhou.
-- * eventos_erros_publicacao: se gravar o evento falhar, o negocio segue e o
--   erro fica registrado; a reconciliacao republica depois.
-- * notificacoes.evento_id + indice unico (evento_id, corretor_id): o consumidor
--   nao cria a mesma notificacao duas vezes.
-- * Piloto: matches INSERT -> match.criado.
-- Tudo so service role (RLS ligada, sem politica). Aditiva.
-- Reversao: supabase/reversao/0009_eventos_outbox.sql

create table public.eventos_outbox (
  id                    uuid primary key default gen_random_uuid(),
  tipo                  text not null,
  chave_idempotencia    text not null unique,
  org_id                uuid references public.organizacoes(id) on delete set null,
  agregado              text not null,
  agregado_id           uuid,
  payload               jsonb not null default '{}'::jsonb,
  origem                text not null default 'gatilho'
                          check (origem in ('gatilho', 'reconciliacao', 'manual')),
  status                text not null default 'pendente'
                          check (status in ('pendente', 'processando', 'processado', 'falhou', 'descartado')),
  tentativas            integer not null default 0,
  proxima_tentativa_em  timestamptz not null default now(),
  ultimo_erro           text,
  processado_em         timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index eventos_outbox_fila_idx on public.eventos_outbox (proxima_tentativa_em)
  where status in ('pendente', 'processando');
create index eventos_outbox_status_idx on public.eventos_outbox (status, created_at desc);
create index eventos_outbox_agregado_idx on public.eventos_outbox (agregado, agregado_id);
create index eventos_outbox_org_idx on public.eventos_outbox (org_id);

create table public.eventos_entregas (
  id          uuid primary key default gen_random_uuid(),
  evento_id   uuid not null references public.eventos_outbox(id) on delete cascade,
  consumidor  text not null,
  status      text not null default 'pendente' check (status in ('pendente', 'processado', 'falhou')),
  tentativas  integer not null default 0,
  erro        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (evento_id, consumidor)
);

create table public.eventos_erros_publicacao (
  id           uuid primary key default gen_random_uuid(),
  tipo         text not null,
  agregado     text,
  agregado_id  uuid,
  erro         text,
  created_at   timestamptz not null default now()
);
create index eventos_erros_publicacao_created_idx on public.eventos_erros_publicacao (created_at desc);

alter table public.notificacoes
  add column evento_id uuid references public.eventos_outbox(id) on delete set null;
create unique index notificacoes_evento_corretor_uidx
  on public.notificacoes (evento_id, corretor_id) where evento_id is not null;

alter table public.eventos_outbox enable row level security;
alter table public.eventos_entregas enable row level security;
alter table public.eventos_erros_publicacao enable row level security;
revoke all on public.eventos_outbox, public.eventos_entregas, public.eventos_erros_publicacao from anon, authenticated;

-- Publica (idempotente). Devolve o id novo, ou null se a chave ja existia.
create function privado.publicar_evento(
  p_tipo text, p_chave text, p_org uuid, p_agregado text, p_agregado_id uuid,
  p_payload jsonb, p_origem text default 'gatilho'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.eventos_outbox (tipo, chave_idempotencia, org_id, agregado, agregado_id, payload, origem)
  values (p_tipo, p_chave, p_org, p_agregado, p_agregado_id, coalesce(p_payload, '{}'::jsonb), p_origem)
  on conflict (chave_idempotencia) do nothing
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function privado.publicar_evento(text, text, uuid, text, uuid, jsonb, text) from public, anon, authenticated;

-- Gatilho piloto: matches INSERT -> match.criado. Falha ao publicar nao derruba o match.
create function privado.tg_evento_match_criado() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  begin
    perform privado.publicar_evento(
      'match.criado', 'match.criado:' || new.id, coalesce(new.org_imovel_id, new.org_solicitacao_id),
      'matches', new.id,
      jsonb_build_object('match_id', new.id, 'imovel_id', new.imovel_id, 'solicitacao_id', new.solicitacao_id,
                         'score', new.score, 'tipo', new.tipo,
                         'org_imovel_id', new.org_imovel_id, 'org_solicitacao_id', new.org_solicitacao_id));
  exception when others then
    begin
      insert into public.eventos_erros_publicacao (tipo, agregado, agregado_id, erro)
      values ('match.criado', 'matches', new.id, sqlerrm);
    exception when others then
      raise warning 'match.criado nao publicado (%): %', new.id, sqlerrm;
    end;
  end;
  return null;
end $$;
revoke execute on function privado.tg_evento_match_criado() from public, anon, authenticated;

create trigger trg_matches_evento_criado
  after insert on public.matches
  for each row execute function privado.tg_evento_match_criado();

-- Fila: reserva ate p_limite eventos vencidos (pendentes, ou "processando" com a
-- reserva expirada apos 10 min, caso o processador tenha caido no meio).
create function public.eventos_reservar(p_limite integer default 50)
returns setof public.eventos_outbox
language sql security invoker set search_path = '' as $$
  update public.eventos_outbox e
     set status = 'processando', updated_at = now(), proxima_tentativa_em = now() + interval '10 minutes'
   where e.id in (
     select id from public.eventos_outbox
      where status in ('pendente', 'processando') and proxima_tentativa_em <= now()
      order by proxima_tentativa_em
      limit greatest(1, least(p_limite, 200))
      for update skip locked)
  returning e.*;
$$;
revoke execute on function public.eventos_reservar(integer) from public, anon, authenticated;
grant execute on function public.eventos_reservar(integer) to service_role;

-- Reconciliacao: matches criados desde o primeiro evento (e ha mais de 1 min)
-- que nao tem match.criado. Devolve quantos republicou.
create function public.eventos_reconciliar()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_desde timestamptz; v_n integer := 0; r record;
begin
  select min(created_at) into v_desde from public.eventos_outbox;
  if v_desde is null then return 0; end if;
  for r in
    select m.* from public.matches m
     where m.created_at >= v_desde and m.created_at < now() - interval '1 minute'
       and not exists (select 1 from public.eventos_outbox o
                        where o.chave_idempotencia = 'match.criado:' || m.id)
  loop
    if privado.publicar_evento(
         'match.criado', 'match.criado:' || r.id, coalesce(r.org_imovel_id, r.org_solicitacao_id),
         'matches', r.id,
         jsonb_build_object('match_id', r.id, 'imovel_id', r.imovel_id, 'solicitacao_id', r.solicitacao_id,
                            'score', r.score, 'tipo', r.tipo,
                            'org_imovel_id', r.org_imovel_id, 'org_solicitacao_id', r.org_solicitacao_id),
         'reconciliacao') is not null then
      v_n := v_n + 1;
    end if;
  end loop;
  return v_n;
end $$;
revoke execute on function public.eventos_reconciliar() from public, anon, authenticated;
grant execute on function public.eventos_reconciliar() to service_role;
