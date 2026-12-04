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
                           'convites', 'documentos', 'aceites', 'regras_comissao', 'comissoes', 'comissoes_partes'];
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

  raise exception 'RESULTADO%', saida;
end $$;
