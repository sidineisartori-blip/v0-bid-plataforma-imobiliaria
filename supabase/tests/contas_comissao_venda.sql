-- Teste da 0033 (comissao paga no razao, parcelas de venda, cancelar serie). Rodar em transacao
-- desfeita (termina com raise). Joao = dono da org c1014f11; conta nova = dona da org 08bcd497.
do $$
declare
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e'; org_j uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  hoje date := privado.hoje_sp();
  ok int := 0; falhas int := 0; msg text := '';
  cx uuid; cy uuid; chave uuid := gen_random_uuid(); ct uuid; pv uuid; pa uuid; l1 uuid; l4 uuid;
  n int; s0 numeric; s numeric; st text; v numeric;
begin
  -- comissao X (lado 60% de uma parceria): lado 10.000; captador nova 3.000, vendedor Joao 4.000, imobiliaria 3.000
  insert into public.comissoes (org_id, chave_negocio, lado, captador_id, vendedor_id, valor_negocio, valor_origem, percentual,
    percentual_lado, valor_honorarios, valor_lado, valor_outro_lado, regra, status)
  values (org_j, chave, 'proponente', nova, joao, 333333.33, 'manual', 5, 60, 16666.67, 10000, 6666.67,
    '{"modelo":"captador_vendedor"}', 'conferida') returning id into cx;
  insert into public.comissoes_partes (comissao_id, org_id, corretor_id, papel, percentual, valor) values
    (cx, org_j, nova, 'captador', 30, 3000), (cx, org_j, joao, 'vendedor', 40, 4000), (cx, org_j, null, 'imobiliaria', 30, 3000);
  -- comissao Y (negocio proprio, corretor 100%): 2.500 para Joao
  insert into public.comissoes (org_id, chave_negocio, vendedor_id, valor_negocio, valor_origem, percentual, valor_honorarios, valor_lado, regra, status)
  values (org_j, gen_random_uuid(), joao, 50000, 'manual', 5, 2500, 2500, '{"modelo":"corretor_100"}', 'conferida') returning id into cy;
  insert into public.comissoes_partes (comissao_id, org_id, corretor_id, papel, percentual, valor) values (cy, org_j, joao, 'vendedor', 100, 2500);
  -- contrato de venda com 1 parcela em aberto (plano de venda)
  insert into public.contratos (corretor_id, tipo, status, cliente_nome, valor_contrato, data_inicio)
  values (joao, 'venda', 'ativo', '[TESTE] Comprador 0033', 300000, hoje) returning id into ct;
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, data_vencimento, valor, valor_principal, status, tipo, numero_parcela, total_parcelas)
  values (ct, joao, date_trunc('month', hoje)::date, hoje, 5000, 5000, 'aberto', 'venda_parcela', 1, 10) returning id into pv;
  select id into pa from public.contrato_parcelas where tipo = 'aluguel' limit 1;

  -- 1. gestor nao paga (so dono/financeiro lancam no caixa)
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_n;
  update public.membros set status = 'ativo', papel = 'gestor' where usuario_id = nova and org_id = org_j;
  if not found then insert into public.membros (org_id, usuario_id, papel, status) values (org_j, nova, 'gestor', 'ativo'); end if;
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.comissao_pagar(cx, hoje); falhas := falhas + 1; msg := msg || ' |1 gestor pagou';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_j;
  update public.membros set status = 'ativo' where usuario_id = nova and org_id = org_n;

  -- 2. outra org nao paga
  execute 'set local role authenticated';
  begin perform public.comissao_pagar(cx, hoje); falhas := falhas + 1; msg := msg || ' |2 outra org pagou';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  -- a captadora tambem e corretora da org do Joao (parte com corretor ativo)
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_n;
  update public.membros set status = 'ativo', papel = 'corretor' where usuario_id = nova and org_id = org_j;

  -- 3. Joao (dono) paga X: entrada 10.000, saidas 3.000 + 4.000; a parte da imobiliaria fica
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select coalesce(sum(saldo), 0) into s0 from public.financeiro_contas();
  begin perform public.comissao_pagar(cx, hoje + 1); falhas := falhas + 1; msg := msg || ' |3a futuro';
  exception when others then ok := ok + 1; end;
  perform public.comissao_pagar(cx, hoje);
  select status into st from public.comissoes where id = cx;
  select count(*) into n from public.lancamentos where comissao_id = cx and status = 'realizado' and estorno_de is null
     and ((tipo = 'entrada' and categoria = 'honorarios_venda' and valor = 10000)
       or (tipo = 'saida' and categoria = 'comissao_corretor' and ((corretor_id = nova and valor = 3000) or (corretor_id = joao and valor = 4000))));
  if st = 'paga' and n = 3 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |3b ' || st || ' n=' || n; end if;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 + 3000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |3c saldo ' || (s - s0); end if;
  begin perform public.comissao_pagar(cx, hoje); falhas := falhas + 1; msg := msg || ' |3d pagou 2x';
  exception when others then ok := ok + 1; end;
  begin perform public.comissao_cancelar(cx); falhas := falhas + 1; msg := msg || ' |3e cancelou paga';
  exception when others then ok := ok + 1; end;
  -- lancamento da comissao nao se mexe pelo Extrato
  select id into l1 from public.lancamentos where comissao_id = cx and tipo = 'entrada' and estorno_de is null;
  begin perform public.lancamento_estornar(l1, 'outro'); falhas := falhas + 1; msg := msg || ' |3f estornou pelo extrato';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  if exists (select 1 from public.eventos_outbox where tipo = 'comissao.paga' and agregado_id = cx)
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |3g evento'; end if;
  execute 'set local role authenticated';

  -- 4. desfazer: 3 estornos, volta a conferida, saldo volta; pagar de novo (indice antigo com sufixo)
  perform public.comissao_desfazer_pagamento(cx);
  select status into st from public.comissoes where id = cx;
  select count(*) into n from public.lancamentos where comissao_id = cx and estorno_de is not null;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if st = 'conferida' and n = 3 and s = s0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4a ' || st || ' est=' || n || ' saldo ' || (s - s0); end if;
  begin perform public.comissao_desfazer_pagamento(cx); falhas := falhas + 1; msg := msg || ' |4b desfez 2x';
  exception when others then ok := ok + 1; end;
  perform public.comissao_pagar(cx, hoje - 1);
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 + 3000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4c saldo ' || (s - s0); end if;
  if (select (paga_em at time zone 'America/Sao_Paulo')::date from public.comissoes where id = cx) = hoje - 1
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4d paga_em'; end if;

  -- 5. botao antigo (comissao_marcar_paga) tambem lanca no razao
  perform public.comissao_marcar_paga(cy);
  select count(*) into n from public.lancamentos where comissao_id = cy and estorno_de is null and status = 'realizado';
  if n = 2 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |5 marcar_paga n=' || n; end if;

  -- 6. parcela de venda: direto nao; pela funcao entra no razao
  begin
    update public.contrato_parcelas set status = 'pago' where id = pv;
    get diagnostics n = row_count;
    if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6a pago direto'; end if;
  exception when others then ok := ok + 1; end;
  begin perform public.parcela_venda_receber(pa, hoje, 'pix'); falhas := falhas + 1; msg := msg || ' |6b recebeu aluguel como venda';
  exception when others then ok := ok + 1; end;
  select coalesce(sum(saldo), 0) into s0 from public.financeiro_contas();
  perform public.parcela_venda_receber(pv, hoje, 'transferencia');
  select status into st from public.contrato_parcelas where id = pv;
  select count(*) into n from public.lancamentos where parcela_id = pv and status = 'realizado' and categoria = 'honorarios_venda' and valor = 5000 and estorno_de is null;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if st = 'pago' and n = 1 and s = s0 + 5000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6c ' || st || ' n=' || n || ' saldo ' || (s - s0); end if;
  begin perform public.parcela_venda_receber(pv, hoje, 'pix'); falhas := falhas + 1; msg := msg || ' |6d recebeu 2x';
  exception when others then ok := ok + 1; end;
  begin
    delete from public.contrato_parcelas where id = pv;
    get diagnostics n = row_count;
    if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6e apagou paga'; end if;
  exception when others then ok := ok + 1; end;
  perform public.parcela_venda_desfazer(pv);
  select status into st from public.contrato_parcelas where id = pv;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if st = 'aberto' and s = s0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6f ' || st || ' saldo ' || (s - s0); end if;
  perform public.parcela_venda_receber(pv, hoje, 'pix');
  select status into st from public.contrato_parcelas where id = pv;
  if st = 'pago' then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6g ' || st; end if;

  -- 7. "Todo mes": 12 previstos; cancelar do 4o em diante deixa 3
  l1 := public.lancamento_criar('saida', 'aluguel_escritorio', 'Aluguel da sala', 1500, hoje, false, null, 'mensal');
  select count(*) into n from public.lancamentos where grupo_id = (select grupo_id from public.lancamentos where id = l1) and status = 'previsto';
  if n = 12 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7a previstos=' || n; end if;
  select id into l4 from public.lancamentos where grupo_id = (select grupo_id from public.lancamentos where id = l1)
   order by vencimento offset 3 limit 1;
  n := public.lancamento_cancelar_proximos(l4);
  if n = 9 and (select count(*) from public.lancamentos where grupo_id = (select grupo_id from public.lancamentos where id = l1) and status = 'previsto') = 3
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7b cancelou=' || n; end if;
  -- previsto de cobranca nao se cancela por aqui
  begin
    perform public.lancamento_cancelar_proximos((select lancamento_id from public.contrato_parcelas where contrato_id in
      (select id from public.contratos where org_id = org_j) and tipo = 'aluguel' and status in ('aberto', 'atrasado') limit 1));
    falhas := falhas + 1; msg := msg || ' |7c cancelou cobranca';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_j;
  update public.membros set status = 'ativo' where usuario_id = nova and org_id = org_n;

  -- 8. outra org nao recebe a parcela nem desfaz a comissao
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.parcela_venda_desfazer(pv); falhas := falhas + 1; msg := msg || ' |8a outra org desfez parcela';
  exception when others then ok := ok + 1; end;
  begin perform public.comissao_desfazer_pagamento(cx); falhas := falhas + 1; msg := msg || ' |8b outra org desfez comissao';
  exception when others then ok := ok + 1; end;
  select count(*) into n from public.lancamentos where comissao_id = cx;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |8c outra org le razao'; end if;
  execute 'reset role';

  -- 9. corretora que saiu da org: desfazer e pagar de novo funcionam, a saida fica com quem registrou
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_desfazer_pagamento(cx);
  perform public.comissao_pagar(cx, hoje);
  select count(*) into n from public.lancamentos where comissao_id = cx and status = 'realizado' and estorno_de is null and estornado_em is null
     and tipo = 'saida' and valor = 3000 and corretor_id = joao;
  if n = 1 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9 saida com quem registrou n=' || n; end if;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, msg;
end $$;
