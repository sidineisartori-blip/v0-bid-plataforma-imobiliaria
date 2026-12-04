-- Teste da 0026 (documentos, checklist, buckets privados). Rodar em transacao desfeita.
-- Usa a parceria real c6258001 (CORRETOR TESTE x Sidinei, dados liberados; conta do
-- Sidinei autorizada para testes). Nada fica gravado.
do $$
declare
  v_sid uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';
  v_par uuid := 'ffefbdd8-f104-4158-9a8c-0a3f97377c7f';   -- parceiro (CORRETOR TESTE)
  v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';  -- de fora
  v_neg uuid := 'ee5662d6-7c8e-4369-904a-e934b37f3cf2';   -- negociacao do Sidinei na parceria
  v_org_sid uuid := '03b89985-96e0-46e0-90e3-69a579213043';
  v_doc uuid; v_n int; v_txt text; r text := ''; ok int := 0; falhas int := 0;
  h text := repeat('ab', 32);
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256, negociacao_id)
  values ('30a5785f-c056-4050-a292-f2dcb4c98526', 'matricula_atualizada', 'teste/0026/matricula.pdf', 'matricula.pdf', 1000, 'application/pdf', h, v_neg)
  returning id into v_doc;
  select org_id::text || '/' || coalesce(parceria_id::text, '-') into v_txt from public.documentos where id = v_doc;
  if v_txt = v_org_sid::text || '/c6258001-ce34-462d-8de2-81df49ad44f2' then ok := ok + 1; r := r || ' 1.org_e_parceria_do_registro';
  else falhas := falhas + 1; r := r || ' 1.FALHA_' || v_txt; end if;
  begin update public.documentos set tipo = 'outro' where id = v_doc; falhas := falhas + 1; r := r || ' 2.FALHA';
  exception when others then ok := ok + 1; r := r || ' 2.nao_muda_tipo'; end;
  begin insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256)
    values (v_org_sid, 'outro', 'teste/0026/solto.pdf', 'solto.pdf', 10, 'application/pdf', h);
    falhas := falhas + 1; r := r || ' 3.FALHA';
  exception when others then ok := ok + 1; r := r || ' 3.exige_vinculo'; end;
  update public.negociacoes set checklist = checklist || '{"matricula_atualizada": true}'::jsonb where id = v_neg;
  get diagnostics v_n = row_count;
  if v_n = 1 then ok := ok + 1; r := r || ' 4.checklist_salvo'; else falhas := falhas + 1; r := r || ' 4.FALHA'; end if;
  begin update public.negociacoes set checklist = '[]'::jsonb where id = v_neg; falhas := falhas + 1; r := r || ' 5.FALHA';
  exception when check_violation then ok := ok + 1; r := r || ' 5.checklist_objeto'; end;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_par, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.documentos where id = v_doc;
  if v_n = 1 then ok := ok + 1; r := r || ' 6.parceiro_le'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;
  update public.documentos set removido_em = now() where id = v_doc; get diagnostics v_n = row_count;
  if v_n = 0 then ok := ok + 1; r := r || ' 7.parceiro_nao_remove'; else falhas := falhas + 1; r := r || ' 7.FALHA'; end if;
  begin insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256, negociacao_id)
    values (v_org_sid, 'outro', 'teste/0026/intruso.pdf', 'x.pdf', 10, 'application/pdf', h, v_neg);
    falhas := falhas + 1; r := r || ' 8.FALHA';
  exception when others then ok := ok + 1; r := r || ' 8.parceiro_nao_envia_no_card_alheio'; end;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.documentos where id = v_doc;
  if v_n = 0 then ok := ok + 1; r := r || ' 9.terceiro_nao_le'; else falhas := falhas + 1; r := r || ' 9.FALHA'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.documentos set removido_em = now() where id = v_doc; get diagnostics v_n = row_count;
  select removido_por::text into v_txt from public.documentos where id = v_doc;
  if v_n = 1 and v_txt = v_sid::text then ok := ok + 1; r := r || ' 10.autor_remove'; else falhas := falhas + 1; r := r || ' 10.FALHA'; end if;
  begin update public.documentos set removido_em = null where id = v_doc;
    get diagnostics v_n = row_count;
    if v_n = 0 then ok := ok + 1; r := r || ' 11.nao_desremove'; else falhas := falhas + 1; r := r || ' 11.FALHA'; end if;
  exception when others then ok := ok + 1; r := r || ' 11.nao_desremove'; end;
  execute 'reset role';

  -- Storage: arquivo de chamado so o autor le direto; ninguem envia direto para documentos
  insert into storage.objects (bucket_id, name, owner) values ('chamados', 'teste-0026/foto.jpg', v_sid);
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from storage.objects where bucket_id = 'chamados' and name = 'teste-0026/foto.jpg';
  if v_n = 0 then ok := ok + 1; r := r || ' 12.outro_nao_le_chamado'; else falhas := falhas + 1; r := r || ' 12.FALHA'; end if;
  begin insert into storage.objects (bucket_id, name, owner) values ('documentos', 'teste-0026/x.pdf', v_joao);
    falhas := falhas + 1; r := r || ' 13.FALHA';
  exception when others then ok := ok + 1; r := r || ' 13.upload_direto_bloqueado'; end;
  select count(*) into v_n from storage.objects where bucket_id = 'imoveis';
  if v_n > 0 then ok := ok + 1; r := r || ' 14.fotos_de_imoveis_seguem_publicas'; else falhas := falhas + 1; r := r || ' 14.FALHA'; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from storage.objects where bucket_id = 'chamados' and name = 'teste-0026/foto.jpg';
  if v_n = 1 then ok := ok + 1; r := r || ' 15.autor_le'; else falhas := falhas + 1; r := r || ' 15.FALHA'; end if;
  execute 'reset role';

  select count(*) into v_n from storage.buckets where id in ('chamados', 'vistorias', 'documentos') and not public;
  if v_n = 3 then ok := ok + 1; r := r || ' 16.buckets_privados'; else falhas := falhas + 1; r := r || ' 16.FALHA'; end if;
  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
