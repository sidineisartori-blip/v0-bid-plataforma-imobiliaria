-- 0036 — Fase 5, Etapa 1: gateway de IA — registro de uso e limite por imobiliaria (FASE-5-PLANO 1.1; D3, D5)
--
-- Cada chamada a IA feita pelo servidor (modules/intelligence) fica registrada em ia_uso: quem,
-- quando, para que (caso), modelo, tokens, custo em dolar e situacao. O texto enviado e o texto
-- gerado NAO sao guardados (D5). O limite do mes por imobiliaria (D3, padrao 100) fica em
-- organizacoes.ia_limite_mes e e conferido por ia_uso_mes() antes de cada chamada.
-- Leitura: o corretor ve o proprio uso; dono e gestor veem o da imobiliaria. Escrita so por
-- ia_registrar (security definer), com a org tirada da membresia ativa de quem chama.
-- So aditiva. Reversao: supabase/reversao/0036_ia_uso.sql

-- 1. Limite por imobiliaria ---------------------------------------------------------------
alter table public.organizacoes
  add column ia_limite_mes integer not null default 100 check (ia_limite_mes between 0 and 100000);
comment on column public.organizacoes.ia_limite_mes is 'Usos de IA por mes (0036, D3). Contam os usos com situacao ok ou recusado.';

-- 2. Registro de uso -------------------------------------------------------------------------
create table public.ia_uso (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizacoes(id) on delete cascade,
  usuario_id     uuid not null,
  caso           text not null check (caso in ('anuncio', 'mensagem', 'resumo', 'teste')),
  modelo         text not null check (length(modelo) between 1 and 80),
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_saida   integer not null default 0 check (tokens_saida >= 0),
  custo_usd      numeric(10,5) not null default 0 check (custo_usd >= 0 and custo_usd < 100),
  situacao       text not null check (situacao in ('ok', 'recusado', 'erro', 'limite')),
  created_at     timestamptz not null default now()
);
comment on table public.ia_uso is 'Uso da IA (0036). Sem o texto enviado nem o gerado (D5). Escrita so por ia_registrar.';
create index ia_uso_org_data on public.ia_uso (org_id, created_at desc);
create index ia_uso_usuario_data on public.ia_uso (usuario_id, created_at desc);
alter table public.ia_uso enable row level security;
create policy ia_uso_ler on public.ia_uso for select to authenticated
  using (usuario_id = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}'::text[]));
revoke insert, update, delete on public.ia_uso from anon, authenticated;

-- 3. Uso do mes da imobiliaria de quem chama ----------------------------------------------------
-- Mes em Sao Paulo. Contam ok e recusado (a recusa tambem pode ter custo).
create function public.ia_uso_mes()
returns table (usados integer, limite integer, meus integer)
language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_org uuid; v_ini timestamptz;
begin
  if v_uid is null then raise exception 'Entre para usar a IA.' using errcode = '42501'; end if;
  v_org := privado.org_do_corretor(v_uid);
  if v_org is null then raise exception 'Voce nao faz parte de uma imobiliaria ativa.' using errcode = '42501'; end if;
  v_ini := (date_trunc('month', privado.hoje_sp()::timestamp)) at time zone 'America/Sao_Paulo';
  return query
  select (select count(*)::int from public.ia_uso u
           where u.org_id = v_org and u.created_at >= v_ini and u.situacao in ('ok', 'recusado')),
         (select o.ia_limite_mes from public.organizacoes o where o.id = v_org),
         (select count(*)::int from public.ia_uso u
           where u.org_id = v_org and u.usuario_id = v_uid and u.created_at >= v_ini and u.situacao in ('ok', 'recusado'));
end $$;
revoke execute on function public.ia_uso_mes() from public, anon;
grant execute on function public.ia_uso_mes() to authenticated;

-- 4. Registrar uma chamada (o servidor chama depois da resposta da IA) ----------------------------
create function public.ia_registrar(p_caso text, p_modelo text, p_tokens_entrada integer, p_tokens_saida integer,
                                    p_custo_usd numeric, p_situacao text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_org uuid; v_id uuid;
begin
  if v_uid is null then raise exception 'Entre para usar a IA.' using errcode = '42501'; end if;
  v_org := privado.org_do_corretor(v_uid);
  if v_org is null then raise exception 'Voce nao faz parte de uma imobiliaria ativa.' using errcode = '42501'; end if;
  if p_caso is null or p_caso not in ('anuncio', 'mensagem', 'resumo', 'teste')
     or p_situacao is null or p_situacao not in ('ok', 'recusado', 'erro', 'limite')
     or p_modelo is null or length(p_modelo) not between 1 and 80
     or coalesce(p_tokens_entrada, -1) < 0 or coalesce(p_tokens_saida, -1) < 0
     or coalesce(p_custo_usd, -1) < 0 or p_custo_usd >= 100 then
    raise exception 'Registro de uso da IA invalido.' using errcode = 'P0001';
  end if;
  insert into public.ia_uso (org_id, usuario_id, caso, modelo, tokens_entrada, tokens_saida, custo_usd, situacao)
  values (v_org, v_uid, p_caso, p_modelo, p_tokens_entrada, p_tokens_saida, round(p_custo_usd, 5), p_situacao)
  returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.ia_registrar(text, text, integer, integer, numeric, text) from public, anon;
grant execute on function public.ia_registrar(text, text, integer, integer, numeric, text) to authenticated;
