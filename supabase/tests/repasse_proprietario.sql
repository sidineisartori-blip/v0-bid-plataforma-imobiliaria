-- Teste da 0032 (repasse ao proprietario). Rodar em transacao desfeita (termina com raise).
-- Joao = dono da org c1014f11; conta nova = dona da org 08bcd497.
do $$
declare
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e'; org_j uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  hoje date := privado.hoje_sp();
  ok int := 0; falhas int := 0; msg text := '';
  ct uuid; pa uuid; pb uuid; d150 uuid; d100 uuid; dg uuid; ra uuid; rb uuid; rb2 uuid; lr uuid;
  n int; s0 numeric; s numeric; r jsonb; v numeric; st text; x record;
begin
  insert into public.contratos (corretor_id, tipo, status, cliente_nome, valor_contrato, valor_aluguel, dia_vencimento, data_inicio, proprietario_nome)
  values (joao, 'locacao', 'rascunho', '[TESTE] Inquilino 0032', 24000, 2000, 1, (date_trunc('month', hoje) - interval '3 months')::date, 'Dono Teste')
  returning id into ct;
  if (select proprietario_token from public.contratos where id = ct) is not null then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |0 token'; end if;
  update public.contratos set status = 'ativo' where id = ct;
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, data_vencimento, valor, valor_principal, status, tipo)
  values (ct, joao, date '2001-01-01', hoje, 2000, 2000, 'aberto', 'aluguel') returning id into pa;
  perform privado.previsto_da_cobranca(pa);
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, data_vencimento, valor, valor_principal, status, tipo)
  values (ct, joao, date '2001-02-01', hoje - 10, 2000, 2000, 'atrasado', 'aluguel') returning id into pb;
  perform privado.previsto_da_cobranca(pb);

  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select coalesce(sum(saldo), 0) into s0 from public.financeiro_contas();

  -- 1. despesa antes do recebimento: fica esperando
  d150 := public.despesa_proprietario_lancar(ct, 'iptu', 150, hoje, 'IPTU parcela 1');
  if (select repasse_id from public.despesas_proprietario where id = d150) is null then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |1 ligou sem repasse'; end if;
  begin perform public.despesa_proprietario_lancar(ct, 'luz', 10); falhas := falhas + 1; msg := msg || ' |1b categoria livre';
  exception when others then ok := ok + 1; end;

  -- 2. recebe em dia: aluguel 2000, taxa 10% = 200, despesa 150 -> repasse 1650 (exemplo do plano)
  r := public.cobranca_receber(pa, hoje, 'pix');
  if (r->>'taxa')::numeric = 200 and (r->>'repasse')::numeric = 1650 and (r->>'repasse_em')::date = hoje + 5
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2a ' || r; end if;
  select id into ra from public.repasses where parcela_id = pa and status = 'pendente';
  select valor_aluguel, taxa_administracao, despesas_proprietario, valor_liquido, encargos into x from public.repasses where id = ra;
  if x.valor_aluguel = 2000 and x.taxa_administracao = 200 and x.despesas_proprietario = 150 and x.valor_liquido = 1650 and x.encargos = 0
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2b ' || row_to_json(x); end if;
  select count(*) into n from public.lancamentos where parcela_id = pa and status = 'realizado'
     and ((categoria = 'aluguel_recebido' and valor = 1800) or (categoria = 'taxa_administracao' and valor = 200));
  if n = 2 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2c razao=' || n; end if;
  select id into lr from public.lancamentos where repasse_id = ra and status = 'previsto' and categoria = 'repasse_proprietario' and valor = 1650 and vencimento = hoje + 5;
  if lr is not null then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2d previsto'; end if;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 - 150 + 2000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2e saldo ' || (s - s0); end if;

  -- 3. generico do Extrato nao mexe no previsto do repasse
  begin perform public.lancamento_realizar(lr); falhas := falhas + 1; msg := msg || ' |3a realizar generico';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_cancelar(lr); falhas := falhas + 1; msg := msg || ' |3b cancelar generico';
  exception when others then ok := ok + 1; end;

  -- 4. repasse: nunca antes do recebimento, nunca no futuro
  begin perform public.repasse_realizar(ra, hoje - 1); falhas := falhas + 1; msg := msg || ' |4a antes do recebimento';
  exception when others then ok := ok + 1; end;
  begin perform public.repasse_realizar(ra, hoje + 1); falhas := falhas + 1; msg := msg || ' |4b futuro';
  exception when others then ok := ok + 1; end;
  perform public.repasse_realizar(ra, hoje);
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 + 200 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4c saldo ' || (s - s0); end if;
  execute 'reset role';
  if exists (select 1 from public.eventos_outbox where tipo = 'repasse.realizado' and agregado_id = ra)
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4d evento'; end if;
  execute 'set local role authenticated';
  begin perform public.repasse_realizar(ra, hoje); falhas := falhas + 1; msg := msg || ' |4e repassou 2x';
  exception when others then ok := ok + 1; end;

  -- 5. desfazer recebimento com repasse feito: recusa
  begin perform public.cobranca_desfazer(pa); falhas := falhas + 1; msg := msg || ' |5 desfez com repasse feito';
  exception when others then ok := ok + 1; end;
  -- despesa ligada a repasse feito nao cancela
  begin perform public.despesa_proprietario_cancelar(d150); falhas := falhas + 1; msg := msg || ' |5b cancelou despesa descontada';
  exception when others then ok := ok + 1; end;

  -- 6. despesa depois do repasse: fica para o proximo
  d100 := public.despesa_proprietario_lancar(ct, 'condominio', 100, hoje);
  if (select repasse_id from public.despesas_proprietario where id = d100) is null then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6 ligou em repasse feito'; end if;

  -- 7. atrasado: encargos vao para o proprietario (D2) e a despesa em espera e descontada
  r := public.cobranca_receber(pb, hoje, 'pix');
  select id into rb from public.repasses where parcela_id = pb and status = 'pendente';
  select valor_liquido, encargos, despesas_proprietario into x from public.repasses where id = rb;
  if x.encargos = 46.67 and x.despesas_proprietario = 100 and x.valor_liquido = 1746.67
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7 ' || row_to_json(x); end if;

  -- 8. cancelar a despesa pendente devolve o valor ao repasse e ao previsto
  perform public.despesa_proprietario_cancelar(d100);
  select valor_liquido into v from public.repasses where id = rb;
  select count(*) into n from public.lancamentos where repasse_id = rb and status = 'previsto' and valor = 1846.67;
  if v = 1846.67 and n = 1 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |8 liq=' || v || ' prev=' || n; end if;

  -- 9. desfazer recebimento com repasse pendente: cancela o repasse; receber de novo cria outro
  perform public.cobranca_desfazer(pb);
  select status into st from public.repasses where id = rb;
  select count(*) into n from public.lancamentos where repasse_id = rb and status = 'previsto';
  if st = 'cancelado' and n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9a ' || st || ' prev=' || n; end if;
  perform public.cobranca_receber(pb, hoje, 'pix');
  select id into rb2 from public.repasses where parcela_id = pb and status = 'pendente';
  if rb2 is not null and rb2 <> rb then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9b novo repasse'; end if;

  -- 10. desfazer o repasse feito: estorno, volta a pendente com previsto; repassar de novo
  perform public.repasse_desfazer(ra);
  select status into st from public.repasses where id = ra;
  select count(*) into n from public.lancamentos where repasse_id = ra and status = 'previsto';
  if st = 'pendente' and n = 1 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |10a ' || st || ' prev=' || n; end if;
  perform public.repasse_realizar(ra, hoje);
  select status into st from public.repasses where id = ra;
  if st = 'realizado' then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |10b ' || st; end if;

  -- 11. despesa maior que o repasse pendente nao cabe: fica esperando
  dg := public.despesa_proprietario_lancar(ct, 'manutencao', 5000, hoje);
  if (select repasse_id from public.despesas_proprietario where id = dg) is null then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |11 nao cabia'; end if;

  -- 12. D8: nada direto
  begin
    update public.repasses set status = 'realizado' where id = rb2;
    get diagnostics n = row_count;
    if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |12a update direto'; end if;
  exception when others then ok := ok + 1; end;
  begin
    insert into public.repasses (corretor_id, contrato_id, competencia, valor_aluguel) values (joao, ct, date '2001-05-01', 1);
    falhas := falhas + 1; msg := msg || ' |12b insert repasse';
  exception when others then ok := ok + 1; end;
  begin
    insert into public.despesas_proprietario (org_id, contrato_id, categoria, valor, data) values (org_j, ct, 'iptu', 1, hoje);
    falhas := falhas + 1; msg := msg || ' |12c insert despesa';
  exception when others then ok := ok + 1; end;
  execute 'reset role';

  -- 13. outra org e papeis
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.repasse_realizar(rb2, hoje); falhas := falhas + 1; msg := msg || ' |13a outra org';
  exception when others then ok := ok + 1; end;
  select count(*) into n from public.despesas_proprietario where contrato_id = ct;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |13b outra org le despesas'; end if;
  execute 'reset role';
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_n;
  update public.membros set status = 'ativo', papel = 'gestor' where usuario_id = nova and org_id = org_j;
  execute 'set local role authenticated';
  begin perform public.repasse_realizar(rb2, hoje); falhas := falhas + 1; msg := msg || ' |13c gestor repassou';
  exception when others then ok := ok + 1; end;
  select count(*) into n from public.despesas_proprietario where contrato_id = ct;
  if n = 3 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |13d gestor le ' || n; end if;
  execute 'reset role';
  update public.membros set papel = 'financeiro' where usuario_id = nova and org_id = org_j;
  execute 'set local role authenticated';
  perform public.repasse_realizar(rb2, hoje);
  ok := ok + 1;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, msg;
end $$;
