-- Teste da 0025 (equipe e convites). Rodar SEMPRE em transacao desfeita:
-- o bloco termina com raise exception 'RESULTADO ...', que desfaz tudo.
-- Dono: Sidinei (84f7f468, conta real autorizada). Convidado: Joao (conta de teste).
do $$
declare
  v_dono uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';
  v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  v_ana  uuid := '12483931-319a-4ae4-b643-1f71208bf8f8';
  v_org_dono uuid := '03b89985-96e0-46e0-90e3-69a579213043';
  v_org_joao uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  v_token text := 'token-de-teste-0025-abcdefghijklmnop';
  v_email text;
  v_res jsonb; v_n int; v_txt text; v_id uuid; v_membro uuid; v_sol_antiga uuid; v_sol_nova uuid;
  r text := ''; ok int := 0; falhas int := 0;
begin
  select lower(email) into v_email from auth.users where id = v_joao;
  select id into v_sol_antiga from public.solicitacoes where corretor_id = v_joao limit 1;

  -- 1. Dono cria convite (RLS)
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.convites (org_id, papel, email, token_hash, criado_por)
  values (v_org_dono, 'corretor', v_email, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_dono);
  ok := ok + 1; r := r || ' 1.convite_criado';
  begin
    insert into public.convites (org_id, papel, email, token_hash, criado_por)
    values (v_org_dono, 'dono', 'x@y.com', repeat('a', 64), v_dono);
    falhas := falhas + 1; r := r || ' 2.FALHA_convidou_dono';
  exception when check_violation then ok := ok + 1; r := r || ' 2.nao_convida_dono'; end;
  insert into public.convites (org_id, papel, email, token_hash, criado_por)
  values (v_org_dono, 'corretor', 'outra.pessoa@exemplo.com', encode(sha256(convert_to(v_token || 'B', 'UTF8')), 'hex'), v_dono);
  execute 'reset role';

  -- 3. Ana (outra org) nao ve convites; Joao tambem nao cria convite na org do dono
  perform set_config('request.jwt.claims', json_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.convites;
  if v_n = 0 then ok := ok + 1; r := r || ' 3.isolado'; else falhas := falhas + 1; r := r || ' 3.FALHA_ana_ve_' || v_n; end if;
  execute 'reset role';

  -- 4. Joao: token errado, e-mail errado, depois aceita
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.aceitar_convite('token-errado-0000000000000000');
    falhas := falhas + 1; r := r || ' 4a.FALHA';
  exception when others then ok := ok + 1; r := r || ' 4a.token_errado'; end;
  begin perform public.aceitar_convite(v_token || 'B');
    falhas := falhas + 1; r := r || ' 4b.FALHA';
  exception when others then ok := ok + 1; r := r || ' 4b.email_errado'; end;
  v_res := public.aceitar_convite(v_token);
  if v_res->>'org_id' = v_org_dono::text and v_res->>'papel' = 'corretor' then ok := ok + 1; r := r || ' 4c.aceito';
  else falhas := falhas + 1; r := r || ' 4c.FALHA'; end if;
  begin perform public.aceitar_convite(v_token);
    falhas := falhas + 1; r := r || ' 4d.FALHA_reuso';
  exception when others then ok := ok + 1; r := r || ' 4d.sem_reuso'; end;
  execute 'reset role';

  select count(*) into v_n from public.membros where usuario_id = v_joao and status = 'ativo' and org_id = v_org_dono;
  select status into v_txt from public.membros where usuario_id = v_joao and org_id = v_org_joao;
  if v_n = 1 and v_txt = 'suspenso' then ok := ok + 1; r := r || ' 5.uma_ativa'; else falhas := falhas + 1; r := r || ' 5.FALHA'; end if;
  select tipo into v_txt from public.organizacoes where id = v_org_dono;
  if v_txt = 'imobiliaria' then ok := ok + 1; r := r || ' 6.virou_imobiliaria'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;
  select count(*) into v_n from public.eventos_outbox where tipo = 'membro.entrou' and org_id = v_org_dono;
  if v_n = 1 then ok := ok + 1; r := r || ' 7.evento'; else falhas := falhas + 1; r := r || ' 7.FALHA'; end if;
  begin
    insert into public.membros (org_id, usuario_id, papel, status) values (v_org_joao, v_joao, 'dono', 'ativo')
    on conflict (org_id, usuario_id) do update set status = 'ativo';
    falhas := falhas + 1; r := r || ' 8.FALHA_duas_ativas';
  exception when unique_violation then ok := ok + 1; r := r || ' 8.indice_unico'; end;

  -- 9. Joao: registro novo nasce na imobiliaria; registro antigo continua editavel
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.solicitacoes (corretor_id, cliente_nome, cliente_phone, cidade)
  values (v_joao, 'Teste 0025', '47999990000', 'Jaragua do Sul') returning id into v_sol_nova;
  select org_id::text into v_txt from public.solicitacoes where id = v_sol_nova;
  if v_txt = v_org_dono::text then ok := ok + 1; r := r || ' 9a.novo_na_imobiliaria'; else falhas := falhas + 1; r := r || ' 9a.FALHA'; end if;
  if v_sol_antiga is not null then
    update public.solicitacoes set observacoes = coalesce(observacoes, '') where id = v_sol_antiga;
    get diagnostics v_n = row_count;
    if v_n = 1 then ok := ok + 1; r := r || ' 9b.antigo_editavel'; else falhas := falhas + 1; r := r || ' 9b.FALHA'; end if;
  end if;
  -- corretor nao ve convites nem altera a equipe
  select count(*) into v_n from public.convites;
  if v_n = 0 then ok := ok + 1; r := r || ' 9c.corretor_sem_convites'; else falhas := falhas + 1; r := r || ' 9c.FALHA'; end if;
  select id into v_membro from public.membros where usuario_id = v_dono and org_id = v_org_dono;
  begin perform public.equipe_alterar_membro(v_membro, 'corretor', null);
    falhas := falhas + 1; r := r || ' 9d.FALHA';
  exception when others then ok := ok + 1; r := r || ' 9d.corretor_nao_altera'; end;
  execute 'reset role';

  -- 10. Dono: lista com e-mail, nao altera a si mesmo, suspende Joao
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.equipe_listar() where email is not null;
  if v_n = 2 then ok := ok + 1; r := r || ' 10a.lista_dono'; else falhas := falhas + 1; r := r || ' 10a.FALHA_' || v_n; end if;
  begin perform public.equipe_alterar_membro(v_membro, 'gestor', null);
    falhas := falhas + 1; r := r || ' 10b.FALHA';
  exception when others then ok := ok + 1; r := r || ' 10b.nao_altera_a_si'; end;
  begin perform public.equipe_sair();
    falhas := falhas + 1; r := r || ' 10c.FALHA';
  exception when others then ok := ok + 1; r := r || ' 10c.dono_nao_sai_da_propria'; end;
  select id into v_id from public.membros where usuario_id = v_joao and org_id = v_org_dono;
  perform public.equipe_alterar_membro(v_id, 'gestor', null);
  perform public.equipe_alterar_membro(v_id, null, 'suspenso');
  execute 'reset role';

  select org_id::text into v_txt from public.membros where usuario_id = v_joao and status = 'ativo';
  if v_txt = v_org_joao::text then ok := ok + 1; r := r || ' 11.voltou_pessoal'; else falhas := falhas + 1; r := r || ' 11.FALHA'; end if;

  -- 12. Joao (ex-membro): nao le nem altera o registro da imobiliaria; o antigo segue editavel
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.solicitacoes set observacoes = 'x' where id = v_sol_nova;
  get diagnostics v_n = row_count;
  if v_n = 0 then ok := ok + 1; r := r || ' 12a.ex_membro_nao_altera'; else falhas := falhas + 1; r := r || ' 12a.FALHA'; end if;
  if v_sol_antiga is not null then
    update public.solicitacoes set observacoes = coalesce(observacoes, '') where id = v_sol_antiga;
    get diagnostics v_n = row_count;
    if v_n = 1 then ok := ok + 1; r := r || ' 12b.antigo_ok'; else falhas := falhas + 1; r := r || ' 12b.FALHA'; end if;
  end if;
  select count(*) into v_n from public.equipe_listar() where status = 'ativo'; -- H8: ha ex-membro suspenso de teste anterior
  if v_n = 1 then ok := ok + 1; r := r || ' 12c.lista_pessoal'; else falhas := falhas + 1; r := r || ' 12c.FALHA_' || v_n; end if;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
