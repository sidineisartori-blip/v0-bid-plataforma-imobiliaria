-- Teste da 0036 (uso de IA). Seguro em qualquer ambiente: termina SEMPRE com erro proposital
-- "RESULTADO ...", o que desfaz tudo. Usa a dona da org de teste 08bcd497 (nova) e o Joao (org c1014f11).
-- Resultado em 2026-12-05: ver docs/FINAL-RELEASE-READINESS.md (0036).
do $$
declare
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  outro uuid := gen_random_uuid();
  ok int := 0; falhas text := ''; r record; n int; v_id uuid; e text;
  -- H8 (N-12): a org de teste ja tem uso real; os numeros abaixo somam a esta base
  b_usados int; b_meus int; b_total int; b_nova int;
begin
  select count(*) filter (where situacao in ('ok','recusado') and created_at >= date_trunc('month', now())),
         count(*) filter (where situacao in ('ok','recusado') and created_at >= date_trunc('month', now()) and usuario_id = nova),
         count(*), count(*) filter (where usuario_id = nova)
    into b_usados, b_meus, b_total, b_nova from public.ia_uso where org_id = org_n;
  -- 0. todas as orgs nascem com limite 100
  select count(*) into n from public.organizacoes where ia_limite_mes <> 100;
  if n = 0 then ok := ok + 1; else falhas := falhas || ' limite_padrao'; end if;

  -- linhas de fora: outro usuario da org_n (este mes) e uma da nova no mes passado
  insert into public.ia_uso (org_id, usuario_id, caso, modelo, situacao) values (org_n, outro, 'anuncio', 'claude-opus-5-5', 'ok');
  insert into public.ia_uso (org_id, usuario_id, caso, modelo, situacao, created_at)
    values (org_n, nova, 'anuncio', 'claude-opus-5-5', 'ok', now() - interval '40 days');

  -- 1. dona: uso do mes = 1 (o do outro), meus 0, limite 100
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select * into r from public.ia_uso_mes();
  if r.usados = b_usados + 1 and r.limite = 100 and r.meus = b_meus then ok := ok + 1; else falhas := falhas || format(' uso_inicial(%s,%s,%s)', r.usados, r.limite, r.meus); end if;

  -- 2. registrar ok, recusado, erro, limite: contam so ok e recusado
  v_id := public.ia_registrar('teste', 'claude-opus-5-5', 1500, 2500, 0.056, 'ok');
  perform public.ia_registrar('teste', 'claude-opus-5-5', 1500, 0, 0.006, 'recusado');
  perform public.ia_registrar('teste', 'claude-opus-5-5', 0, 0, 0, 'erro');
  perform public.ia_registrar('teste', 'claude-opus-5-5', 0, 0, 0, 'limite');
  select * into r from public.ia_uso_mes();
  if r.usados = b_usados + 3 and r.meus = b_meus + 2 then ok := ok + 1; else falhas := falhas || format(' contagem(%s,%s)', r.usados, r.meus); end if;
  select custo_usd::text into e from public.ia_uso where id = v_id;
  if e = '0.05600' then ok := ok + 1; else falhas := falhas || ' custo=' || coalesce(e, 'null'); end if;

  -- 3. valores invalidos recusados
  begin perform public.ia_registrar('outro', 'm', 0, 0, 0, 'ok'); falhas := falhas || ' caso_invalido';
  exception when sqlstate 'P0001' then ok := ok + 1; end;
  begin perform public.ia_registrar('teste', 'm', -1, 0, 0, 'ok'); falhas := falhas || ' tokens_negativos';
  exception when sqlstate 'P0001' then ok := ok + 1; end;
  begin perform public.ia_registrar('teste', 'm', 0, 0, 100, 'ok'); falhas := falhas || ' custo_alto';
  exception when sqlstate 'P0001' then ok := ok + 1; end;
  begin perform public.ia_registrar('teste', 'm', 0, 0, 0, 'feito'); falhas := falhas || ' situacao_invalida';
  exception when sqlstate 'P0001' then ok := ok + 1; end;

  -- 4. gravar direto na tabela: sem permissao
  begin
    insert into public.ia_uso (org_id, usuario_id, caso, modelo, situacao) values (org_n, nova, 'teste', 'x', 'ok');
    falhas := falhas || ' insert_direto';
  exception when insufficient_privilege then ok := ok + 1; end;
  begin
    update public.ia_uso set custo_usd = 0 where id = v_id; get diagnostics n = row_count;
    falhas := falhas || ' update_direto(' || n || ')';
  exception when insufficient_privilege then ok := ok + 1; end;

  -- 5. dona le as 6 linhas da org (inclusive a do outro e a do mes passado)
  select count(*) into n from public.ia_uso where org_id = org_n;
  if n = b_total + 6 then ok := ok + 1; else falhas := falhas || ' dona_le=' || n; end if;
  execute 'reset role';

  -- 6. Joao (outra org) nao ve nada da org_n e o uso dele e 0
  perform set_config('request.jwt.claims', json_build_object('sub', joao, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.ia_uso where org_id = org_n;
  if n = 0 then ok := ok + 1; else falhas := falhas || ' joao_ve=' || n; end if;
  select * into r from public.ia_uso_mes();
  if r.usados = 0 then ok := ok + 1; else falhas := falhas || ' joao_usados=' || r.usados; end if;
  execute 'reset role';

  -- 7. como corretor da propria org: so as proprias linhas (5), nao a do outro
  update public.membros set papel = 'corretor' where usuario_id = nova and org_id = org_n and status = 'ativo';
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.ia_uso where org_id = org_n;
  if n = b_nova + 5 then ok := ok + 1; else falhas := falhas || ' corretor_le=' || n; end if;
  select * into r from public.ia_uso_mes();
  if r.usados = b_usados + 3 then ok := ok + 1; else falhas := falhas || ' corretor_usados=' || r.usados; end if;
  execute 'reset role';
  update public.membros set papel = 'dono' where usuario_id = nova and org_id = org_n and status = 'ativo';

  -- 8. limite baixo: usados >= limite
  update public.organizacoes set ia_limite_mes = 3 where id = org_n;
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select * into r from public.ia_uso_mes();
  if r.usados >= r.limite and r.limite = 3 then ok := ok + 1; else falhas := falhas || format(' limite(%s/%s)', r.usados, r.limite); end if;
  execute 'reset role';

  -- 9. usuario sem imobiliaria e visitante
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.ia_uso_mes(); falhas := falhas || ' sem_org';
  exception when insufficient_privilege then ok := ok + 1; end;
  begin perform public.ia_registrar('teste', 'm', 0, 0, 0, 'ok'); falhas := falhas || ' sem_org_registrar';
  exception when insufficient_privilege then ok := ok + 1; end;
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin perform public.ia_uso_mes(); falhas := falhas || ' anon_uso';
  exception when insufficient_privilege then ok := ok + 1; end;
  begin select count(*) into n from public.ia_uso;
    if n = 0 then ok := ok + 1; else falhas := falhas || ' anon_le=' || n; end if;
  exception when insufficient_privilege then ok := ok + 1; end;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=%:%', ok, case when falhas = '' then 0 else 1 end, falhas;
end $$;
