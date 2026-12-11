-- 0041 — Benchmark Superlógica, P1: checklist do contrato de locação e histórico dos lembretes de cobrança
--
-- 1. contrato_checklist: um item marcado = uma linha (contrato, fase, item). A lista de itens é fixa
--    no código (modules/financeiro/regras/checklist-contrato.ts); o corretor só marca e desmarca.
--    Lê quem lê o contrato (a RLS de contratos vale dentro do exists). Marca e desmarca quem
--    altera o contrato: o corretor dono ou dono/financeiro da imobiliária (mesma regra de org_alterar).
-- 2. cobranca_lembretes: cada clique em "Lembrar pelo WhatsApp" grava uma linha. Só inserção:
--    sem update nem delete pelo app (é histórico). Lê quem lê a cobrança.
-- Só aditiva: duas tabelas novas, nenhuma tabela, política ou função existente muda.
-- Reversão: supabase/reversao/0041_contrato_checklist_lembretes_reverter.sql

-- 1. Checklist do contrato -------------------------------------------------------------------
create table public.contrato_checklist (
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  fase        text not null check (fase in ('entrada', 'saida')),
  item        text not null check (item ~ '^[a-z_]{3,40}$'),
  feito_por   uuid not null default auth.uid(),
  feito_em    timestamptz not null default now(),
  primary key (contrato_id, fase, item)
);
comment on table public.contrato_checklist is 'Itens marcados do checklist de entrada/saída do contrato (0041). Itens fixos no código.';
alter table public.contrato_checklist enable row level security;

create policy checklist_ler on public.contrato_checklist for select to authenticated
  using (exists (select 1 from public.contratos c where c.id = contrato_id));

create policy checklist_marcar on public.contrato_checklist for insert to authenticated
  with check (
    feito_por = (select auth.uid())
    and exists (select 1 from public.contratos c where c.id = contrato_id
                and (c.corretor_id = (select auth.uid()) or privado.tenho_papel(c.org_id, '{dono,financeiro}'::text[])))
  );

create policy checklist_desmarcar on public.contrato_checklist for delete to authenticated
  using (exists (select 1 from public.contratos c where c.id = contrato_id
                 and (c.corretor_id = (select auth.uid()) or privado.tenho_papel(c.org_id, '{dono,financeiro}'::text[]))));

revoke all on public.contrato_checklist from anon;
revoke update on public.contrato_checklist from authenticated;

-- 2. Histórico dos lembretes de cobrança ------------------------------------------------------
create table public.cobranca_lembretes (
  id          uuid primary key default gen_random_uuid(),
  parcela_id  uuid not null references public.contrato_parcelas(id) on delete cascade,
  canal       text not null default 'whatsapp' check (canal in ('whatsapp')),
  enviado_por uuid not null default auth.uid(),
  enviado_em  timestamptz not null default now()
);
comment on table public.cobranca_lembretes is 'Cada lembrete de cobrança aberto pelo app (0041). Só inserção.';
create index cobranca_lembretes_parcela on public.cobranca_lembretes (parcela_id, enviado_em desc);
alter table public.cobranca_lembretes enable row level security;

create policy lembretes_ler on public.cobranca_lembretes for select to authenticated
  using (exists (select 1 from public.contrato_parcelas p where p.id = parcela_id));

create policy lembretes_registrar on public.cobranca_lembretes for insert to authenticated
  with check (
    enviado_por = (select auth.uid())
    and exists (select 1 from public.contrato_parcelas p where p.id = parcela_id and p.tipo = 'aluguel')
  );

revoke all on public.cobranca_lembretes from anon;
revoke update, delete on public.cobranca_lembretes from authenticated;
