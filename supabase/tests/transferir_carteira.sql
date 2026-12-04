-- Teste da 0025b. Rodar em transacao desfeita (termina com raise exception 'RESULTADO').
-- Requer a 0025 aplicada. Dono: Sidinei (84f7f468, autorizado). Membro: Joao (teste).
do $$
declare
  v_dono uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6'; v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  v_org_dono uuid := '03b89985-96e0-46e0-90e3-69a579213043'; v_org_joao uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  v_token text := 'token-de-teste-0025b-abcdefghijklmnop';
  v_email text; v_res jsonb; v_n int; v_txt text; v_sol uuid; v_neg uuid; v_id uuid; v_sol_antiga uuid;
  r text := ''; ok int := 0; falhas int := 0;
begin
  select lower(email) into v_email from auth.users where id = v_joao;
  select id into v_sol_antiga from public.solicitacoes where corretor_id = v_joao and org_id = v_org_joao limit 1;
  insert into public.convites (org_id, papel, email, token_hash, criado_por)
  values (v_org_dono, 'corretor', v_email, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_dono);

  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.aceitar_convite(v_token);
  insert into public.solicitacoes (corretor_id, cliente_nome, cliente_phone, cidade)
  values (v_joao, 'Teste 0025b', '47999990001', 'Jaragua do Sul') returning id into v_sol;
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_joao, 'contato', 'Teste 0025b') returning id into v_neg;
  -- corretor nao passa carteira
  begin perform public.equipe_transferir_carteira(v_joao, v_dono); falhas := falhas + 1; r := r || ' 1.FALHA';
  exception when others then ok := ok + 1; r := r || ' 1.corretor_nao_passa'; end;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- dono ve o registro do membro (org_ler)
  select count(*) into v_n from public.solicitacoes where id = v_sol;
  if v_n = 1 then ok := ok + 1; r := r || ' 2.dono_ve_equipe'; else falhas := falhas + 1; r := r || ' 2.FALHA'; end if;
  begin perform public.equipe_transferir_carteira(v_joao, v_joao); falhas := falhas + 1; r := r || ' 3.FALHA';
  exception when others then ok := ok + 1; r := r || ' 3.mesma_pessoa'; end;
  -- suspende Joao e passa a carteira dele para o dono
  select id into v_id from public.membros where usuario_id = v_joao and org_id = v_org_dono;
  perform public.equipe_alterar_membro(v_id, null, 'suspenso');
  begin perform public.equipe_transferir_carteira(v_dono, v_joao); falhas := falhas + 1; r := r || ' 4.FALHA';
  exception when others then ok := ok + 1; r := r || ' 4.recebedor_inativo'; end;
  v_res := public.equipe_transferir_carteira(v_joao, v_dono);
  if (v_res->>'solicitacoes')::int = 1 and (v_res->>'negociacoes')::int = 1 and (v_res->>'ficaram')::int = 0 then
    ok := ok + 1; r := r || ' 5.transferiu ' || v_res::text;
  else falhas := falhas + 1; r := r || ' 5.FALHA ' || v_res::text; end if;
  execute 'reset role';

  select corretor_id::text || '/' || org_id::text into v_txt from public.solicitacoes where id = v_sol;
  if v_txt = v_dono::text || '/' || v_org_dono::text then ok := ok + 1; r := r || ' 6.org_mantida'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;
  if v_sol_antiga is not null then
    select corretor_id::text into v_txt from public.solicitacoes where id = v_sol_antiga;
    if v_txt = v_joao::text then ok := ok + 1; r := r || ' 7.pessoal_intocado'; else falhas := falhas + 1; r := r || ' 7.FALHA'; end if;
  end if;
  select count(*) into v_n from public.eventos_outbox where tipo = 'carteira.transferida' and org_id = v_org_dono;
  if v_n = 1 then ok := ok + 1; r := r || ' 8.evento'; else falhas := falhas + 1; r := r || ' 8.FALHA'; end if;

  -- ex-membro nao ve mais o pedido (nao e mais dele)
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.solicitacoes where id = v_sol;
  if v_n = 0 then ok := ok + 1; r := r || ' 9.ex_membro_nao_ve'; else falhas := falhas + 1; r := r || ' 9.FALHA'; end if;
  select count(*) into v_n from public.negociacoes where id = v_neg;
  if v_n = 0 then ok := ok + 1; r := r || ' 10.negociacao_fora'; else falhas := falhas + 1; r := r || ' 10.FALHA'; end if;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
