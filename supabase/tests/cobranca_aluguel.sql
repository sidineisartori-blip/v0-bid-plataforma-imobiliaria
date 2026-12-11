-- Teste da 0031 (cobranca de aluguel). Roda em transacao e termina SEMPRE com o erro
-- proposital "RESULTADO ...", que desfaz tudo. Colar depois da migracao.
-- Fixtures: Joao (dono da org c1014f11) e a conta "CORRETOR TESTE BID" (dona da org 08bcd497).
do $$
declare
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e'; org_j uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  hoje date := privado.hoje_sp(); n_real int;
  ok int := 0; falhas int := 0; msg text := '';
  ct uuid; pa uuid; pb uuid; pc uuid; n int; esperado int; s numeric; s0 numeric; r jsonb; v numeric; st text; st2 text;
begin
  -- 1. Contrato em rascunho nao gera; ativo gera o mes atual em diante ate hoje+35, dia 1
  insert into public.contratos (corretor_id, tipo, status, cliente_nome, valor_contrato, valor_aluguel, dia_vencimento, data_inicio, cliente_whatsapp)
  values (joao, 'locacao', 'rascunho', '[TESTE] Inquilino', 24000, 2000, 1, (date_trunc('month', hoje) - interval '3 months')::date, '47999990000')
  returning id into ct;
  select count(*) into n from public.contrato_parcelas where contrato_id = ct;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |1a rascunho gerou ' || n; end if;
  update public.contratos set status = 'ativo' where id = ct;
  select count(*) into esperado from generate_series(date_trunc('month', hoje), (hoje + 35)::timestamp, interval '1 month') g;
  select count(*) into n from public.contrato_parcelas where contrato_id = ct and tipo = 'aluguel';
  if n = esperado then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |1b gerou ' || n || ' esperado ' || esperado; end if;
  -- 2. Cada cobranca tem o previsto no razao; gerar de novo nao duplica
  select count(*) into n from public.contrato_parcelas p join public.lancamentos l on l.id = p.lancamento_id
   where p.contrato_id = ct and l.status = 'previsto' and l.tipo = 'entrada' and l.categoria = 'aluguel_recebido' and l.valor = 2000;
  if n = esperado then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2a previstos=' || n; end if;
  perform privado.gerar_cobrancas(hoje + 35);
  perform privado.job_cobrancas();
  select count(*) into n from public.contrato_parcelas where contrato_id = ct;
  if n = esperado then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2b duplicou ' || n; end if;

  -- Cobrancas deterministicas: A vence daqui a 3 dias, B venceu ha 10 dias, C vence em 20 dias
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, data_vencimento, valor, valor_principal, status, tipo)
  values (ct, joao, date '2001-01-01', hoje + 3, 2000, 2000, 'aberto', 'aluguel') returning id into pa;
  perform privado.previsto_da_cobranca(pa);
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, data_vencimento, valor, valor_principal, status, tipo)
  values (ct, joao, date '2001-02-01', hoje - 10, 2000, 2000, 'aberto', 'aluguel') returning id into pb;
  perform privado.previsto_da_cobranca(pb);
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, data_vencimento, valor, valor_principal, status, tipo)
  values (ct, joao, date '2001-03-01', hoje + 20, 2000, 2000, 'aberto', 'aluguel') returning id into pc;
  perform privado.previsto_da_cobranca(pc);

  -- 3. Job: B fica atrasada com evento; A ganha evento "vencendo"
  perform privado.job_cobrancas();
  select status into st from public.contrato_parcelas where id = pb;
  if st = 'atrasado' and exists (select 1 from public.eventos_outbox where chave_idempotencia = 'cobranca.atrasada:' || pb)
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |3a atrasado=' || st; end if;
  if exists (select 1 from public.eventos_outbox where chave_idempotencia = 'cobranca.vencendo:' || pa)
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |3b vencendo'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select coalesce(sum(saldo), 0) into s0 from public.financeiro_contas();

  -- 4. Receber A antes do vencimento: sem encargos
  r := public.cobranca_receber(pa, hoje, 'pix');
  if (r->>'total')::numeric = 2000 and (r->>'multa')::numeric = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4a ' || r; end if;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 + 2000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4b saldo ' || s; end if;
  execute 'reset role';
  if exists (select 1 from public.eventos_outbox where tipo = 'pagamento.recebido' and agregado_id = pa)
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |4c evento'; end if;
  execute 'set local role authenticated';

  -- 5. Receber B com 10 dias de atraso: multa 2% = 40, juros 1%/30*10 = 6,67 -> 2046,67 (igual ao encargos.ts)
  --    recebendo 2040: desconto 6,67 sai dos encargos -> aluguel 2000 (1800 + taxa 200 desde a 0032) + encargos 40
  r := public.cobranca_receber(pb, hoje, 'dinheiro', 2040);
  if (r->>'multa')::numeric = 40 and (r->>'juros')::numeric = 6.67 and (r->>'total')::numeric = 2046.67 and (r->>'desconto')::numeric = 6.67
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |5a ' || r; end if;
  select coalesce(sum(valor) filter (where categoria = 'aluguel_recebido'), 0), count(*) filter (where categoria = 'multa_juros' and valor = 40)
    into v, n from public.lancamentos where parcela_id = pb and status = 'realizado' and estorno_de is null;
  -- desde a 0032 a taxa de administracao (10% padrao) sai do aluguel: 1800 + taxa 200
  if v = 1800 and n = 1 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |5b aluguel=' || v || ' enc=' || n; end if;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 + 4040 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |5c saldo ' || s; end if;

  -- 5d. Lancamento que veio da cobranca nao se estorna pelo Extrato (corrige-se com Desfazer)
  begin perform public.lancamento_estornar((select lancamento_id from public.contrato_parcelas where id = pb), 'outro');
    falhas := falhas + 1; msg := msg || ' |5d estornou pelo extrato';
  exception when others then ok := ok + 1; end;

  -- 6. Validacoes: receber de novo, data futura, valor acima do total, forma invalida
  begin perform public.cobranca_receber(pb, hoje, 'pix'); falhas := falhas + 1; msg := msg || ' |6a recebeu 2x';
  exception when others then ok := ok + 1; end;
  begin perform public.cobranca_receber(pc, hoje + 1, 'pix'); falhas := falhas + 1; msg := msg || ' |6b data futura';
  exception when others then ok := ok + 1; end;
  begin perform public.cobranca_receber(pc, hoje, 'pix', 2000.01); falhas := falhas + 1; msg := msg || ' |6c acima do total';
  exception when others then ok := ok + 1; end;
  begin perform public.cobranca_receber(pc, hoje, 'cheque'); falhas := falhas + 1; msg := msg || ' |6d forma';
  exception when others then ok := ok + 1; end;

  -- 7. Desfazer B: estorna aluguel e encargos, volta a atrasado com previsto novo, saldo volta
  select count(*) into n_real from public.lancamentos where parcela_id = pb and status = 'realizado' and estorno_de is null; -- H8: 0032 separa a taxa
  perform public.cobranca_desfazer(pb);
  select status into st from public.contrato_parcelas where id = pb;
  select count(*) into n from public.lancamentos where parcela_id = pb and estorno_de is not null;
  if st = 'atrasado' and n = n_real then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7a ' || st || ' estornos=' || n; end if;
  select count(*) into n from public.lancamentos where parcela_id = pb and status = 'previsto';
  if n = 1 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7b previstos=' || n; end if;
  select coalesce(sum(saldo), 0) into s from public.financeiro_contas();
  if s = s0 + 2000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7c saldo ' || s; end if;
  -- recebe de novo depois de desfazer (evento novo)
  perform public.cobranca_receber(pb, hoje, 'pix');
  execute 'reset role';
  select count(*) into n from public.eventos_outbox where tipo = 'pagamento.recebido' and agregado_id = pb;
  if n = 2 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7d eventos=' || n; end if;
  execute 'set local role authenticated';

  -- 8. Isentar C (motivo em botoes); motivo livre falha
  begin perform public.cobranca_isentar(pc, 'porque sim'); falhas := falhas + 1; msg := msg || ' |8a motivo livre';
  exception when others then ok := ok + 1; end;
  perform public.cobranca_isentar(pc, 'acordo');
  select p.status, l.status into st, st2 from public.contrato_parcelas p join public.lancamentos l on l.id = p.lancamento_id where p.id = pc;
  if st = 'isento' and st2 = 'cancelado' then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |8b ' || st || '/' || st2; end if;

  -- 9. D8: gravacao direta na cobranca de aluguel bloqueada; parcela de venda segue livre
  update public.contrato_parcelas set status = 'pago' where id = pc;
  get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9a update direto'; end if;
  begin
    insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, valor, status, tipo)
    values (ct, joao, date '2001-04-01', 1, 'aberto', 'aluguel');
    falhas := falhas + 1; msg := msg || ' |9b insert direto';
  exception when others then ok := ok + 1; end;
  insert into public.contrato_parcelas (contrato_id, corretor_id, competencia, valor, status, tipo)
  values (ct, joao, date '2001-04-01', 1, 'aberto', 'venda_parcela');
  ok := ok + 1;
  execute 'reset role';

  -- 10. Outra organizacao nao recebe; gestor e corretor da equipe tambem nao
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.cobranca_isentar(pc, 'acordo'); falhas := falhas + 1; msg := msg || ' |10a outra org';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_n;
  update public.membros set status = 'ativo', papel = 'gestor' where usuario_id = nova and org_id = org_j;
  execute 'set local role authenticated';
  begin perform public.cobranca_desfazer(pb); falhas := falhas + 1; msg := msg || ' |10b gestor desfez';
  exception when others then ok := ok + 1; end;
  execute 'reset role';
  update public.membros set papel = 'financeiro' where usuario_id = nova and org_id = org_j;
  execute 'set local role authenticated';
  perform public.cobranca_desfazer(pb);
  ok := ok + 1;
  execute 'reset role';

  -- 11. Aluguel muda: cobrancas em aberto a vencer e seus previstos passam a 2100
  update public.contratos set valor_aluguel = 2100 where id = ct;
  select count(*) into n from public.contrato_parcelas p join public.lancamentos l on l.id = p.lancamento_id
   where p.contrato_id = ct and p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento >= hoje and (p.valor <> 2100 or l.valor <> 2100);
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |11 nao atualizou ' || n; end if;

  -- 12. Encerrar: o que venceria depois de hoje fica isento e o previsto e cancelado; atrasada continua
  update public.contratos set status = 'encerrado' where id = ct;
  select count(*) into n from public.contrato_parcelas where contrato_id = ct and tipo = 'aluguel' and status = 'aberto' and data_vencimento > hoje;
  select status into st from public.contrato_parcelas where id = pb;
  if n = 0 and st = 'atrasado' then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |12 abertos=' || n || ' B=' || st; end if;
  select count(*) into n from public.lancamentos l join public.contrato_parcelas p on p.id = l.parcela_id
   where p.contrato_id = ct and p.isencao_motivo = 'contrato_encerrado' and l.status <> 'cancelado';
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |12b previstos vivos ' || n; end if;

  -- 13. Dia 31 em fevereiro vira o ultimo dia
  if privado.vencimento_no_mes(date '2027-02-01', 31) = date '2027-02-28' and privado.vencimento_no_mes(date '2028-02-01', 31) = date '2028-02-29'
    then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |13 fevereiro'; end if;

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, msg;
end $$;
