-- Homologacao H3: as funcoes security definer chamadas por quem nao pode.
-- Seguro em qualquer ambiente: cada chamada roda num subbloco desfeito e o bloco
-- termina SEMPRE com erro proposital "RESULTADO ...".
-- Esperado (11/12/2026): toda escrita = "recusou" para fora/corretor/assistente/gestor.
-- "PASSOU" so em leitura (gestor le relatorios por desenho) e, para quem e de fora,
-- em funcoes que agem na propria imobiliaria dele (mes_fechar, financeiro_*).
-- Org A = 08bcd497 (dona nova). Membro de teste c50741fe (papel trocado aqui). De fora: Joao.

create or replace function pg_temp.chamar(p_sub uuid, p_sql text)
returns text language plpgsql as $f$
declare v text;
begin
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', p_sub, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
    execute p_sql into v;
    raise exception using errcode = 'P0099', message = coalesce(left(v,60),'null');
  exception when sqlstate 'P0099' then return 'PASSOU(' || sqlerrm || ')';
    when others then return 'recusou:' || left(sqlerrm, 50);
  end;
end $f$;

do $$
declare
  org_a uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  memb uuid := 'c50741fe-d3f3-4598-a62c-650eae057007';
  par_alug uuid; par_venda uuid; com uuid; conta uuid; desp uuid; ctr uuid; mem_nova uuid; lanc uuid; rep uuid;
  chamadas text[]; c text; a text; sub uuid; saida text := ''; linha text; papel_orig text;
begin
  select papel into papel_orig from membros where usuario_id=memb and org_id=org_a;
  select id into par_alug from contrato_parcelas where org_id=org_a and tipo='aluguel' limit 1;
  select id into par_venda from contrato_parcelas where org_id=org_a and tipo<>'aluguel' limit 1;
  select id into com from comissoes where org_id=org_a limit 1;
  select id into conta from contas_financeiras where org_id=org_a limit 1;
  select id into desp from despesas_proprietario where org_id=org_a limit 1;
  select id into ctr from contratos where org_id=org_a limit 1;
  select id into mem_nova from membros where org_id=org_a and usuario_id=nova;
  select id into lanc from lancamentos where org_id=org_a and estorno_de is null and status='realizado' limit 1;
  select id into rep from repasses where org_id=org_a limit 1;
  chamadas := array[
    format('select public.cobranca_desfazer(%L)::text', par_alug),
    format('select public.cobranca_isentar(%L,''teste'')::text', par_alug),
    format('select public.cobranca_receber(%L, current_date, ''pix'', null, null)::text', par_alug),
    format('select public.comissao_cancelar(%L)::text', com),
    format('select public.comissao_conferir(%L)::text', com),
    format('select public.comissao_desfazer_pagamento(%L)::text', com),
    format('select public.comissao_informar(%L,''valor'',1000,null)::text', com),
    format('select public.comissao_marcar_paga(%L)::text', com),
    format('select public.comissao_pagar(%L, current_date, null)::text', com),
    format('select public.comissao_reabrir(%L)::text', com),
    'select public.comissao_definir_regra(''autonomo'',0,100,0)::text',
    format('select public.conciliacao_desfazer(%L,''X1'')::text', conta),
    format('select public.conciliacao_resolver(%L,''X1'',current_date,10,''t'',''ignorar'',null,null,null,null)::text', conta),
    format('select count(*)::text from public.conciliacao_sugestoes(%L,''[]''::jsonb)', conta),
    format('select public.conta_salvar(%L,''X'',''banco'',0,current_date,true)::text', conta),
    format('select public.despesa_proprietario_cancelar(%L)::text', desp),
    format('select public.despesa_proprietario_lancar(%L,''iptu'',10,current_date,''t'',null)::text', ctr),
    format('select public.equipe_alterar_membro(%L,''corretor'',null)::text', mem_nova),
    format('select public.equipe_transferir_carteira(%L,%L)::text', nova, memb),
    'select public.equipe_renomear(''X'')::text',
    format('select public.lancamento_cancelar(%L)::text', lanc),
    format('select public.lancamento_estornar(%L,''t'')::text', lanc),
    format('select public.lancamento_realizar(%L,current_date,null,null)::text', lanc),
    format('select public.lancamento_criar(''saida'',''outros'',''t'',10,current_date,true,%L,null,null,null)::text', conta),
    format('select public.parcela_venda_receber(%L,current_date,''pix'',null)::text', par_venda),
    format('select public.parcela_venda_desfazer(%L)::text', par_venda),
    format('select public.repasse_desfazer(%L)::text', rep),
    format('select public.repasse_realizar(%L,current_date,null)::text', rep),
    'select public.mes_fechar(date ''2026-10-01'')::text',
    'select public.mes_reabrir(date ''2026-11-01'',''outro'')::text',
    'select count(*)::text from public.financeiro_contas(current_date)',
    'select count(*)::text from public.financeiro_inadimplencia()',
    'select count(*)::text from public.financeiro_previsao(30)'
  ];
  foreach c in array chamadas loop
    linha := substring(c from 'public\.([a-z_]+)');
    foreach a in array array['fora','corretor','assistente','gestor'] loop
      if a = 'fora' then sub := joao; else sub := memb; update membros set papel=a where usuario_id=memb and org_id=org_a; end if;
      linha := linha || ' | ' || a || '=' || pg_temp.chamar(sub, c);
    end loop;
    saida := saida || E'\n' || linha;
  end loop;
  update membros set papel=papel_orig where usuario_id=memb and org_id=org_a;
  raise exception 'RESULTADO %', saida;
end $$;
