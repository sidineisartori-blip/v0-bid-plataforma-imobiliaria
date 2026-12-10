-- Teste de isolamento entre organizacoes (Fase 1). Seguro em qualquer ambiente:
-- so le, e termina SEMPRE com erro proposital "RESULTADO ...", o que desfaz tudo.
-- Como rodar: colar inteiro no SQL Editor do Supabase (ou execute_sql do MCP).
-- Esperado: todas as contagens "vazou" = 0, "proprio" > 0 onde houver dados,
-- anon = 0 e restritas = "bloqueado" (sem permissao) ou "LEU 0" (RLS sem politica).
-- Resultado em 2026-12-02 (apos 0009): 0 vazamentos nas 10 tabelas; restritas ok.
-- Fase 3 (2026-12-04, apos 0029): + convites, documentos, aceites, regras_comissao,
-- comissoes e comissoes_partes (19 tabelas). Documentos, aceites do termo, visitas e
-- propostas sao compartilhados de proposito com o parceiro da parceria: se A e B forem
-- parceiros, "vazou" nessas tabelas pode ser a parceria; conferir antes de concluir.
-- Resultado em 2026-12-04 (apos 0029): 0 vazamentos nas 19 tabelas; restritas ok; cenario (5)
-- todos os donos x outras orgs: 0 de 8 linhas nas tabelas novas.
-- Fase 4 (2026-12-05, apos 0035): + contas_financeiras, despesas_proprietario, fechamentos e
-- conciliacoes (23 tabelas); cenario (6) financeiro de todos os donos x outras orgs sem excecao
-- de parceria; cenario (7) corretor e assistente da propria org nao leem razao, contas,
-- fechamento nem extrato do banco. Resultado: ver docs/FASE-4-RELATORIO.md.
-- Fase 5 (2026-12-10, apos 0037): + ia_uso (24 tabelas); cenario (8) uso de IA, previsao de caixa
-- e funcoes de mercado (so agregados). Resultado: ver docs/FASE-5-RELATORIO.md.
--
-- Cenarios: (1) dono de A nao ve dados privados de B; (2) dono de B nao ve de A;
-- (3) visitante sem login nao ve dados privados; (4) usuario logado nao le
-- tabelas so da plataforma (identidades, eventos).

do $$
declare
  a uuid; org_a uuid; b uuid; org_b uuid;
  t text; vazou_ab int; vazou_ba int; proprio int; anon int;
  saida text := '';
  privadas text[] := array['solicitacoes', 'contratos', 'contrato_parcelas', 'fichas_cadastrais',
                           'vistorias', 'chamados', 'pessoas', 'pessoas_revisao', 'repasses', 'lancamentos', 'interacoes', 'visitas', 'propostas',
                           -- Fase 3 (0025-0028)
                           'convites', 'documentos', 'aceites', 'regras_comissao', 'comissoes', 'comissoes_partes',
                           -- Fase 4 (0030-0035)
                           'contas_financeiras', 'despesas_proprietario', 'fechamentos', 'conciliacoes',
                           -- Fase 5 (0036)
                           'ia_uso'];
  restritas text[] := array['identidades', 'pessoas_identidades', 'eventos_outbox', 'eventos_entregas', 'eventos_erros_publicacao'];
  res text;
