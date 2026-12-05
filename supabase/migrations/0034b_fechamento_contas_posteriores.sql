-- 0034b — achado da validacao da Etapa 5: financeiro_contas(p_ate) (0030) soma o saldo inicial
-- mesmo de conta que so comeca depois de p_ate (o Extrato ja tratava isso na tela). No fechamento,
-- conta que ainda nao existia no fim do mes fica fora dos saldos guardados.
-- So troca a funcao nova da 0034. Reversao: reaplicar mes_fechar da 0034.
create or replace function public.mes_fechar(p_mes date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_mes date := date_trunc('month', p_mes)::date; v_saldos jsonb; v_fim date;
begin
  v_org := privado.org_financeira(true);
  if p_mes is null then raise exception 'Escolha o mes.' using errcode = 'P0001'; end if;
  if v_mes >= date_trunc('month', privado.hoje_sp())::date then
    raise exception 'So da para fechar um mes que ja terminou.' using errcode = 'P0001';
  end if;
  if privado.mes_fechado(v_org, v_mes) then raise exception 'Este mes ja esta fechado.' using errcode = 'P0001'; end if;
  v_fim := (v_mes + interval '1 month' - interval '1 day')::date;
  select coalesce(jsonb_agg(jsonb_build_object('conta_id', s.id, 'nome', s.nome, 'saldo', s.saldo) order by s.principal desc, s.nome), '[]'::jsonb)
    into v_saldos from public.financeiro_contas(v_fim) s where s.saldo_inicial_em <= v_fim;
  insert into public.fechamentos (org_id, competencia, fechado, fechado_por, fechado_em, saldos, historico)
  values (v_org, v_mes, true, auth.uid(), now(), v_saldos,
          jsonb_build_array(jsonb_build_object('acao', 'fechado', 'por', auth.uid(), 'em', now())))
  on conflict (org_id, competencia) do update set
    fechado = true, fechado_por = excluded.fechado_por, fechado_em = excluded.fechado_em, saldos = excluded.saldos,
    historico = public.fechamentos.historico || excluded.historico, updated_at = now();
  return v_saldos;
end $$;
