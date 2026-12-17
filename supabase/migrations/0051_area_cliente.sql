-- 0051 — Área do cliente no site: links de acesso pessoais (sem senha).
-- Aditiva: só uma tabela nova. Ninguém de fora lê nem grava nela — só o servidor
-- (service role) nas rotas /api/site/acesso e /api/site/area. O link guarda apenas
-- o hash do código (sha-256); o código em si só existe na mensagem enviada ao cliente.

create table if not exists public.cliente_acessos (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  corretor_id uuid not null references public.corretores(id) on delete cascade,
  fone_chave text not null,               -- DDD + 8 últimos dígitos do WhatsApp do cliente
  origem text not null check (origem in ('site', 'corretor')),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default now() + interval '30 days',
  ultimo_uso_em timestamptz
);
create index if not exists cliente_acessos_corretor_fone_idx on public.cliente_acessos (corretor_id, fone_chave, criado_em desc);

alter table public.cliente_acessos enable row level security;
-- Sem políticas de propósito: anon e authenticated não enxergam nada.
revoke all on public.cliente_acessos from anon, authenticated;