begin
  -- A = dono da organizacao com mais pessoas; B = dono de outra organizacao
  select m.usuario_id, m.org_id into a, org_a from public.membros m
   where m.papel = 'dono' and m.status = 'ativo'
   order by (select count(*) from public.pessoas p where p.org_id = m.org_id) desc limit 1;
  select m.usuario_id, m.org_id into b, org_b from public.membros m
   where m.papel = 'dono' and m.status = 'ativo' and m.org_id <> org_a limit 1;
  if a is null or b is null then raise exception 'RESULTADO precisa de 2 organizacoes com dono'; end if;

  foreach t in array privadas loop
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    execute format('select count(*) from public.%I where org_id = $1', t) into vazou_ab using org_b;
    execute format('select count(*) from public.%I where org_id = $1', t) into proprio using org_a;
    execute 'reset role';

    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    execute format('select count(*) from public.%I where org_id = $1', t) into vazou_ba using org_a;
    execute 'reset role';

    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    execute 'set local role anon';
    begin
      execute format('select count(*) from public.%I', t) into anon;
    exception when insufficient_privilege then anon := 0;
    end;
    execute 'reset role';

    saida := saida || format(E'\n%s: vazou A->B=%s B->A=%s proprio(A)=%s anon=%s', t, vazou_ab, vazou_ba, proprio, anon);
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  foreach t in array restritas loop
    begin
      execute format('select count(*) from public.%I', t) into vazou_ab;
      res := 'LEU ' || vazou_ab;
    exception when insufficient_privilege then res := 'bloqueado';
    end;
    saida := saida || format(E'\n%s (logado): %s', t, res);
  end loop;
  execute 'reset role';

  -- (5) Fase 3: cada dono contra os dados das OUTRAS organizacoes nas tabelas novas.
  -- Parceiros de parceria ficam de fora (documentos e aceites do termo sao compartilhados).
  declare
    d record; total int; vistos int; novas text[] := array['convites', 'documentos', 'aceites', 'regras_comissao', 'comissoes', 'comissoes_partes'];
  begin
    foreach t in array novas loop
      execute format('select count(*) from public.%I where org_id is not null', t) into total;
      vistos := 0;
      for d in select m.usuario_id, m.org_id from public.membros m where m.papel = 'dono' and m.status = 'ativo' loop
        perform set_config('request.jwt.claims', json_build_object('sub', d.usuario_id, 'role', 'authenticated')::text, true);
        execute 'set local role authenticated';
        execute format('select count(*) from public.%I x where x.org_id is not null and x.org_id <> $1
                          and x.org_id not in (select case when p.org_proponente_id = $1 then p.org_receptor_id else p.org_proponente_id end
                                               from public.parcerias p where $1 in (p.org_proponente_id, p.org_receptor_id))', t)
          into proprio using d.org_id;
        execute 'reset role';
        vistos := vistos + proprio;
      end loop;
      saida := saida || format(E'\n%s (todos os donos x outras orgs): vazou=%s de %s linhas', t, vistos, total);
    end loop;
  end;

  -- (6) Fase 4: cada dono contra o financeiro das OUTRAS organizacoes, sem excecao de parceria
  -- (parceiro nao ve razao, cobranca, repasse, fechamento nem extrato do banco do outro).
  declare
    d record; total int; vistos int;
    fin text[] := array['lancamentos', 'contas_financeiras', 'contrato_parcelas', 'repasses', 'despesas_proprietario', 'fechamentos', 'conciliacoes'];
  begin
    foreach t in array fin loop
      execute format('select count(*) from public.%I where org_id is not null', t) into total;
      vistos := 0;
      for d in select m.usuario_id, m.org_id from public.membros m where m.papel = 'dono' and m.status = 'ativo' loop
        perform set_config('request.jwt.claims', json_build_object('sub', d.usuario_id, 'role', 'authenticated')::text, true);
        execute 'set local role authenticated';
        execute format('select count(*) from public.%I x where x.org_id is not null and x.org_id <> $1', t) into proprio using d.org_id;
        execute 'reset role';
        vistos := vistos + proprio;
      end loop;
      saida := saida || format(E'\n%s (financeiro, todos os donos x outras orgs): vazou=%s de %s linhas', t, vistos, total);
    end loop;
  end;

  -- (8) Fase 5 (roda antes do (7), que rebaixa um dono): uso de IA e funcoes de mercado/previsao.
  --   ia_uso de todos os donos x outras orgs; ia_uso_mes conta so a propria org;
  --   financeiro_previsao de cada dono = previstos so da propria org;
  --   mercado_* devolvem 1 linha so de agregados (nenhuma coluna uuid, nenhum id de imovel/pedido).
  declare
    d record; total int; vistos int := 0; uso_errado int := 0; prev_errado int := 0; r record; v numeric; n int;
    hoje date := privado.hoje_sp();
  begin
    select count(*) into total from public.ia_uso;
    for d in select m.usuario_id, m.org_id from public.membros m where m.papel = 'dono' and m.status = 'ativo' loop
      perform set_config('request.jwt.claims', json_build_object('sub', d.usuario_id, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
      select count(*) into n from public.ia_uso x where x.org_id <> d.org_id;
      vistos := vistos + n;
      select * into r from public.ia_uso_mes();
      select coalesce(sum(saidas + entradas), 0) into v from public.financeiro_previsao(90);
      execute 'reset role';
      if r.usados <> (select count(*) from public.ia_uso u where u.org_id = d.org_id and u.situacao in ('ok', 'recusado')
                        and u.created_at >= date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
        then uso_errado := uso_errado + 1; end if;
      if v <> (select coalesce(sum(l.valor), 0) from public.lancamentos l where l.org_id = d.org_id and l.status = 'previsto'
                 and l.estorno_de is null and l.vencimento <= hoje + 89)
        then prev_errado := prev_errado + 1; end if;
    end loop;
    saida := saida || format(E'\nia_uso (todos os donos x outras orgs): vazou=%s de %s linhas', vistos, total);
    saida := saida || format(E'\nia_uso_mes (todos os donos): contagem diferente da propria org em %s', uso_errado);
    saida := saida || format(E'\nfinanceiro_previsao (todos os donos): soma diferente dos previstos da propria org em %s', prev_errado);

    select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
     where s.nspname = 'public' and p.proname in ('mercado_comparaveis', 'mercado_demanda')
       and exists (select 1 from unnest(p.proallargtypes, p.proargmodes) as x(tipo, modo)
                   where x.modo = 't' and x.tipo = 'uuid'::regtype);
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    select count(*) into total from public.mercado_comparaveis('Jacarezinho', 'Casa', 'Venda');
    select count(*) into vistos from public.mercado_demanda('Jacarezinho', 'Casa', 'Venda');
    execute 'reset role';
    saida := saida || format(E'\nmercado_* : colunas uuid na saida=%s; linhas comparaveis=%s demanda=%s (esperado 0, 1, 1)', n, total, vistos);
  end;

  -- (7) Fase 4: dentro da MESMA organizacao, corretor e assistente nao leem o razao, as contas,
  -- o fechamento nem o extrato do banco (so dono/gestor/financeiro). O papel do dono da org com
  -- mais lancamentos e trocado so dentro desta transacao (desfeita no fim).
  declare
    u uuid; o uuid; p text; n int; total_org int;
    so_fin text[] := array['lancamentos', 'contas_financeiras', 'fechamentos', 'conciliacoes'];
  begin
    select m.usuario_id, m.org_id into u, o from public.membros m
     where m.papel = 'dono' and m.status = 'ativo'
     order by (select count(*) from public.lancamentos l where l.org_id = m.org_id) desc limit 1;
    foreach p in array array['corretor', 'assistente'] loop
      update public.membros set papel = p where usuario_id = u and org_id = o and status = 'ativo';
      foreach t in array so_fin loop
        perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
        execute 'set local role authenticated';
        begin
          execute format('select count(*) from public.%I where org_id = $1', t) into n using o;
        exception when insufficient_privilege then n := 0;
        end;
        execute 'reset role';
        execute format('select count(*) from public.%I where org_id = $1', t) into total_org using o;
        saida := saida || format(E'\n%s (%s da propria org): leu=%s de %s', t, p, n, total_org);
      end loop;
    end loop;
  end;

  raise exception 'RESULTADO%', saida;
end $$;
