-- Teste da 0030 (livro-razao). Roda dentro de transacao e termina SEMPRE com
-- erro proposital "RESULTADO ...", que desfaz tudo. Colar depois da migracao
-- (ou junto, no mesmo bloco, antes de aplicar).
-- Fixtures: Joao (dono da org c1014f11) e a conta de teste "CORRETOR TESTE BID"
-- (dona da org 08bcd497), que entra na equipe do Joao so dentro da transacao
-- para testar os papeis (financeiro, gestor, corretor).
do $$
declare
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e'; org_j uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  ok int := 0; falhas int := 0; msg text := '';
  e1 uuid; s1 uuid; est uuid; x uuid; caixa uuid; n int; v numeric; s numeric; d date; err text;
begin
  -- 1. Joao (dono) lanca entrada realizada de 1000
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  e1 := public.lancamento_criar('entrada', 'outra_receita', 'Teste entrada', 1000, current_date);
  select saldo into s from public.financeiro_contas() where principal;
  if s = 1000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |1 saldo=' || s; end if;

  -- 2. Saida prevista 300 nao mexe no saldo; realizar mexe
  s1 := public.lancamento_criar('saida', 'aluguel_escritorio', 'Aluguel sala', 300, current_date + 3, false);
  select saldo into s from public.financeiro_contas() where principal;
  if s = 1000 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2a saldo=' || s; end if;
  perform public.lancamento_realizar(s1, current_date, 310);
  select saldo into s from public.financeiro_contas() where principal;
  if s = 690 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |2b saldo=' || s; end if;

  -- 3. Estornar a entrada: saldo -310; estornar de novo e estornar o estorno falham
  est := public.lancamento_estornar(e1, 'valor_errado');
  select saldo into s from public.financeiro_contas() where principal;
  if s = -310 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |3a saldo=' || s; end if;
  begin perform public.lancamento_estornar(e1, 'outro'); falhas := falhas + 1; msg := msg || ' |3b estornou 2x';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_estornar(est, 'outro'); falhas := falhas + 1; msg := msg || ' |3c estornou estorno';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_estornar(s1, 'qualquer'); falhas := falhas + 1; msg := msg || ' |3d motivo livre';
  exception when others then ok := ok + 1; end;

  -- 4. Validacoes: categoria de outro tipo, valor zero, realizar realizado, cancelar realizado
  begin perform public.lancamento_criar('entrada', 'aluguel_escritorio', 'x', 10, current_date); falhas := falhas + 1; msg := msg || ' |4a categoria';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_criar('saida', 'outra_despesa', 'x', 0, current_date); falhas := falhas + 1; msg := msg || ' |4b valor0';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_realizar(s1); falhas := falhas + 1; msg := msg || ' |4c realizar 2x';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_cancelar(s1); falhas := falhas + 1; msg := msg || ' |4d cancelar realizado';
  exception when others then ok := ok + 1; end;

  -- 5. Recorrencia mensal: 12 previstos, dia 31 vira fim do mes, mesmo grupo
  x := public.lancamento_criar('saida', 'marketing_portais', 'Portal', 99.9, date '2027-01-31', false, null, 'mensal');
  select count(*), min(vencimento) filter (where competencia = date '2027-02-01') into n, d
    from public.lancamentos where grupo_id = (select grupo_id from public.lancamentos where id = x);
  if n = 12 and d = date '2027-02-28' then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |5 n=' || n || ' fev=' || coalesce(d::text, '-'); end if;
  perform public.lancamento_cancelar(x);
  if (select status from public.lancamentos where id = x) = 'cancelado' then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |5b'; end if;

  -- 6. Conta nova "Caixa" com saldo inicial 50; lancamento nela
  caixa := public.conta_salvar(null, 'Caixa', 'caixa', 50, current_date);
  perform public.lancamento_criar('entrada', 'taxa_administracao', 'Taxa', 20, current_date, true, caixa);
  select saldo into s from public.financeiro_contas() where id = caixa;
  select count(*) into n from public.financeiro_contas();
  if s = 70 and n = 2 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |6 caixa=' || s || ' contas=' || n; end if;
  begin perform public.conta_salvar((select id from public.contas_financeiras where org_id = org_j and principal), 'Principal', 'banco', 0, null, false);
    falhas := falhas + 1; msg := msg || ' |6b desativou principal';
  exception when others then ok := ok + 1; end;

  -- 7. Gravacao direta bloqueada (D8)
  begin
    insert into public.lancamentos (corretor_id, org_id, tipo, categoria, descricao, valor, data)
    values (joao, org_j, 'entrada', 'outra_receita', 'direto', 1, current_date);
    falhas := falhas + 1; msg := msg || ' |7a insert direto';
  exception when others then ok := ok + 1; end;
  update public.lancamentos set valor = 1 where id = s1;
  get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7b update direto'; end if;
  delete from public.lancamentos where id = s1;
  get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |7c delete direto'; end if;
  execute 'reset role';

  -- 8. Outra organizacao (conta nova, dona da propria) nao ve nem mexe no do Joao
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.lancamentos where org_id = org_j;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |8a viu ' || n; end if;
  select count(*) into n from public.contas_financeiras where org_id = org_j;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |8b viu contas ' || n; end if;
  begin perform public.lancamento_estornar(s1, 'outro'); falhas := falhas + 1; msg := msg || ' |8c estornou de outra org';
  exception when others then ok := ok + 1; end;
  begin perform public.lancamento_criar('entrada', 'outra_receita', 'x', 1, current_date, true, caixa); falhas := falhas + 1; msg := msg || ' |8d usou conta alheia';
  exception when others then ok := ok + 1; end;
  -- a propria conta principal nasce na primeira leitura
  select count(*) into n from public.financeiro_contas() fc join public.contas_financeiras c on c.id = fc.id where c.principal; -- H8: a org ja tem outras contas
  if n = 1 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |8e contas propria=' || n; end if;
  execute 'reset role';

  -- 9. Papeis dentro da org do Joao: financeiro grava; gestor le e nao grava; corretor nao ve
  update public.membros set status = 'suspenso' where usuario_id = nova and org_id = org_n;
  update public.membros set status = 'ativo', papel = 'financeiro' where usuario_id = nova and org_id = org_j;
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  x := public.lancamento_criar('saida', 'tarifas_bancarias', 'Tarifa', 12.5, current_date);
  if x is not null then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9a financeiro'; end if;
  execute 'reset role';

  update public.membros set papel = 'gestor' where usuario_id = nova and org_id = org_j;
  execute 'set local role authenticated';
  select count(*) into n from public.lancamentos where org_id = org_j;
  if n > 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9b gestor nao le'; end if;
  begin perform public.lancamento_criar('saida', 'outra_despesa', 'x', 1, current_date); falhas := falhas + 1; msg := msg || ' |9c gestor gravou';
  exception when others then ok := ok + 1; end;
  execute 'reset role';

  update public.membros set papel = 'corretor' where usuario_id = nova and org_id = org_j;
  -- o corretor e o "corretor_id" de um lancamento (o da tarifa): a politica antiga own_lancamentos
  -- deixaria ler; a restrictive nova barra
  execute 'set local role authenticated';
  select count(*) into n from public.lancamentos where org_id = org_j;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |9d corretor viu ' || n; end if;
  begin perform public.financeiro_contas(); falhas := falhas + 1; msg := msg || ' |9e corretor viu saldo';
  exception when others then ok := ok + 1; end;
  execute 'reset role';

  -- 10. Anonimo nao le
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin select count(*) into n from public.lancamentos; exception when insufficient_privilege then n := 0; end;
  if n = 0 then ok := ok + 1; else falhas := falhas + 1; msg := msg || ' |10 anon'; end if;
  execute 'reset role';

  -- 11. Chave de origem unica (proximas etapas): duas linhas iguais falham; depois do estorno, pode de novo
  insert into public.lancamentos (corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, data, realizado_em, origem_tabela, origem_id, origem_papel)
  values (joao, org_j, privado.conta_principal(org_j), 'entrada', 'aluguel_recebido', 'a', 1, current_date, current_date, 'contrato_parcelas', e1, 'aluguel')
  returning id into x;
  begin
    insert into public.lancamentos (corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, data, realizado_em, origem_tabela, origem_id, origem_papel)
    values (joao, org_j, privado.conta_principal(org_j), 'entrada', 'aluguel_recebido', 'b', 1, current_date, current_date, 'contrato_parcelas', e1, 'aluguel');
    falhas := falhas + 1; msg := msg || ' |11a duplicou';
  exception when unique_violation then ok := ok + 1; end;

  -- 12. (0030b) data anterior ao saldo inicial: principal aceita ontem; Caixa (saldo de hoje) recusa ontem
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.lancamento_criar('saida', 'outra_despesa', 'Ontem', 1, current_date - 1);
  ok := ok + 1;
  begin perform public.lancamento_criar('saida', 'outra_despesa', 'Ontem caixa', 1, current_date - 1, true, caixa);
    falhas := falhas + 1; msg := msg || ' |12 caixa aceitou data antiga';
  exception when others then ok := ok + 1; end;
  x := public.conta_salvar(null, 'Banco zero', 'banco', 0);
  if (select saldo_inicial_em from public.contas_financeiras where id = x) = date '2000-01-01' then ok := ok + 1;
  else falhas := falhas + 1; msg := msg || ' |12c data conta zero'; end if;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, msg;
end $$;
