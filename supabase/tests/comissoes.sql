-- Teste da 0028 (comissoes). Rodar em transacao desfeita: termina com raise exception 'RESULTADO ...'.
-- Usa a parceria real c6258001 (CORRETOR TESTE proponente x Sidinei receptor; o imovel
-- e do Sidinei, 550 mil, honorarios 6%) e negociacoes criadas aqui. Nada fica gravado.
do $$
declare
  v_sid uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';   -- dono da org 03b89985
  v_par uuid := 'ffefbdd8-f104-4158-9a8c-0a3f97377c7f';   -- CORRETOR TESTE, dono da org 30a5785f
  v_joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';  -- dono da org c1014f11 (sozinho)
  v_cor uuid := '12483931-319a-4ae4-b643-1f71208bf8f8';   -- Ana, entra como corretora na org do Sidinei
  v_org_sid uuid := '03b89985-96e0-46e0-90e3-69a579213043';
  v_org_par uuid := '30a5785f-c056-4050-a292-f2dcb4c98526';
  v_parc uuid := 'c6258001-ce34-462d-8de2-81df49ad44f2';
  v_neg_sid uuid := 'ee5662d6-7c8e-4369-904a-e934b37f3cf2';
  v_imovel uuid := '4e5554c9-995b-4eee-a46e-6b919770ff55';
  v_neg uuid; v_neg2 uuid; v_c uuid; v_n int; v_num numeric; v_txt text; r text := ''; ok int := 0; falhas int := 0;
