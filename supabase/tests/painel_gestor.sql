-- Teste da 0029 (painel do gestor). Rodar em transacao desfeita: termina com raise exception 'RESULTADO ...'.
-- Monta na org do Sidinei (dono) a Ana como corretora e o Marcos como gestor; nada fica gravado.
do $$
declare
  v_sid uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';
  v_par uuid := 'ffefbdd8-f104-4158-9a8c-0a3f97377c7f';
  v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  v_ana uuid := '12483931-319a-4ae4-b643-1f71208bf8f8';
  v_mar uuid := 'c08cc9cf-a683-44d0-b76a-ece4ef016a67';
  v_org uuid := '03b89985-96e0-46e0-90e3-69a579213043';
  v_parc uuid := 'c6258001-ce34-462d-8de2-81df49ad44f2';
  v_imovel uuid := '4e5554c9-995b-4eee-a46e-6b919770ff55';
  v_neg uuid; v_c uuid; j jsonb; j2 jsonb; v_n int; v_num numeric; r text := ''; ok int := 0; falhas int := 0;
begin
  update public.membros set status = 'suspenso' where usuario_id in (v_ana, v_mar) and status = 'ativo';
  insert into public.membros (org_id, usuario_id, papel, status) values (v_org, v_ana, 'corretor', 'ativo'), (v_org, v_mar, 'gestor', 'ativo');

  -- Movimento da Ana no mes: negocio fechado com comissao paga, visita e proposta
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_ana, 'Visita', 'Painel 1');
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_ana, 'Fechamento', 'Painel 2') returning id into v_neg;
  perform public.comissao_gerar(v_neg);
  select id into v_c from public.comissoes where chave_negocio = v_neg;
  insert into public.visitas (corretor_id, imovel_id, agendada_para) values (v_ana, v_imovel, now());
  insert into public.propostas (corretor_id, imovel_id, autor, valor) values (v_ana, v_imovel, 'cliente', 300000);
  -- Proposta do Sidinei na parceria (o parceiro ve, mas e da org do Sidinei)
  insert into public.propostas (corretor_id, imovel_id, parceria_id, autor, valor) values (v_sid, v_imovel, v_parc, 'proprietario', 500000);

  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_informar(v_c, 'manual', 300000, 6);
  perform public.comissao_conferir(v_c);
  perform public.comissao_marcar_paga(v_c);
  j := public.painel_equipe(current_date);
  execute 'reset role';

  -- 1-4. Numeros batem com as tabelas (contados aqui sem RLS)
  select count(*) into v_n from public.negociacoes where org_id = v_org;
  if (select coalesce(sum((x->>'total')::int), 0) from jsonb_array_elements(j->'funil') x) = v_n then ok := ok + 1; r := r || ' 1.funil';
  else falhas := falhas + 1; r := r || ' 1.FALHA'; end if;
  select count(*) into v_n from public.visitas where org_id = v_org and status <> 'cancelada'
    and agendada_para >= (j->>'inicio')::timestamptz and agendada_para < (j->>'fim')::timestamptz;
  if (select coalesce(sum((x->>'total')::int), 0) from jsonb_array_elements(j->'visitas') x) = v_n and v_n >= 1 then ok := ok + 1; r := r || ' 2.visitas';
  else falhas := falhas + 1; r := r || ' 2.FALHA_' || v_n; end if;
  select count(*) into v_n from public.propostas where org_id = v_org
    and created_at >= (j->>'inicio')::timestamptz and created_at < (j->>'fim')::timestamptz;
  if (select coalesce(sum((x->>'total')::int), 0) from jsonb_array_elements(j->'propostas') x) = v_n and v_n >= 2 then ok := ok + 1; r := r || ' 3.propostas';
  else falhas := falhas + 1; r := r || ' 3.FALHA_' || v_n; end if;
  select (x->>'paga')::numeric into v_num from jsonb_array_elements(j->'comissoes') x where x->>'corretor_id' = v_ana::text;
  if v_num = 18000 and (select (x->>'total')::int from jsonb_array_elements(j->'fechados') x where x->>'corretor_id' = v_ana::text) = 1
  then ok := ok + 1; r := r || ' 4.comissao_e_fechado';
  else falhas := falhas + 1; r := r || ' 4.FALHA_' || coalesce(v_num::text, 'null'); end if;
  if jsonb_array_length(j->'membros') = 3 then ok := ok + 1; r := r || ' 5.membros'; else falhas := falhas + 1; r := r || ' 5.FALHA'; end if;

  -- 6. Gestor ve o mesmo que o dono
  perform set_config('request.jwt.claims', json_build_object('sub', v_mar, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j2 := public.painel_equipe(current_date);
  execute 'reset role';
  if j2 = j then ok := ok + 1; r := r || ' 6.gestor_igual_dono'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;

  -- 7. Corretor nao ve
  perform set_config('request.jwt.claims', json_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.painel_equipe(current_date); falhas := falhas + 1; r := r || ' 7.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 7.corretor_nao_ve'; end;
  execute 'reset role';

  -- 8. Financeiro nao ve (painel e de dono/gestor)
  update public.membros set papel = 'financeiro' where usuario_id = v_mar and org_id = v_org and status = 'ativo';
  perform set_config('request.jwt.claims', json_build_object('sub', v_mar, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.painel_equipe(current_date); falhas := falhas + 1; r := r || ' 8.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 8.financeiro_nao_ve'; end;
  execute 'reset role';

  -- 9. Parceiro (dono de outra org) nao conta a proposta do Sidinei na parceria nem ve a equipe dele
  perform set_config('request.jwt.claims', json_build_object('sub', v_par, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j2 := public.painel_equipe(current_date);
  execute 'reset role';
  if (j2->>'org_id')::uuid <> v_org
     and not exists (select 1 from jsonb_array_elements(j2->'propostas') x where x->>'corretor_id' in (v_sid::text, v_ana::text))
     and not exists (select 1 from jsonb_array_elements(j2->'membros') x where x->>'usuario_id' in (v_sid::text, v_ana::text))
  then ok := ok + 1; r := r || ' 9.outra_org_isolada'; else falhas := falhas + 1; r := r || ' 9.FALHA'; end if;

  -- 10. Mes passado nao traz o movimento de hoje
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  j2 := public.painel_equipe((current_date - interval '1 month')::date);
  execute 'reset role';
  if not exists (select 1 from jsonb_array_elements(j2->'fechados') x where x->>'corretor_id' = v_ana::text)
     and not exists (select 1 from jsonb_array_elements(j2->'comissoes') x where x->>'corretor_id' = v_ana::text and (x->>'paga')::numeric > 0)
  then ok := ok + 1; r := r || ' 10.filtra_mes'; else falhas := falhas + 1; r := r || ' 10.FALHA'; end if;

  -- 11. Anonimo nao executa
  begin
    execute 'set local role anon';
    perform public.painel_equipe(current_date);
    execute 'reset role';
    falhas := falhas + 1; r := r || ' 11.FALHA';
  exception when insufficient_privilege then execute 'reset role'; ok := ok + 1; r := r || ' 11.anon_nao_executa'; end;

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
