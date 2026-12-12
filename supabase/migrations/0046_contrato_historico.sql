-- 0046 — Histórico do contrato (pedido do dono em 12/12: "sim é necessario o historico do contrato")
--
-- Uma linha por acontecimento do contrato. Duas origens:
--   'manual'      — nota escrita no BID por quem vê o contrato (corretor, gestor, financeiro, dono);
--   'superlogica' — registros importados do histórico da Superlógica na virada (só pelo servidor,
--                   com a chave de serviço; o app não grava essa origem).
-- É histórico: só inserção. Sem update nem delete pelo app.
-- Lê quem lê o contrato (a RLS de contratos vale dentro do exists, inclusive para ex-membros).
-- Só aditiva: uma tabela nova; nenhuma tabela, política ou função existente muda.
-- Reversão: supabase/reversao/0046_contrato_historico_reverter.sql

create table public.contrato_historico (
  id           uuid primary key default gen_random_uuid(),
  contrato_id  uuid not null references public.contratos(id) on delete cascade,
  ocorrido_em  timestamptz not null default now(),
  texto        text not null check (char_length(btrim(texto)) between 1 and 2000),
  origem       text not null default 'manual' check (origem in ('manual', 'superlogica')),
  autor_id     uuid default auth.uid(),
  autor_nome   text check (autor_nome is null or char_length(autor_nome) <= 120),
  criado_em    timestamptz not null default now(),
  check (origem <> 'manual' or autor_id is not null)
);
comment on table public.contrato_historico is 'Histórico do contrato: notas do BID e registros importados da Superlógica (0046). Só inserção.';
create index contrato_historico_contrato on public.contrato_historico (contrato_id, ocorrido_em desc);
alter table public.contrato_historico enable row level security;

create policy historico_ler on public.contrato_historico for select to authenticated
  using (exists (select 1 from public.contratos c where c.id = contrato_id));

create policy historico_anotar on public.contrato_historico for insert to authenticated
  with check (
    origem = 'manual'
    and autor_id = (select auth.uid())
    and autor_nome is null
    and ocorrido_em >= now() - interval '5 minutes'
    and ocorrido_em <= now() + interval '5 minutes'
    and exists (select 1 from public.contratos c where c.id = contrato_id)
  );

revoke all on public.contrato_historico from anon;
revoke update, delete on public.contrato_historico from authenticated;
