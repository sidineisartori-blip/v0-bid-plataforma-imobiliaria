-- Teste de papeis da equipe (Fase 3, Etapa 2). Rodar SEMPRE em transacao desfeita:
-- o bloco termina com raise exception 'RESULTADO ...'. Resultado em 04/12: 16/16.
-- Equipe montada na org do Sidinei (dono, autorizado): Joao corretor, Ana assistente,
-- Marcos financeiro, CORRETOR TESTE gestor. As tres ultimas contas nao tem login, entao
-- entram direto em membros (o mesmo que aceitar_convite faria).
do $$
declare
  v_dono uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';
  v_org uuid := '03b89985-96e0-46e0-90e3-69a579213043';
  v_cor uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  v_ass uuid := '12483931-319a-4ae4-b643-1f71208bf8f8';
  v_fin uuid := 'c08cc9cf-a683-44d0-b76a-ece4ef016a67';
  v_ges uuid := 'ffefbdd8-f104-4158-9a8c-0a3f97377c7f';
  v_sol uuid; v_neg uuid; v_n int; v_mdono uuid; r text := ''; ok int := 0; falhas int := 0;
  p record;
begin
  for p in select * from (values (v_cor,'corretor'),(v_ass,'assistente'),(v_fin,'financeiro'),(v_ges,'gestor')) x(u,papel) loop
    update public.membros set status = 'suspenso' where usuario_id = p.u and status = 'ativo';
    insert into public.membros (org_id, usuario_id, papel, status) values (v_org, p.u, p.papel, 'ativo');
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', v_cor, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.solicitacoes (corretor_id, cliente_nome, cliente_phone, cidade) values (v_cor, 'Teste papeis', '47999990002', 'Jaragua do Sul') returning id into v_sol;
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_cor, 'contato', 'Teste papeis') returning id into v_neg;
  select count(*) into v_n from public.solicitacoes where org_id = v_org and corretor_id <> v_cor;
  if v_n = 0 then ok := ok + 1; r := r || ' 1.corretor_so_o_seu'; else falhas := falhas + 1; r := r || ' 1.FALHA_' || v_n; end if;
  select count(*) into v_n from public.equipe_listar() where email is not null;
  if v_n = 0 then ok := ok + 1; r := r || ' 2.corretor_sem_emails'; else falhas := falhas + 1; r := r || ' 2.FALHA'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_ass, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.solicitacoes where id = v_sol;
  if v_n = 1 then ok := ok + 1; r := r || ' 3.assistente_ve_pedido'; else falhas := falhas + 1; r := r || ' 3.FALHA'; end if;
  select count(*) into v_n from public.negociacoes where id = v_neg;
  if v_n = 1 then ok := ok + 1; r := r || ' 4.assistente_ve_negociacao'; else falhas := falhas + 1; r := r || ' 4.FALHA'; end if;
  select count(*) into v_n from public.contratos where org_id = v_org;
  if v_n = 0 then ok := ok + 1; r := r || ' 5.assistente_sem_contratos'; else falhas := falhas + 1; r := r || ' 5.FALHA_' || v_n; end if;
  update public.solicitacoes set observacoes = 'x' where id = v_sol; get diagnostics v_n = row_count;
  if v_n = 0 then ok := ok + 1; r := r || ' 6.assistente_nao_altera'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;
  begin perform public.equipe_transferir_carteira(v_cor, v_ass); falhas := falhas + 1; r := r || ' 7.FALHA';
  exception when others then ok := ok + 1; r := r || ' 7.assistente_nao_passa'; end;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_fin, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.solicitacoes where id = v_sol;
  if v_n = 0 then ok := ok + 1; r := r || ' 8.financeiro_sem_pedido_alheio'; else falhas := falhas + 1; r := r || ' 8.FALHA'; end if;
  select count(*) into v_n from public.negociacoes where id = v_neg;
  if v_n = 0 then ok := ok + 1; r := r || ' 9.financeiro_sem_crm_alheio'; else falhas := falhas + 1; r := r || ' 9.FALHA'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_ges, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.solicitacoes where id = v_sol;
  if v_n = 1 then ok := ok + 1; r := r || ' 10.gestor_ve'; else falhas := falhas + 1; r := r || ' 10.FALHA'; end if;
  select count(*) into v_n from public.equipe_listar();
  if v_n = 5 then ok := ok + 1; r := r || ' 11.gestor_lista_5'; else falhas := falhas + 1; r := r || ' 11.FALHA_' || v_n; end if;
  select id into v_mdono from public.membros where usuario_id = v_dono and org_id = v_org;
  begin perform public.equipe_alterar_membro(v_mdono, 'corretor', null); falhas := falhas + 1; r := r || ' 12.FALHA';
  exception when others then ok := ok + 1; r := r || ' 12.gestor_nao_mexe_dono'; end;
  begin perform public.equipe_transferir_carteira(v_dono, v_ges); falhas := falhas + 1; r := r || ' 13.FALHA';
  exception when others then ok := ok + 1; r := r || ' 13.gestor_nao_passa_dono'; end;
  perform public.equipe_transferir_carteira(v_cor, v_ges);
  execute 'reset role';
  select count(*) into v_n from public.solicitacoes where id = v_sol and corretor_id = v_ges;
  if v_n = 1 then ok := ok + 1; r := r || ' 14.gestor_passou_corretor'; else falhas := falhas + 1; r := r || ' 14.FALHA'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', '28ab1b3a-8ad1-4db3-9da4-a6da64921316', 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.solicitacoes where id = v_sol;
  if v_n = 0 then ok := ok + 1; r := r || ' 15.outra_org_nao_ve'; else falhas := falhas + 1; r := r || ' 15.FALHA'; end if;
  select count(*) into v_n from public.equipe_listar();
  if v_n = 1 then ok := ok + 1; r := r || ' 16.outra_org_so_a_sua'; else falhas := falhas + 1; r := r || ' 16.FALHA_' || v_n; end if;
  execute 'reset role';
  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
