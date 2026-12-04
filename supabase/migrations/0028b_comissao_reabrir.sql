-- 0028b — Fase 3, Etapa 5: "Reabrir" comissao conferida (volta para prevista) para
-- corrigir valor ou percentual. So dono/gestor/financeiro; paga ou cancelada nao reabre.
-- comissao_informar: so a mensagem muda (aponta para "Reabrir").
-- So aditiva. Reversao: supabase/reversao/0028b_comissao_reabrir.sql

create function public.comissao_reabrir(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes;
begin
  c := privado.comissao_para_usuario(p_id, true);
  if c.status <> 'conferida' then raise exception 'So comissao conferida pode ser reaberta.' using errcode = 'P0001'; end if;
  update public.comissoes set status = 'prevista', conferida_por = null, conferida_em = null, updated_at = now() where id = p_id;
end $$;
revoke execute on function public.comissao_reabrir(uuid) from public, anon;
grant execute on function public.comissao_reabrir(uuid) to authenticated;

create or replace function public.comissao_informar(p_id uuid, p_origem text, p_valor numeric, p_percentual numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.comissoes;
  v_valor numeric; v_tipo text; v_venda numeric; v_aluguel numeric;
  r record;
begin
  c := privado.comissao_para_usuario(p_id, false);
  if exists (select 1 from public.comissoes where chave_negocio = c.chave_negocio and status <> 'prevista') then
    raise exception 'A comissao ja foi conferida: peca ao dono, gestor ou financeiro para reabrir.' using errcode = 'P0001';
  end if;
  if p_origem is not null and p_origem not in ('anuncio', 'manual') then
    raise exception 'Origem do valor invalida.' using errcode = 'P0001';
  end if;
  if p_percentual is not null and (p_percentual <= 0 or p_percentual > 100) then
    raise exception 'Percentual invalido.' using errcode = 'P0001';
  end if;

  if p_origem = 'anuncio' then
    select i.valor, i.valor_aluguel, lower(coalesce(i.tipo_negocio, '')) into v_venda, v_aluguel, v_tipo
    from public.imoveis i where i.id = c.imovel_id;
    v_valor := case when v_tipo like '%loca%' or v_tipo like '%alug%' then coalesce(v_aluguel, v_venda) else coalesce(v_venda, v_aluguel) end;
    if v_valor is null or v_valor <= 0 then
      raise exception 'O imovel nao tem valor no anuncio: digite o valor.' using errcode = 'P0001';
    end if;
  elsif p_origem = 'manual' then
    if p_valor is null or p_valor <= 0 or p_valor > 1000000000 then
      raise exception 'Valor invalido.' using errcode = 'P0001';
    end if;
    v_valor := round(p_valor, 2);
  end if;

  for r in select id from public.comissoes where chave_negocio = c.chave_negocio loop
    update public.comissoes set
      valor_negocio = coalesce(v_valor, valor_negocio),
      valor_origem = coalesce(p_origem, valor_origem),
      percentual = coalesce(round(p_percentual, 2), percentual)
    where id = r.id;
    perform privado.comissao_recalcular(r.id);
  end loop;
end $$;
