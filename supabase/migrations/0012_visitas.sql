-- 0012 — Visitas (Fase 2, Etapa 2)
--
-- * visitas: agendar, realizar (feedback e interesse do cliente), cancelar,
--   nao compareceu. Responsavel em corretor_id (gatilho de org_id da Fase 1).
-- * Parceria: visita ligada a um negocio em parceria carrega parceria_id. O
--   corretor do outro lado LE a visita (so depois de dados_liberados), mas nao
--   altera.
-- * Na mesma transacao: linha em interacoes (agendada / mudanca de status) e
--   evento visita.agendada no outbox (aviso no app ao parceiro).
-- Aditiva. Reversao: supabase/reversao/0012_visitas.sql

create table public.visitas (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid references public.organizacoes(id),
  corretor_id       uuid references public.corretores(id) on delete set null,
  created_by        uuid references public.corretores(id) on delete set null,
  pessoa_id         uuid references public.pessoas(id) on delete set null,
  solicitacao_id    uuid references public.solicitacoes(id) on delete set null,
  negociacao_id     uuid references public.negociacoes(id) on delete set null,
  parceria_id       uuid references public.parcerias(id) on delete set null,
  imovel_id         uuid not null references public.imoveis(id) on delete cascade,
  agendada_para     timestamptz not null,
  duracao_min       integer not null default 60 check (duracao_min between 10 and 480),
  local_encontro    text,
  status            text not null default 'agendada'
                      check (status in ('agendada', 'realizada', 'cancelada', 'nao_compareceu')),
  feedback_cliente  text,
  interesse         smallint check (interesse between 1 and 5),
  observacoes       text,
  motivo_cancelamento text,
  concluida_em      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint visitas_org_id_com_responsavel check (corretor_id is null or org_id is not null)
);
create index visitas_org_id_idx on public.visitas (org_id);
create index visitas_corretor_agenda_idx on public.visitas (corretor_id, agendada_para);
create index visitas_parceria_idx on public.visitas (parceria_id);
create index visitas_solicitacao_idx on public.visitas (solicitacao_id);
create index visitas_negociacao_idx on public.visitas (negociacao_id);
create index visitas_imovel_idx on public.visitas (imovel_id);
create index visitas_pessoa_idx on public.visitas (pessoa_id);

create trigger trg_visitas_org before insert or update of org_id, corretor_id on public.visitas
  for each row execute function privado.tg_org_responsavel();
create trigger trg_visitas_updated_at before update on public.visitas
  for each row execute function public.update_updated_at();

-- O usuario e uma das partes da parceria (com os dados ja liberados)?
create function privado.sou_parte_da_parceria(p_parceria uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_parceria is not null and exists (
    select 1 from public.parcerias p
    where p.id = p_parceria and p.dados_liberados
      and (select auth.uid()) in (p.corretor_proponente_id, p.corretor_receptor_id))
$$;
revoke execute on function privado.sou_parte_da_parceria(uuid) from public, anon;
grant execute on function privado.sou_parte_da_parceria(uuid) to authenticated, service_role;

alter table public.visitas enable row level security;

create policy visitas_ler on public.visitas for select to authenticated
  using (corretor_id = (select auth.uid())
         or privado.tenho_papel(org_id, '{dono,gestor,assistente}')
         or privado.sou_parte_da_parceria(parceria_id));
create policy visitas_inserir on public.visitas for insert to authenticated
  with check (((corretor_id = (select auth.uid()) and privado.eh_membro_ativo(org_id, (select auth.uid())))
               or privado.tenho_papel(org_id, '{dono,gestor}'))
              and (parceria_id is null or privado.sou_parte_da_parceria(parceria_id)));
create policy visitas_alterar on public.visitas for update to authenticated
  using (corretor_id = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}'))
  with check (parceria_id is null or privado.sou_parte_da_parceria(parceria_id));
create policy visitas_apagar on public.visitas for delete to authenticated
  using (privado.tenho_papel(org_id, '{dono}'));

-- Historico + evento, na mesma transacao (falha aqui nao derruba a visita)
create function privado.tg_visita_registrar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_detalhe text;
begin
  begin
    if tg_op = 'INSERT' then
      v_detalhe := 'Visita agendada para ' || to_char(new.agendada_para at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');
    elsif new.status is distinct from old.status then
      v_detalhe := case new.status
        when 'realizada' then 'Visita realizada' || coalesce(' — ' || nullif(btrim(new.feedback_cliente), ''), '')
        when 'cancelada' then 'Visita cancelada' || coalesce(' — ' || nullif(btrim(new.motivo_cancelamento), ''), '')
        when 'nao_compareceu' then 'Cliente não compareceu à visita'
        else 'Visita ' || new.status end;
    elsif new.agendada_para is distinct from old.agendada_para then
      v_detalhe := 'Visita remarcada para ' || to_char(new.agendada_para at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');
    else
      return null;
    end if;

    insert into public.interacoes (corretor_id, created_by, pessoa_id, solicitacao_id, negociacao_id, parceria_id,
                                   imovel_id, tipo, canal, resultado, detalhe, metadata, ocorreu_em)
    values (new.corretor_id, coalesce((select auth.uid()), new.created_by), new.pessoa_id, new.solicitacao_id,
            new.negociacao_id, new.parceria_id, new.imovel_id, 'visita', 'presencial', new.status, v_detalhe,
            jsonb_build_object('visita_id', new.id, 'agendada_para', new.agendada_para, 'interesse', new.interesse),
            now());

    if tg_op = 'INSERT' then
      perform privado.publicar_evento('visita.agendada', 'visita.agendada:' || new.id, new.org_id, 'visitas', new.id,
        jsonb_build_object('visita_id', new.id, 'corretor_id', new.corretor_id, 'created_by', new.created_by,
                           'parceria_id', new.parceria_id, 'imovel_id', new.imovel_id,
                           'agendada_para', new.agendada_para));
    end if;
  exception when others then
    begin
      insert into public.eventos_erros_publicacao (tipo, agregado, agregado_id, erro)
      values ('visita.' || lower(tg_op), 'visitas', new.id, sqlerrm);
    exception when others then
      raise warning 'visitas: registro de % falhou: %', new.id, sqlerrm;
    end;
  end;
  return null;
end $$;
revoke execute on function privado.tg_visita_registrar() from public, anon, authenticated;

create trigger trg_visitas_registrar after insert or update of status, agendada_para on public.visitas
  for each row execute function privado.tg_visita_registrar();
