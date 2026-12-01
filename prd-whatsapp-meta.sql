-- WhatsApp oficial (Meta): historico, opt-out (SAIR) e consentimento. Executado em 2026-12-01. Re-executavel.

create table if not exists public.whatsapp_mensagens (
  id uuid primary key default gen_random_uuid(),
  telefone text not null,
  direcao text not null check (direcao in ('entrada', 'saida')),
  modelo text,
  conteudo text,
  wa_message_id text unique,
  status text,
  erro text,
  imovel_id uuid references public.imoveis(id) on delete set null,
  solicitacao_id uuid references public.solicitacoes(id) on delete set null,
  match_id uuid references public.matches(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_whatsapp_mensagens_tel on public.whatsapp_mensagens (telefone, created_at desc);
alter table public.whatsapp_mensagens enable row level security;
-- sem policies: so o servidor le e escreve

create table if not exists public.whatsapp_optout (
  telefone text primary key,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_optout enable row level security;

-- Consentimento do cliente para avisos automaticos (Meta e LGPD)
alter table public.solicitacoes add column if not exists whatsapp_optin boolean not null default false;
alter table public.imoveis add column if not exists whatsapp_optin boolean not null default false;

select 'ok' as resultado;
