-- PRD 4.1 (extras + varios bairros), PRD 4.2 (aceite mutuo) e policies de negociacoes.
-- Executado no Supabase em 2026-11-30. Re-executavel.

alter table public.imoveis add column if not exists piscina boolean not null default false;
alter table public.imoveis add column if not exists mobiliado boolean not null default false;
-- quintal ja existia como imoveis.tem_quintal

alter table public.solicitacoes add column if not exists bairros_desejados text[];
alter table public.solicitacoes add column if not exists quer_piscina boolean not null default false;
alter table public.solicitacoes add column if not exists quer_mobiliado boolean not null default false;
alter table public.solicitacoes add column if not exists quer_quintal boolean not null default false;

-- Cada lado registra o aceite; parceria so nasce com os dois (rota /api/matches/[id]/aceitar)
alter table public.matches add column if not exists aceite_imovel_em timestamptz;
alter table public.matches add column if not exists aceite_solicitacao_em timestamptz;

-- negociacoes tinha RLS ligado e nenhuma policy: o CRM de parcerias vinha sempre vazio
drop policy if exists negociacoes_dono_select on public.negociacoes;
drop policy if exists negociacoes_dono_update on public.negociacoes;
drop policy if exists negociacoes_dono_delete on public.negociacoes;
create policy negociacoes_dono_select on public.negociacoes for select using (corretor_id = auth.uid());
create policy negociacoes_dono_update on public.negociacoes for update using (corretor_id = auth.uid()) with check (corretor_id = auth.uid());
create policy negociacoes_dono_delete on public.negociacoes for delete using (corretor_id = auth.uid());
