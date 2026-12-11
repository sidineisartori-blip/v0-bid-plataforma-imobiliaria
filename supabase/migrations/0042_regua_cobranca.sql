-- 0042: régua de cobrança automática (benchmark Superlógica, P2 item 5). Só aditiva.
--
-- A imobiliária escolhe um de três modelos prontos (sem editor de texto, sem dias livres):
--   suave  -> no dia do vencimento e 3 dias depois
--   padrao -> 3 dias antes, no dia e 5 dias depois
--   firme  -> o padrão e mais 15 dias depois
-- Sem linha em regua_cobranca = régua desligada (o padrão). Só dono e financeiro escolhem.
-- Quem envia é a rota /api/cron/regua-cobranca (service role), uma vez por dia, de segunda
-- a sábado às 10h de Brasília. Cada etapa de cada cobrança sai no máximo uma vez (unique).

create table public.regua_cobranca (
  org_id     uuid primary key references public.organizacoes(id) on delete cascade,
  modelo     text not null check (modelo in ('suave', 'padrao', 'firme')),
  ligada_por uuid default auth.uid() references public.corretores(id) on delete set null,
  ligada_em  timestamptz not null default now()
);

alter table public.regua_cobranca enable row level security;

-- Todos da imobiliária veem qual modelo está ligado
create policy regua_ler on public.regua_cobranca for select to authenticated
  using (privado.papel_de(org_id, auth.uid()) is not null);
create policy regua_escolher on public.regua_cobranca for insert to authenticated
  with check (ligada_por = auth.uid() and privado.tenho_papel(org_id, array['dono', 'financeiro']));
create policy regua_trocar on public.regua_cobranca for update to authenticated
  using (privado.tenho_papel(org_id, array['dono', 'financeiro']))
  with check (ligada_por = auth.uid() and privado.tenho_papel(org_id, array['dono', 'financeiro']));
create policy regua_desligar on public.regua_cobranca for delete to authenticated
  using (privado.tenho_papel(org_id, array['dono', 'financeiro']));

revoke all on public.regua_cobranca from anon;

-- Registro de cada envio da régua. Só o servidor (service role) escreve.
create table public.regua_cobranca_envios (
  id         uuid primary key default gen_random_uuid(),
  parcela_id uuid not null references public.contrato_parcelas(id) on delete cascade,
  etapa      text not null check (etapa in ('antes_3', 'no_dia', 'depois_3', 'depois_5', 'depois_15')),
  canal      text check (canal in ('whatsapp', 'email')),
  status     text not null default 'enviando'
             check (status in ('enviando', 'enviada', 'erro', 'sem_contato', 'optout')),
  erro       text check (char_length(erro) <= 300),
  criado_em  timestamptz not null default now(),
  unique (parcela_id, etapa)
);

alter table public.regua_cobranca_envios enable row level security;

-- Quem vê a cobrança vê os envios dela (a RLS de contrato_parcelas decide)
create policy regua_envios_ler on public.regua_cobranca_envios for select to authenticated
  using (exists (select 1 from public.contrato_parcelas p where p.id = parcela_id));

revoke all on public.regua_cobranca_envios from anon;
revoke insert, update, delete on public.regua_cobranca_envios from authenticated;

-- Agendamento: 13h UTC = 10h em Brasília, segunda a sábado
select cron.schedule('bid-regua-cobranca', '0 13 * * 1-6', $$select privado.chamar_rota_cron('regua-cobranca')$$);
