-- Teste da 0027 (aceites). Rodar em transacao desfeita: termina com raise exception 'RESULTADO ...'.
-- Usa a parceria real c6258001 (CORRETOR TESTE proponente x Sidinei receptor; conta do
-- Sidinei autorizada para testes) e o contrato 2ebbfbfa (do Marcos). Nada fica gravado.
do $$
declare
  v_sid uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';
  v_par uuid := 'ffefbdd8-f104-4158-9a8c-0a3f97377c7f';
  v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  v_marcos uuid := 'c08cc9cf-a683-44d0-b76a-ece4ef016a67';
  v_parc uuid := 'c6258001-ce34-462d-8de2-81df49ad44f2';
  v_ctr uuid := '2ebbfbfa-16ab-4409-8658-4dc8c5a5d15a';
  v_a uuid; v_c uuid; v_n int; r text := ''; ok int := 0; falhas int := 0;
  h text := repeat('ab', 32); t text := repeat('Termo de parceria de teste. ', 4);
begin
  insert into public.aceites (documento_tipo, documento_id, parte, texto, hash_documento, nome_esperado, token_hash, criado_por)
  values ('termo_parceria', v_parc, 'receptor', t, h, 'Sidinei Sartori', repeat('01', 32), v_par) returning id into v_a;
  ok := ok + 1; r := r || ' 1.cria_link';

  begin insert into public.aceites (documento_tipo, documento_id, parte, texto, hash_documento, nome_esperado, token_hash)
    values ('termo_parceria', v_parc, 'receptor', t, h, 'Sidinei Sartori', repeat('02', 32));
    falhas := falhas + 1; r := r || ' 2.FALHA';
  exception when unique_violation then ok := ok + 1; r := r || ' 2.um_link_aberto_por_parte'; end;

  begin insert into public.aceites (documento_tipo, documento_id, parte, texto, hash_documento, nome_esperado, token_hash)
    values ('termo_parceria', v_parc, 'cliente', t, h, 'Fulano', repeat('03', 32));
    falhas := falhas + 1; r := r || ' 3.FALHA';
  exception when check_violation then ok := ok + 1; r := r || ' 3.parte_do_tipo'; end;

  insert into public.aceites (documento_tipo, documento_id, parte, org_id, texto, hash_documento, nome_esperado, token_hash, criado_por)
  values ('contrato', v_ctr, 'cliente', 'c2773040-85dd-4fad-ad56-eb5988167541', t, h, 'Joao Costa', repeat('04', 32), v_marcos) returning id into v_c;

  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.aceites where id = v_a;
  if v_n = 1 then ok := ok + 1; r := r || ' 4.receptor_le'; else falhas := falhas + 1; r := r || ' 4.FALHA'; end if;
  select count(*) into v_n from public.aceites where id = v_c;
  if v_n = 0 then ok := ok + 1; r := r || ' 5.nao_le_contrato_alheio'; else falhas := falhas + 1; r := r || ' 5.FALHA'; end if;
  begin update public.aceites set aceito_em = now(), nome_conferido = 'x', hash_aceite = h where id = v_a;
    get diagnostics v_n = row_count;
    if v_n = 0 then ok := ok + 1; r := r || ' 6.usuario_nao_grava'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 6.usuario_nao_grava'; end;
  begin insert into public.aceites (documento_tipo, documento_id, parte, texto, hash_documento, nome_esperado, token_hash)
    values ('termo_parceria', v_parc, 'proponente', t, h, 'X', repeat('05', 32));
    falhas := falhas + 1; r := r || ' 7.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 7.usuario_nao_cria'; end;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_par, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.aceites where id = v_a;
  if v_n = 1 then ok := ok + 1; r := r || ' 8.proponente_le'; else falhas := falhas + 1; r := r || ' 8.FALHA'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.aceites where id in (v_a, v_c); -- H8: Joao tem aceites proprios desde 04/12
  if v_n = 0 then ok := ok + 1; r := r || ' 9.terceiro_nao_le'; else falhas := falhas + 1; r := r || ' 9.FALHA_' || v_n; end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_marcos, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.aceites where id = v_c;
  if v_n = 1 then ok := ok + 1; r := r || ' 10.dono_do_contrato_le'; else falhas := falhas + 1; r := r || ' 10.FALHA'; end if;
  execute 'reset role';

  -- Aceite pelo servidor
  perform set_config('request.jwt.claims', '', true);
  update public.aceites set aceito_em = now(), nome_conferido = 'Sidinei Sartori', hash_aceite = h, ip = '1.2.3.4' where id = v_a;
  select count(*) into v_n from public.eventos_outbox where tipo = 'aceite.registrado' and agregado_id = v_a;
  if v_n = 1 then ok := ok + 1; r := r || ' 11.evento_publicado'; else falhas := falhas + 1; r := r || ' 11.FALHA'; end if;

  begin update public.aceites set recusado_em = now() where id = v_a; falhas := falhas + 1; r := r || ' 12.FALHA';
  exception when others then ok := ok + 1; r := r || ' 12.respondido_nao_muda'; end;
  begin update public.aceites set texto = t || 'x' where id = v_c; falhas := falhas + 1; r := r || ' 13.FALHA';
  exception when others then ok := ok + 1; r := r || ' 13.texto_nao_muda'; end;
  begin update public.aceites set aceito_em = now() where id = v_c; falhas := falhas + 1; r := r || ' 14.FALHA';
  exception when check_violation then ok := ok + 1; r := r || ' 14.aceite_exige_nome_e_hash'; end;

  -- Novo link depois do aceite pode existir (o anterior saiu do indice de abertos)
  insert into public.aceites (documento_tipo, documento_id, parte, texto, hash_documento, nome_esperado, token_hash)
  values ('termo_parceria', v_parc, 'receptor', t, h, 'Sidinei Sartori', repeat('06', 32));
  ok := ok + 1; r := r || ' 15.novo_link_apos_resposta';

  update public.aceites set recusado_em = now() where id = v_c;
  select count(*) into v_n from public.eventos_outbox where tipo = 'aceite.recusado' and agregado_id = v_c;
  if v_n = 1 then ok := ok + 1; r := r || ' 16.recusa_publicada'; else falhas := falhas + 1; r := r || ' 16.FALHA'; end if;

  select count(*) into v_n from pg_policies where schemaname = 'public' and tablename = 'aceites' and cmd in ('INSERT', 'UPDATE', 'DELETE');
  if v_n = 0 then ok := ok + 1; r := r || ' 17.sem_politica_de_escrita'; else falhas := falhas + 1; r := r || ' 17.FALHA'; end if;
  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
