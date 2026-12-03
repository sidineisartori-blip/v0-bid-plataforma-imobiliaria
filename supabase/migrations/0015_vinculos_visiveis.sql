-- 0015 — Vinculos visiveis (Fase 2, endurecimento RSK-06 / RSK-20)
--
-- As politicas de INSERT de visitas, propostas e interacoes conferem o
-- responsavel e a parceria, mas nao se o usuario enxerga o lead
-- (solicitacao_id) ou a negociacao (negociacao_id) informados. A API ja
-- confere; este gatilho fecha a porta para chamadas diretas ao PostgREST.
--
-- Regra: numa gravacao feita pelo usuario logado (auth.uid() presente) e
-- direta (nao vinda de outro gatilho), cada vinculo preenchido ou alterado
-- precisa ser visivel para ele pela propria RLS. Plataforma (service role,
-- cron) e gravacoes feitas por gatilhos (copias para interacoes) nao passam
-- pela checagem. So aditivo: nenhuma linha e alterada.

create or replace function privado.tg_validar_vinculos()
returns trigger
language plpgsql
security invoker            -- de proposito: a checagem usa a RLS de quem grava
set search_path = ''
as $$
declare
  v_novo jsonb := to_jsonb(new);
  v_velho jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}'::jsonb end;
  v_id uuid;
begin
  if auth.uid() is null or pg_trigger_depth() > 1 then
    return new;
  end if;
  -- Contraproposta herda os vinculos da proposta anterior, ja validada por
  -- tg_proposta_validar (o parceiro pode nao enxergar o lead do outro lado)
  if tg_table_name = 'propostas' and v_novo->>'proposta_anterior_id' is not null then
    return new;
  end if;

  v_id := nullif(v_novo->>'solicitacao_id', '')::uuid;
  if v_id is not null and v_id is distinct from nullif(v_velho->>'solicitacao_id', '')::uuid
     and not exists (select 1 from public.solicitacoes s where s.id = v_id) then
    raise exception 'Vínculo não permitido: lead inexistente ou sem acesso'
      using errcode = '42501';
  end if;

  v_id := nullif(v_novo->>'negociacao_id', '')::uuid;
  if v_id is not null and v_id is distinct from nullif(v_velho->>'negociacao_id', '')::uuid
     and not exists (select 1 from public.negociacoes n where n.id = v_id) then
    raise exception 'Vínculo não permitido: negociação inexistente ou sem acesso'
      using errcode = '42501';
  end if;

  v_id := nullif(v_novo->>'parceria_id', '')::uuid;
  if v_id is not null and v_id is distinct from nullif(v_velho->>'parceria_id', '')::uuid
     and not exists (select 1 from public.parcerias p where p.id = v_id) then
    raise exception 'Vínculo não permitido: parceria inexistente ou sem acesso'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function privado.tg_validar_vinculos() from public, anon, authenticated;

create trigger trg_visitas_vinculos
  before insert or update of solicitacao_id, negociacao_id, parceria_id on public.visitas
  for each row execute function privado.tg_validar_vinculos();

create trigger trg_propostas_vinculos
  before insert or update of solicitacao_id, negociacao_id, parceria_id on public.propostas
  for each row execute function privado.tg_validar_vinculos();

create trigger trg_interacoes_vinculos
  before insert or update of solicitacao_id, negociacao_id, parceria_id on public.interacoes
  for each row execute function privado.tg_validar_vinculos();
