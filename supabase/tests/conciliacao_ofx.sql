-- Teste da 0035 (conciliacao OFX + mes.fechado). Rodar numa transacao que termina em erro
-- proposital (nada fica gravado): o resultado vem na mensagem 'RESULTADO ok=N falhas=M'.
-- nova = dona da org_n (dados de teste); joao = dono de outra org.
do $$
declare
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676';
  org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  conta uuid := '42a9684d-071d-4aa6-af96-91135af5e4b9';
  locacao uuid := '7016dbeb-0000-0000-0000-000000000000';
  venda_parc uuid := '78bfbc3b-8d88-4061-a488-89fe5394c94c';
  hoje date := privado.hoje_sp();
  ok int := 0; falhas int := 0; log text := ''; b_eventos int;
  v_prev uuid; v_real uuid; v_aluguel uuid; v_rep uuid; v_n numeric; v_i int; v_txt text; s jsonb; r record;
begin
  select id into locacao from public.contratos where org_id = org_n and tipo = 'locacao' order by created_at limit 1;
  -- aluguel de novembro em atraso (10 dias em 05/12) e parcela de venda vencendo ontem
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, valor, status, data_vencimento, tipo, org_id, numero_parcela)
  values (locacao, nova, (date_trunc('month', hoje) - interval '1 month')::date, 2000, 'atrasado', hoje - 10, 'aluguel', org_n, 99)
  returning id into v_aluguel;
  update public.contrato_parcelas set data_vencimento = hoje - 1 where id = venda_parc;
  delete from public.fechamentos where org_id = org_n;

  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  v_prev := public.lancamento_criar('saida', 'outra_despesa', 'teste 0035 internet', 150.50, hoje - 1, false, conta, 'unica', null, null);
  v_real := public.lancamento_criar('entrada', 'outra_receita', 'teste 0035 ja lancado', 777, hoje, true, conta, 'unica', null, null);

  -- 1. sugestoes (a org de teste ja tem lancamentos de 150,50 e 8.000: o alvo precisa estar entre as sugestoes)
  for r in select * from public.conciliacao_sugestoes(conta, jsonb_build_array(
      jsonb_build_object('fitid', 'T1', 'data', hoje, 'valor', -150.50),
      jsonb_build_object('fitid', 'T2', 'data', hoje, 'valor', 777),
      jsonb_build_object('fitid', 'T3', 'data', hoje, 'valor', 2046.67),
      jsonb_build_object('fitid', 'T4', 'data', hoje, 'valor', 8000),
      jsonb_build_object('fitid', 'T5', 'data', hoje, 'valor', -42.10))) loop
    v_txt := case r.fitid
      when 'T1' then case when r.sugestoes @> jsonb_build_array(jsonb_build_object('origem', 'previsto', 'id', v_prev)) then 'ok' end
      when 'T2' then case when r.sugestoes -> 0 ->> 'origem' = 'realizado' and (r.sugestoes -> 0 ->> 'id')::uuid = v_real then 'ok' end
      when 'T3' then case when r.sugestoes -> 0 ->> 'origem' = 'cobranca' and (r.sugestoes -> 0 ->> 'id')::uuid = v_aluguel then 'ok' end
      when 'T4' then case when r.sugestoes @> jsonb_build_array(jsonb_build_object('origem', 'parcela_venda', 'id', venda_parc)) then 'ok' end
      when 'T5' then case when jsonb_array_length(r.sugestoes) = 0 then 'ok' end end;
    if v_txt = 'ok' and r.ja_conciliado is null then ok := ok + 1;
    else falhas := falhas + 1; log := log || ' [1 ' || r.fitid || ' ' || r.sugestoes::text || ']'; end if;
  end loop;

  -- 2. "E este" no previsto: vira realizado na data e conta do extrato
  s := public.conciliacao_resolver(conta, 'T1', hoje, -150.50, 'DEB INTERNET', 'casar', 'previsto', v_prev);
  select count(*) into v_i from public.lancamentos where id = v_prev and status = 'realizado' and realizado_em = hoje and conta_id = conta;
  if v_i = 1 and (s ->> 'lancamento_id')::uuid = v_prev then ok := ok + 1; else falhas := falhas + 1; log := log || ' [2 ' || s::text || ']'; end if;
  -- 2b. a mesma linha de novo: recusa
  begin perform public.conciliacao_resolver(conta, 'T1', hoje, -150.50, 'x', 'ignorar'); falhas := falhas + 1; log := log || ' [2b repetiu]';
  exception when others then if sqlerrm like '%ja foi conferida%' then ok := ok + 1; else falhas := falhas + 1; log := log || ' [2b ' || sqlerrm || ']'; end if; end;

  -- 3. ja lancado: so marca; reimportar mostra "casado" e o lancamento nao e sugerido de novo
  perform public.conciliacao_resolver(conta, 'T2', hoje, 777, 'PIX RECEBIDO', 'casar', 'realizado', v_real);
  select ja_conciliado, sugestoes into v_txt, s from public.conciliacao_sugestoes(conta, jsonb_build_array(
    jsonb_build_object('fitid', 'T2', 'data', hoje, 'valor', 777)));
  if v_txt = 'casado' and jsonb_array_length(s) = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [3 ' || coalesce(v_txt, '-') || ' ' || s::text || ']'; end if;
  select count(*) into v_i from public.lancamentos where id = v_real and status = 'realizado';
  if v_i = 1 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [3b]'; end if;

  -- 4. aluguel atrasado recebido com multa e juros pelo extrato -> cobranca_receber (repasse nasce)
  s := public.conciliacao_resolver(conta, 'T3', hoje, 2046.67, 'TED INQUILINO', 'casar', 'cobranca', v_aluguel, null, 'pix');
  select count(*) into v_i from public.contrato_parcelas where id = v_aluguel and status = 'pago' and lancamento_id is not null;
  if v_i = 1 and s ->> 'lancamento_id' is not null then ok := ok + 1; else falhas := falhas + 1; log := log || ' [4 ' || s::text || ']'; end if;
  select id, valor_liquido into v_rep, v_n from public.repasses where parcela_id = v_aluguel and status = 'pendente';
  if v_rep is not null then ok := ok + 1; else falhas := falhas + 1; log := log || ' [4b sem repasse]'; end if;

  -- 5. o repasse sai do banco no dia: casa com o repasse pendente
  select sugestoes into s from public.conciliacao_sugestoes(conta, jsonb_build_array(
    jsonb_build_object('fitid', 'T6', 'data', hoje, 'valor', -v_n)));
  if s -> 0 ->> 'origem' = 'repasse' and (s -> 0 ->> 'id')::uuid = v_rep then ok := ok + 1; else falhas := falhas + 1; log := log || ' [5 ' || s::text || ']'; end if;
  perform public.conciliacao_resolver(conta, 'T6', hoje, -v_n, 'PIX PROPRIETARIO', 'casar', 'repasse', v_rep);
  select count(*) into v_i from public.repasses where id = v_rep and status = 'realizado';
  if v_i = 1 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [5b]'; end if;

  -- 6. parcela de venda
  perform public.conciliacao_resolver(conta, 'T4', hoje, 8000, 'TED COMPRADOR', 'casar', 'parcela_venda', venda_parc);
  select count(*) into v_i from public.contrato_parcelas where id = venda_parc and status = 'pago';
  if v_i = 1 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [6]'; end if;

  -- 7. criar lancamento: sem categoria recusa; com "Tarifas bancarias" lanca realizado
  begin perform public.conciliacao_resolver(conta, 'T5', hoje, -42.10, 'TARIFA', 'criar'); falhas := falhas + 1; log := log || ' [7 sem categoria]';
  exception when others then ok := ok + 1; end;
  s := public.conciliacao_resolver(conta, 'T5', hoje, -42.10, 'TARIFA PACOTE', 'criar', null, null, 'tarifas_bancarias');
  select count(*) into v_i from public.lancamentos where id = (s ->> 'lancamento_id')::uuid and status = 'realizado' and tipo = 'saida'
    and categoria = 'tarifas_bancarias' and valor = 42.10 and conta_id = conta;
  if v_i = 1 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [7b ' || s::text || ']'; end if;
  -- 7c. categoria de outro tipo recusa
  begin perform public.conciliacao_resolver(conta, 'T7', hoje, -5, 'x', 'criar', null, null, 'outra_receita'); falhas := falhas + 1; log := log || ' [7c]';
  exception when others then ok := ok + 1; end;

  -- 8. ignorar e desfazer; desfazer o que lancou e recusado
  perform public.conciliacao_resolver(conta, 'T8', hoje, 999.99, 'DEPOSITO', 'ignorar');
  perform public.conciliacao_desfazer(conta, 'T8');
  select count(*) into v_i from public.conciliacoes where conta_id = conta and fitid = 'T8';
  if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [8]'; end if;
  begin perform public.conciliacao_desfazer(conta, 'T5'); falhas := falhas + 1; log := log || ' [8b desfez lancado]';
  exception when others then ok := ok + 1; end;

  -- 9. valor ou tipo que nao bate e data futura: recusa
  begin perform public.conciliacao_resolver(conta, 'T9', hoje, -777, 'x', 'casar', 'realizado', v_real); falhas := falhas + 1; log := log || ' [9 tipo]';
  exception when others then ok := ok + 1; end;
  begin perform public.conciliacao_resolver(conta, 'T10', hoje + 1, -1, 'x', 'ignorar'); falhas := falhas + 1; log := log || ' [9b futuro]';
  exception when others then ok := ok + 1; end;
  select count(*) into v_i from public.conciliacoes where conta_id = conta and fitid in ('T9', 'T10');
  if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [9c marca ficou]'; end if;

  -- 10. mes.fechado publicado ao fechar (H8: relativo aos eventos que ja existem)
  execute 'reset role';
  select count(*) into v_i from public.eventos_outbox where tipo = 'mes.fechado' and org_id = org_n;
  b_eventos := v_i;
  execute 'set local role authenticated';
  perform public.mes_fechar((date_trunc('month', hoje) - interval '1 month')::date);
  execute 'reset role';
  select count(*) into v_i from public.eventos_outbox where tipo = 'mes.fechado' and org_id = org_n;
  if v_i = b_eventos + 1 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [10 evento ' || v_i || ']'; end if;

  -- 11. outra org: nao sugere, nao resolve, nao le; anon nao executa
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform * from public.conciliacao_sugestoes(conta, '[]'::jsonb); falhas := falhas + 1; log := log || ' [11 sugeriu]';
  exception when others then ok := ok + 1; end;
  begin perform public.conciliacao_resolver(conta, 'X1', hoje, 1, 'x', 'ignorar'); falhas := falhas + 1; log := log || ' [11b resolveu]';
  exception when others then ok := ok + 1; end;
  select count(*) into v_i from public.conciliacoes where org_id = org_n;
  if v_i = 0 then ok := ok + 1; else falhas := falhas + 1; log := log || ' [11c leu]'; end if;
  execute 'reset role';
  execute 'set local role anon';
  begin perform * from public.conciliacao_sugestoes(conta, '[]'::jsonb); falhas := falhas + 1; log := log || ' [11d anon]';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  -- 11e. ninguem grava direto na tabela
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin insert into public.conciliacoes (org_id, conta_id, fitid, data, valor, situacao) values (org_n, conta, 'D1', hoje, 1, 'ignorado');
    falhas := falhas + 1; log := log || ' [11e insert direto]';
  exception when others then ok := ok + 1; end;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, log;
end $$;
