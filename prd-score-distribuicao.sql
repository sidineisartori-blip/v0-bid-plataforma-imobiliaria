-- PRD 3.1/3.2 (atribuicao e gestor sugerido), 5.1 (regra 2x), 5.3 (alerta admin),
-- 6 (score), 6.1 (strikes). Executado no Supabase em 2026-12-01. Re-executavel.

-- notificacoes nunca teve a coluna rota, mas o codigo gravava: insert falhava calado
alter table public.notificacoes add column if not exists rota text;

-- Score do corretor (PRD 6): Score = A*0.50 + V*0.25 + Q*0.25, de 0 a 100
alter table public.corretores add column if not exists score numeric(5,1) not null default 50;
alter table public.corretores add column if not exists score_a numeric(5,1);
alter table public.corretores add column if not exists score_v numeric(5,1);
alter table public.corretores add column if not exists score_q numeric(5,1);
alter table public.corretores add column if not exists score_calculado_em timestamptz;
-- Strikes (PRD 6.1)
alter table public.corretores add column if not exists strikes int not null default 0;
alter table public.corretores add column if not exists strike_em timestamptz;
alter table public.corretores add column if not exists leads_bloqueados_ate timestamptz;

create table if not exists public.corretor_strikes (
  id uuid primary key default gen_random_uuid(),
  corretor_id uuid not null references public.corretores(id) on delete cascade,
  imovel_id uuid references public.imoveis(id) on delete set null,
  motivo text not null,
  registrado_por text,
  created_at timestamptz not null default now()
);
alter table public.corretor_strikes enable row level security;
drop policy if exists corretor_strikes_dono on public.corretor_strikes;
create policy corretor_strikes_dono on public.corretor_strikes for select using (corretor_id = auth.uid());

-- Nota do cliente (Q do score): link unico enviado ao proprietario/solicitante
create table if not exists public.avaliacoes_cliente (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  corretor_id uuid not null references public.corretores(id) on delete cascade,
  origem text not null check (origem in ('proprietario', 'solicitante')),
  imovel_id uuid references public.imoveis(id) on delete set null,
  solicitacao_id uuid references public.solicitacoes(id) on delete set null,
  parceria_id uuid references public.parcerias(id) on delete set null,
  nota int check (nota between 1 and 5),
  comentario text,
  respondida_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.avaliacoes_cliente enable row level security;
drop policy if exists avaliacoes_cliente_dono on public.avaliacoes_cliente;
create policy avaliacoes_cliente_dono on public.avaliacoes_cliente for select using (corretor_id = auth.uid());

-- Atribuicao e gestor sugerido (PRD 3.1 / 3.2 / 6.0.1)
alter table public.imoveis add column if not exists source text;
alter table public.imoveis add column if not exists atribuido_em timestamptz;
alter table public.imoveis add column if not exists gestor_token uuid unique;
alter table public.imoveis add column if not exists gestor_recusados uuid[] not null default '{}';
alter table public.imoveis add column if not exists gestor_status text;
alter table public.solicitacoes add column if not exists atribuido_em timestamptz;

-- Alertas do painel admin (PRD 5.3): lead sem corretor elegivel
create table if not exists public.alertas_admin (
  id uuid primary key default gen_random_uuid(),
  tipo text not null,
  titulo text not null,
  mensagem text,
  imovel_id uuid references public.imoveis(id) on delete cascade,
  solicitacao_id uuid references public.solicitacoes(id) on delete cascade,
  resolvido boolean not null default false,
  resolvido_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.alertas_admin enable row level security;
-- sem policies: so o servidor (service role) le e escreve

create index if not exists idx_solicitacoes_corretor_atrib on public.solicitacoes (corretor_id, atribuido_em);
create index if not exists idx_imoveis_corretor_atrib on public.imoveis (corretor_id, atribuido_em);

select 'ok' as resultado;

-- Site publico do corretor (/corretor/[slug] e /site) pedia estas colunas e respondia 404
alter table public.corretores add column if not exists instagram text;
alter table public.corretores add column if not exists linkedin text;
alter table public.corretores add column if not exists facebook text;
