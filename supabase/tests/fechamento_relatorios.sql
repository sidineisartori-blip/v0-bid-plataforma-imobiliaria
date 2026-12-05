-- Teste da 0034 (fechamento do mes e relatorios). Rodar numa transacao que termina em erro
-- proposital (nada fica gravado): o resultado vem na mensagem 'RESULTADO ok=N falhas=M'.
-- Usuarios: joao (dono da org_j) e nova (dona da org_n; vira gestor/financeiro/corretor da org_j aqui).
do $$
declare
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676';
  org_j uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  v_m date := (date_trunc('month', privado.hoje_sp()) - interval '1 month')::date;  -- mes passado
  v_dia date; v_hoje date := privado.hoje_sp();
  ok int := 0; falhas int := 0; log text := '';
  v_real uuid; v_prev uuid; v_saldos jsonb; v_txt text; v_n numeric; v_a numeric; v_b numeric; v_i int;
begin
  v_dia := v_m + 9;
  -- nova: sai da org_n e entra na org_j como gestor (so dentro do teste)
  update public.membros set status = 'suspenso' where org_id = org_n and usuario_id = nova;
  update public.membros set status = 'ativo', papel = 'gestor' where org_id = org_j and usuario_id = nova;
  -- garante que o mes passado esta aberto no comeco
  delete from public.fechamentos where org_id = org_j and competencia = v_m;

  -- 1. joao cria um realizado e um previsto no mes passado
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  v_real := public.lancamento_criar('entrada', 'outra_receita', 'teste 0034 realizado', 1000, v_dia, true, null, 'unica', null, null);
  v_prev := public.lancamento_criar('saida', 'outra_despesa', 'teste 0034 previsto', 300, v_dia, false, null, 'unica', null, null);
  ok := ok + 1;

  -- 2. gestor nao fecha
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.mes_fechar(v_m); falhas := falhas + 1; log := log || ' [2 gestor fechou]';
  exception when others then ok := ok + 1; end;
  -- 2b. gestor le os relatorios
  begin
    select count(*) into v_i from public.financeiro_resumo(v_m);
    select count(*) into v_i from public.financeiro_fluxo(v_m, 6);
    if v_i = 6 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [2b fluxo ' || v_i || ' meses]'; end if;
  exception when others then falhas := falhas + 1; log := log || ' [2b gestor nao leu: ' || sqlerrm || ']'; end;

  -- 3. joao fecha o mes passado; saldos guardados
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  v_saldos := public.mes_fechar(v_m);
  if jsonb_array_length(v_saldos) >= 1 and (v_saldos -> 0) ? 'saldo' then ok := ok + 1;
  else falhas := falhas + 1; log := log || ' [3 saldos ' || v_saldos::text || ']'; end if;
  -- 3b. mes corrente nao fecha
  begin perform public.mes_fechar(v_hoje); falhas := falhas + 1; log := log || ' [3b fechou mes corrente]';
  exception when others then if sqlerrm like 'So da para fechar%' then ok := ok + 1; else falhas := falhas + 1; log := log || ' [3b ' || sqlerrm || ']'; end if; end;
  -- 3c. nao fecha duas vezes
  begin perform public.mes_fechar(v_m); falhas := falhas + 1; log := log || ' [3c fechou 2x]';
  exception when others then ok := ok + 1; end;
  -- 3d. joao le o proprio fechamento
  select count(*) into v_i from public.fechamentos where org_id = org_j and competencia = v_m and fechado;
  if v_i = 1 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [3d nao le fechamento]'; end if;

  -- 4. lancamento realizado no mes fechado e recusado
  begin perform public.lancamento_criar('entrada', 'outra_receita', 'teste 0034 x', 50, v_dia, true, null, 'unica', null, null);
    falhas := falhas + 1; log := log || ' [4 criou no mes fechado]';
  exception when others then if sqlerrm like 'Este mes esta fechado%' then ok := ok + 1; else falhas := falhas + 1; log := log || ' [4 ' || sqlerrm || ']'; end if; end;
  -- 4b. previsto com vencimento no mes fechado pode nascer (nao mexe no caixa)
  begin perform public.lancamento_criar('saida', 'outra_despesa', 'teste 0034 prev2', 20, v_dia, false, null, 'unica', null, null); ok := ok + 1;
  exception when others then falhas := falhas + 1; log := log || ' [4b ' || sqlerrm || ']'; end;
  -- 5. realizar o previsto com data no mes fechado: recusado; com hoje: passa
  begin perform public.lancamento_realizar(v_prev, v_dia, null, null); falhas := falhas + 1; log := log || ' [5 realizou no mes fechado]';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_realizar(v_prev, v_hoje, null, null); ok := ok + 1;
  exception when others then falhas := falhas + 1; log := log || ' [5b ' || sqlerrm || ']'; end;
  -- 6. estornar o realizado do mes fechado: passa (estorno entra hoje)
  begin perform public.lancamento_estornar(v_real, 'valor_errado'); ok := ok + 1;
  exception when others then falhas := falhas + 1; log := log || ' [6 estorno ' || sqlerrm || ']'; end;

  -- 7. nem o postgres muda ou apaga linha realizada do mes fechado
  execute 'reset role';
  begin update public.lancamentos set valor = 999 where id = v_real; falhas := falhas + 1; log := log || ' [7 update direto]';
  exception when others then ok := ok + 1; end;
  begin delete from public.lancamentos where id = v_real; falhas := falhas + 1; log := log || ' [7b delete direto]';
  exception when others then ok := ok + 1; end;
  -- 7c. saldo inicial da conta principal (desde 2000) nao muda com mes fechado depois
  begin update public.contas_financeiras set saldo_inicial = saldo_inicial + 1 where org_id = org_j and principal;
    falhas := falhas + 1; log := log || ' [7c mudou saldo inicial]';
  exception when others then ok := ok + 1; end;
  -- 7d. o nome da conta muda normalmente
  begin update public.contas_financeiras set nome = nome where org_id = org_j and principal; ok := ok + 1;
  exception when others then falhas := falhas + 1; log := log || ' [7d ' || sqlerrm || ']'; end;

  -- 8. relatorio bate com o razao: resultado do mes = saldo fim do mes - saldo fim do mes anterior
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select coalesce(sum(case when tipo = 'entrada' then realizado else -realizado end), 0) into v_n from public.financeiro_resumo(v_m);
  select coalesce(sum(saldo), 0) into v_a from public.financeiro_contas((v_m + interval '1 month' - interval '1 day')::date);
  select coalesce(sum(saldo), 0) into v_b from public.financeiro_contas((v_m - interval '1 day')::date);
  if v_n = v_a - v_b then ok := ok + 1; else falhas := falhas + 1; log := log || ' [8 resumo ' || v_n || ' razao ' || (v_a - v_b) || ']'; end if;
  -- 8b. o fluxo do mes bate com o resumo
  select entradas - saidas into v_a from public.financeiro_fluxo(v_m, 1);
  if v_a = v_n then ok := ok + 1; else falhas := falhas + 1; log := log || ' [8b fluxo ' || v_a || ' resumo ' || v_n || ']'; end if;
  -- 8c. o previsto de 20 aparece em aberto no mes
  select coalesce(sum(em_aberto), 0) into v_a from public.financeiro_resumo(v_m) where tipo = 'saida';
  if v_a >= 20 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [8c em aberto ' || v_a || ']'; end if;
  -- 8d. inadimplencia roda e so traz parcelas da org
  begin
    select count(*) into v_i from public.financeiro_inadimplencia() i
      where not exists (select 1 from public.contrato_parcelas p where p.id = i.parcela_id and p.org_id = org_j);
    if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [8d parcelas de fora]'; end if;
  exception when others then falhas := falhas + 1; log := log || ' [8d ' || sqlerrm || ']'; end;

  -- 9. financeiro (nova) nao reabre; corretor nao le relatorio
  execute 'reset role';
  update public.membros set papel = 'financeiro' where org_id = org_j and usuario_id = nova;
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.mes_reabrir(v_m, 'outro'); falhas := falhas + 1; log := log || ' [9 financeiro reabriu]';
  exception when others then if sqlerrm like 'Somente o dono%' then ok := ok + 1; else falhas := falhas + 1; log := log || ' [9 ' || sqlerrm || ']'; end if; end;
  execute 'reset role';
  update public.membros set papel = 'corretor' where org_id = org_j and usuario_id = nova;
  execute 'set local role authenticated';
  begin perform * from public.financeiro_resumo(v_m); falhas := falhas + 1; log := log || ' [9b corretor leu]';
  exception when others then ok := ok + 1; end;
  select count(*) into v_i from public.fechamentos where org_id = org_j;
  if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [9c corretor ve fechamentos]'; end if;

  -- 10. joao: motivo invalido falha; valido reabre; depois lanca no mes
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.mes_reabrir(v_m, 'qualquer'); falhas := falhas + 1; log := log || ' [10 motivo invalido]';
  exception when others then ok := ok + 1; end;
  begin perform public.mes_reabrir(v_m, 'lancamento_esquecido'); ok := ok + 1;
  exception when others then falhas := falhas + 1; log := log || ' [10b ' || sqlerrm || ']'; end;
  begin perform public.lancamento_criar('entrada', 'outra_receita', 'teste 0034 depois', 50, v_dia, true, null, 'unica', null, null); ok := ok + 1;
  exception when others then falhas := falhas + 1; log := log || ' [10c ' || sqlerrm || ']'; end;
  select jsonb_array_length(historico), motivo_reabertura into v_i, v_txt from public.fechamentos where org_id = org_j and competencia = v_m;
  if v_i = 2 and v_txt = 'lancamento_esquecido' then ok := ok + 1; else falhas := falhas + 1; log := log || ' [10d historico ' || v_i || ']'; end if;
  -- 10e. fecha de novo (reaproveita a linha) e o historico cresce
  perform public.mes_fechar(v_m);
  select jsonb_array_length(historico) into v_i from public.fechamentos where org_id = org_j and competencia = v_m and fechado;
  if v_i = 3 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [10e historico ' || v_i || ']'; end if;

  -- 11. outra org nao ve o fechamento da org_j; anon nao executa
  execute 'reset role';
  update public.membros set status = 'suspenso' where org_id = org_j and usuario_id = nova;
  update public.membros set status = 'ativo' where org_id = org_n and usuario_id = nova;
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_i from public.fechamentos where org_id = org_j;
  if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [11 outra org ve]'; end if;
  select count(*) into v_i from public.financeiro_inadimplencia() i join public.contrato_parcelas p on p.id = i.parcela_id where p.org_id = org_j;
  if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [11b inadimplencia de outra org]'; end if;
  execute 'reset role';
  execute 'set local role anon';
  begin perform public.mes_fechar(v_m); falhas := falhas + 1; log := log || ' [11c anon]';
  exception when others then ok := ok + 1; end;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, log;
end $$;