begin
  -- 1. Autonomo (Joao, sem regra = Corretor 100%), proposta aceita de 400 mil, sem percentual -> pendencia
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_joao, 'Proposta', 'Teste comissao') returning id into v_neg;
  -- imovel do Joao (6% no anuncio): zerado aqui so para testar a pendencia de percentual
  update public.imoveis set percentual_comissao = null where id = '9342d38f-ce2d-4e24-9444-a000bd6fc8bb';
  insert into public.propostas (org_id, corretor_id, negociacao_id, imovel_id, autor, valor)
  values ('c1014f11-2513-487e-99e3-42810137a6cd', v_joao, v_neg, '9342d38f-ce2d-4e24-9444-a000bd6fc8bb', 'cliente', 400000);
  update public.propostas set status = 'aceita' where negociacao_id = v_neg;
  perform public.comissao_gerar(v_neg);
  select id, pendencia into v_c, v_txt from public.comissoes where chave_negocio = v_neg;
  if v_txt = 'percentual' then ok := ok + 1; r := r || ' 1.sem_percentual_pendente'; else falhas := falhas + 1; r := r || ' 1.FALHA_' || coalesce(v_txt, 'null'); end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_informar(v_c, null, null, 5);
  select valor_lado into v_num from public.comissoes where id = v_c;
  select count(*) into v_n from public.comissoes_partes where comissao_id = v_c and papel = 'vendedor' and percentual = 100 and valor = 20000;
  if v_num = 20000 and v_n = 1 then ok := ok + 1; r := r || ' 2.autonomo_100'; else falhas := falhas + 1; r := r || ' 2.FALHA_' || coalesce(v_num::text, 'null'); end if;
  begin perform public.comissao_gerar(v_neg); falhas := falhas + 1; r := r || ' 3.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 3.usuario_nao_gera'; end;
  begin insert into public.comissoes (org_id, chave_negocio, regra) values ('c1014f11-2513-487e-99e3-42810137a6cd', gen_random_uuid(), '{}');
    falhas := falhas + 1; r := r || ' 4.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 4.usuario_nao_grava'; end;
  execute 'reset role';

  -- 5. Imobiliaria 50/50: Sidinei (dono) escolhe o modelo; Ana fecha um negocio sem valor
  update public.membros set status = 'suspenso' where usuario_id = v_cor and status = 'ativo';
  insert into public.membros (org_id, usuario_id, papel, status) values (v_org_sid, v_cor, 'corretor', 'ativo');
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_definir_regra('corretor_50');
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_cor, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.comissao_definir_regra('corretor_100'); falhas := falhas + 1; r := r || ' 5.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 5.so_dono_define_regra'; end;
  execute 'reset role';
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_cor, 'Proposta', 'Teste comissao 2') returning id into v_neg2;
  perform public.comissao_gerar(v_neg2);
  select id, pendencia into v_c, v_txt from public.comissoes where chave_negocio = v_neg2;
  if v_txt = 'valor' then ok := ok + 1; r := r || ' 6.sem_valor_pendente'; else falhas := falhas + 1; r := r || ' 6.FALHA'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cor, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_informar(v_c, 'manual', 300000, 6);
  select count(*) into v_n from public.comissoes_partes where comissao_id = v_c
    and ((papel = 'vendedor' and corretor_id = v_cor and valor = 9000) or (papel = 'imobiliaria' and corretor_id is null and valor = 9000));
  if v_n = 2 then ok := ok + 1; r := r || ' 7.imobiliaria_50_50'; else falhas := falhas + 1; r := r || ' 7.FALHA_' || v_n; end if;
  begin perform public.comissao_conferir(v_c); falhas := falhas + 1; r := r || ' 8.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 8.corretor_nao_confere'; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_conferir(v_c);
  perform public.comissao_marcar_paga(v_c);
  select status into v_txt from public.comissoes where id = v_c;
  if v_txt = 'paga' then ok := ok + 1; r := r || ' 9.dono_confere_e_paga'; else falhas := falhas + 1; r := r || ' 9.FALHA'; end if;
  begin perform public.comissao_informar(v_c, 'manual', 1, null); falhas := falhas + 1; r := r || ' 10.FALHA';
  exception when others then ok := ok + 1; r := r || ' 10.paga_nao_muda'; end;
  execute 'reset role';
  select count(*) into v_n from public.eventos_outbox where tipo = 'comissao.conferida' and agregado_id = v_c;
  if v_n = 1 then ok := ok + 1; r := r || ' 11.evento_conferida'; else falhas := falhas + 1; r := r || ' 11.FALHA'; end if;

  -- 12. Parceria 60/40 com regras diferentes: proponente "captador/vendedor", receptor "50/50"
  update public.parcerias set comissao_split = '60/40' where id = v_parc;
  perform set_config('request.jwt.claims', json_build_object('sub', v_par, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_definir_regra('captador_vendedor');
  execute 'reset role';
  perform set_config('request.jwt.claims', '', true);
  v_n := public.comissao_gerar(v_neg_sid);
  if v_n = 2 then ok := ok + 1; r := r || ' 12.dois_lados'; else falhas := falhas + 1; r := r || ' 12.FALHA_' || v_n; end if;
  v_n := public.comissao_gerar(v_neg_sid);
  if v_n = 0 then ok := ok + 1; r := r || ' 13.idempotente'; else falhas := falhas + 1; r := r || ' 13.FALHA'; end if;

  -- Sem proposta nem contrato: o receptor informa "valor do anuncio" (550 mil, 6% = 33.000)
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select id into v_c from public.comissoes where chave_negocio = v_parc;  -- so ve o proprio lado
  get diagnostics v_n = row_count;
  select count(*) into v_n from public.comissoes where chave_negocio = v_parc;
  if v_n = 1 then ok := ok + 1; r := r || ' 14.so_ve_o_proprio_lado'; else falhas := falhas + 1; r := r || ' 14.FALHA_' || v_n; end if;
  perform public.comissao_informar(v_c, 'anuncio', null, null);
  select valor_lado::text || '/' || valor_outro_lado::text into v_txt from public.comissoes where id = v_c;
  if v_txt = '13200.00/19800.00' then ok := ok + 1; r := r || ' 15.receptor_40pct'; else falhas := falhas + 1; r := r || ' 15.FALHA_' || coalesce(v_txt, 'null'); end if;
  select count(*) into v_n from public.comissoes_partes where comissao_id = v_c and valor = 6600;
  if v_n = 2 then ok := ok + 1; r := r || ' 16.receptor_regra_50_50'; else falhas := falhas + 1; r := r || ' 16.FALHA_' || v_n; end if;
  select count(*) into v_n from public.comissoes_partes p join public.comissoes c on c.id = p.comissao_id where c.org_id = v_org_par;
  if v_n = 0 then ok := ok + 1; r := r || ' 17.nao_ve_rateio_do_outro'; else falhas := falhas + 1; r := r || ' 17.FALHA'; end if;
  execute 'reset role';

  -- Lado do proponente: 60% de 33.000 = 19.800; ele nao e captador (imovel e do Sidinei): 70% vendedor, 30% imobiliaria
  perform set_config('request.jwt.claims', json_build_object('sub', v_par, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select string_agg(papel || '=' || valor::text, ',' order by papel) into v_txt
  from public.comissoes_partes p join public.comissoes c on c.id = p.comissao_id where c.chave_negocio = v_parc;
  if v_txt = 'imobiliaria=5940.00,vendedor=13860.00' then ok := ok + 1; r := r || ' 18.proponente_captador_vendedor'; else falhas := falhas + 1; r := r || ' 18.FALHA_' || coalesce(v_txt, 'null'); end if;
  execute 'reset role';

  perform set_config('request.jwt.claims', json_build_object('sub', v_joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into v_n from public.comissoes where chave_negocio in (v_parc, v_neg2);
  if v_n = 0 then ok := ok + 1; r := r || ' 19.outra_org_nao_ve'; else falhas := falhas + 1; r := r || ' 19.FALHA'; end if;
  begin perform public.comissao_conferir(v_c); falhas := falhas + 1; r := r || ' 20.FALHA';
  exception when others then ok := ok + 1; r := r || ' 20.outra_org_nao_confere'; end;
  execute 'reset role';

  select count(*) into v_n from public.comissoes c
  where c.valor_lado is not null and c.valor_lado <> (select sum(valor) from public.comissoes_partes p where p.comissao_id = c.id);
  if v_n = 0 then ok := ok + 1; r := r || ' 21.soma_das_partes'; else falhas := falhas + 1; r := r || ' 21.FALHA'; end if;
  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;

-- Teste da 0028b (reabrir). Rodar separado, tambem em transacao desfeita.
do $$
declare
  v_sid uuid := '84f7f468-f3d7-49a8-bc15-4404144627d6';
  v_cor uuid := '12483931-319a-4ae4-b643-1f71208bf8f8';
  v_org_sid uuid := '03b89985-96e0-46e0-90e3-69a579213043';
  v_neg uuid; v_c uuid; v_txt text; r text := ''; ok int := 0; falhas int := 0;
begin
  update public.membros set status = 'suspenso' where usuario_id = v_cor and status = 'ativo';
  insert into public.membros (org_id, usuario_id, papel, status) values (v_org_sid, v_cor, 'corretor', 'ativo');
  insert into public.negociacoes (corretor_id, coluna, titulo) values (v_cor, 'Proposta', 'T') returning id into v_neg;
  perform public.comissao_gerar(v_neg);
  select id into v_c from public.comissoes where chave_negocio = v_neg;
  perform set_config('request.jwt.claims', json_build_object('sub', v_cor, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.comissao_informar(v_c, 'manual', 100000, 6);
  begin perform public.comissao_reabrir(v_c); falhas := falhas + 1; r := r || ' 1.FALHA';
  exception when insufficient_privilege then ok := ok + 1; r := r || ' 1.corretor_nao_reabre'; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', v_sid, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.comissao_reabrir(v_c); falhas := falhas + 1; r := r || ' 2.FALHA';
  exception when others then ok := ok + 1; r := r || ' 2.prevista_nao_reabre'; end;
  perform public.comissao_conferir(v_c);
  perform public.comissao_reabrir(v_c);
  perform public.comissao_informar(v_c, 'manual', 200000, null);
  select status || '/' || valor_lado::text into v_txt from public.comissoes where id = v_c;
  if v_txt = 'prevista/12000.00' then ok := ok + 1; r := r || ' 3.reabre_e_corrige'; else falhas := falhas + 1; r := r || ' 3.FALHA_' || coalesce(v_txt,'null'); end if;
  perform public.comissao_conferir(v_c);
  perform public.comissao_marcar_paga(v_c);
  begin perform public.comissao_reabrir(v_c); falhas := falhas + 1; r := r || ' 4.FALHA';
  exception when others then ok := ok + 1; r := r || ' 4.paga_nao_reabre'; end;
  execute 'reset role';
  raise exception 'RESULTADO ok=% falhas=% :%', ok, falhas, r;
end $$;
