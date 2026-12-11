-- Teste da 0041 (checklist do contrato e histórico de lembretes). Rodar em transação desfeita.
-- Usa o contrato fictício da org [HML] (dono, gestor e corretor de teste). Nada fica gravado.
do $$
declare
  v_dono uuid := '6968e4e1-c8a8-42fd-9dcc-dad05617a9a0';
  v_gestor uuid := '4154a52e-891d-4d2b-8fab-7fec3c5caa92';
  v_corretor uuid := '438524e1-9959-40cc-8918-99cae3cc910f';
  v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  v_ct uuid := '04381676-3022-46cd-aa2c-75dec460acb2';
  v_parc uuid := '37040cdf-d3c1-4f57-bf73-c7a428ad9470';
  v_n int; r text := ''; ok int := 0; falhas int := 0;
begin
  -- dono (corretor do contrato)
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.contrato_checklist (contrato_id, fase, item) values (v_ct, 'entrada', 'entrega_chaves');
  select count(*) into v_n from public.contrato_checklist where contrato_id = v_ct and feito_por = v_dono;
  if v_n = 1 then ok := ok + 1; r := r || ' 1.dono_marca'; else falhas := falhas + 1; r := r || ' 1.FALHA'; end if;
  begin insert into public.contrato_checklist (contrato_id, fase, item, feito_por) values (v_ct, 'entrada', 'garantia_entregue', v_gestor);
    falhas := falhas + 1; r := r || ' 2.FALHA';
  exception when others then ok := ok + 1; r := r || ' 2.autor_nao_forja'; end;
  begin insert into public.contrato_checklist (contrato_id, fase, item) values (v_ct, 'entrada', 'Item Livre!');
    falhas := falhas + 1; r := r || ' 3.FALHA';
  exception when check_violation then ok := ok + 1; r := r || ' 3.item_so_chave'; end;
  insert into public.cobranca_lembretes (parcela_id) values (v_parc);
  ok := ok + 1; r := r || ' 4.dono_registra_lembrete';
  begin delete from public.cobranca_lembretes where parcela_id = v_parc; falhas := falhas + 1; r := r || ' 5.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 5.lembrete_nao_apaga'; end;
  begin insert into public.cobranca_lembretes (parcela_id, enviado_por) values (v_parc, v_gestor); falhas := falhas + 1; r := r || ' 6.FALHA';
  exception when others then ok := ok + 1; r := r || ' 6.lembrete_nao_forja'; end;
  execute 'reset role';

  -- gestor: lê, não marca nem desmarca
  perform set_config('request.jwt.claims', json_build_object('sub', v_gestor, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.contrato_checklist where contrato_id = v_ct;
  if v_n = 1 then ok := ok + 1; r := r || ' 7.gestor_le'; else falhas := falhas + 1; r := r || ' 7.FALHA_' || v_n; end if;
  begin insert into public.contrato_checklist (contrato_id, fase, item) values (v_ct, 'entrada', 'seguro_incendio');
    falhas := falhas + 1; r := r || ' 8.FALHA';
  exception when others then ok := ok + 1; r := r || ' 8.gestor_nao_marca'; end;
  delete from public.contrato_checklist where contrato_id = v_ct; get diagnostics v_n = row_count;
  if v_n = 0 then ok := ok + 1; r := r || ' 9.gestor_nao_desmarca'; else falhas := falhas + 1; r := r || ' 9.FALHA'; end if;
  select count(*) into v_n from public.cobranca_lembretes where parcela_id = v_parc;
  if v_n = 1 then ok := ok + 1; r := r || ' 10.gestor_le_lembrete'; else falhas := falhas + 1; r := r || ' 10.FALHA_' || v_n; end if;
  execute 'reset role';

  -- corretor da equipe que não é dono do contrato: não vê
  perform set_config('request.jwt.claims', json_build_object('sub', v_corretor, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.contrato_checklist where contrato_id = v_ct;
  if v_n = 0 then ok := ok + 1; r := r || ' 11.corretor_alheio_nao_le'; else falhas := falhas + 1; r := r || ' 11.FALHA'; end if;
  begin insert into public.contrato_checklist (contrato_id, fase, item) values (v_ct, 'entrada', 'seguro_incendio');
    falhas := falhas + 1; r := r || ' 12.FALHA';
  exception when others then ok := ok + 1; r := r || ' 12.corretor_alheio_nao_marca'; end;
  select count(*) into v_n from public.cobranca_lembretes where parcela_id = v_parc;
  if v_n = 0 then ok := ok + 1; r := r || ' 13.corretor_alheio_nao_le_lembrete'; else falhas := falhas + 1; r := r || ' 13.FALHA'; end if;
  execute 'reset role';

  -- outra imobiliária
  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.contrato_checklist where contrato_id = v_ct;
  if v_n = 0 then ok := ok + 1; r := r || ' 14.fora_nao_le'; else falhas := falhas + 1; r := r || ' 14.FALHA'; end if;
  begin insert into public.cobranca_lembretes (parcela_id) values (v_parc); falhas := falhas + 1; r := r || ' 15.FALHA';
  exception when others then ok := ok + 1; r := r || ' 15.fora_nao_registra'; end;
  execute 'reset role';

  -- anon
  execute 'set local role anon';
  begin perform 1 from public.contrato_checklist limit 1; falhas := falhas + 1; r := r || ' 16.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 16.anon_sem_acesso'; end;
  execute 'reset role';

  -- dono desmarca
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.contrato_checklist where contrato_id = v_ct and item = 'entrega_chaves'; get diagnostics v_n = row_count;
  if v_n = 1 then ok := ok + 1; r := r || ' 17.dono_desmarca'; else falhas := falhas + 1; r := r || ' 17.FALHA'; end if;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=% |%', ok, falhas, r;
end $$;
