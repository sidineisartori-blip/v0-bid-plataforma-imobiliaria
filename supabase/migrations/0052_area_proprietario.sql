-- 0052 — Área do proprietário no site + contadores do imóvel. Aditiva.
-- 1) cliente_acessos ganha o perfil do link (cliente que procura | proprietário).
-- 2) imovel_metricas_dia: visualizações da página do imóvel e cliques de contato, por dia.
--    Só números agregados: sem IP, sem cookie, sem identificar o visitante.
-- 3) imovel_registrar_metrica: soma 1 no dia; só o servidor (service role) chama.

alter table public.cliente_acessos
  add column if not exists perfil text not null default 'cliente';
alter table public.cliente_acessos drop constraint if exists cliente_acessos_perfil_check;
alter table public.cliente_acessos add constraint cliente_acessos_perfil_check check (perfil in ('cliente', 'proprietario'));

create table if not exists public.imovel_metricas_dia (
  imovel_id uuid not null references public.imoveis(id) on delete cascade,
  dia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  visualizacoes integer not null default 0,
  contatos integer not null default 0,
  primary key (imovel_id, dia)
);
alter table public.imovel_metricas_dia enable row level security;
revoke all on public.imovel_metricas_dia from anon, authenticated;
grant select on public.imovel_metricas_dia to authenticated;
drop policy if exists imovel_metricas_dia_dono on public.imovel_metricas_dia;
create policy imovel_metricas_dia_dono on public.imovel_metricas_dia for select to authenticated
  using (exists (select 1 from public.imoveis i where i.id = imovel_id and i.corretor_id = (select auth.uid())));

create or replace function public.imovel_registrar_metrica(p_imovel uuid, p_tipo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_tipo not in ('visualizacao', 'contato') then return; end if;
  if not exists (select 1 from public.imoveis where id = p_imovel and publico_no_site) then return; end if;
  insert into public.imovel_metricas_dia as m (imovel_id, visualizacoes, contatos)
  values (p_imovel, (p_tipo = 'visualizacao')::int, (p_tipo = 'contato')::int)
  on conflict (imovel_id, dia) do update
    set visualizacoes = m.visualizacoes + excluded.visualizacoes,
        contatos = m.contatos + excluded.contatos;
end $$;
revoke all on function public.imovel_registrar_metrica(uuid, text) from public, anon, authenticated;
grant execute on function public.imovel_registrar_metrica(uuid, text) to service_role;
