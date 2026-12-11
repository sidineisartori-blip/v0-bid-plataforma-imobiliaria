-- Homologacao H3: visitante em todas as tabelas, quem e de fora nas tabelas sem org_id,
-- troca de dono de registro e promocao indevida. Seguro em qualquer ambiente: cada
-- operacao roda num subbloco desfeito e o bloco termina SEMPRE com "RESULTADO ...".
-- Esperado (11/12/2026): visitante so le bid_opcoes, cities, neighborhoods, planos e o
-- perfil publico de corretores; Joao le so matches/parcerias em que e parte; toda troca
-- de dono e promocao = 0 linhas ou B (bloqueado).

create or replace function pg_temp.tentar(p_sub uuid, p_sql text)
returns text language plpgsql as $f$
declare n int;
begin
  begin
    if p_sub is null then
      perform set_config('request.jwt.claims', json_build_object('role','anon')::text, true); execute 'set local role anon';
    else
      perform set_config('request.jwt.claims', json_build_object('sub', p_sub, 'role', 'authenticated')::text, true); execute 'set local role authenticated';
    end if;
    execute p_sql; get diagnostics n = row_count;
    raise exception using errcode = 'P0099', message = n::text;
  exception when sqlstate 'P0099' then return sqlerrm;
    when insufficient_privilege then return 'B';
    when others then return 'E:' || sqlstate || ':' || left(sqlerrm, 90);
  end;
end $f$;

do $$
declare
  org_a uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566'; org_j uuid := 'c1014f11-2513-487e-99e3-42810137a6cd';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  memb uuid := 'c50741fe-d3f3-4598-a62c-650eae057007';
  t text; total int; saida text := 'ANON (s/u/d; so aparece o que nao for 0/B):'; r text; pk text; papel_orig text;
begin
  select papel into papel_orig from membros where usuario_id=memb and org_id=org_a;
  for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' order by 1 loop
    execute format('select count(*) from public.%I', t) into total;
    select a.attname into pk from pg_attribute a where a.attrelid=('public.'||quote_ident(t))::regclass and a.attnum=1;
    r := pg_temp.tentar(null, format('select 1 from public.%I', t)) || '/' ||
         left(pg_temp.tentar(null, format('update public.%I set %I = %I', t, pk, pk)),1) || '/' ||
         left(pg_temp.tentar(null, format('delete from public.%I', t)),1);
    if r !~ '^(0|B)/(0|B)/(0|B)$' then saida := saida || format(E'\n  %s(%s) %s', t, total, r); end if;
  end loop;

  saida := saida || E'\nFORA (Joao): lidas / total / em que ele e parte';
  saida := saida || format(E'\n  matches %s / %s / %s', pg_temp.tentar(joao,'select 1 from public.matches'), (select count(*) from matches),
     (select count(*) from matches where joao in (request_corretor_id, property_corretor_id)));
  saida := saida || format(E'\n  parcerias %s / %s / %s', pg_temp.tentar(joao,'select 1 from public.parcerias'), (select count(*) from parcerias),
     (select count(*) from parcerias where joao in (corretor_proponente_id, corretor_receptor_id)));
  saida := saida || format(E'\n  mensagens %s / %s, corretores %s / %s, organizacoes %s / %s',
     pg_temp.tentar(joao,'select 1 from public.mensagens'), (select count(*) from mensagens),
     pg_temp.tentar(joao,'select 1 from public.corretores'), (select count(*) from corretores),
     pg_temp.tentar(joao,'select 1 from public.organizacoes'), (select count(*) from organizacoes));
  saida := saida || format(E'\n  chamado_historico %s, parcela_itens %s, vistoria_itens %s, solicitacao_eventos %s',
     pg_temp.tentar(joao,'select 1 from public.chamado_historico'), pg_temp.tentar(joao,'select 1 from public.parcela_itens'),
     pg_temp.tentar(joao,'select 1 from public.vistoria_itens'), pg_temp.tentar(joao,'select 1 from public.solicitacao_eventos'));
  saida := saida || format(E'\n  alterar corretor alheio %s, organizacao alheia %s, apagar match alheio %s',
     pg_temp.tentar(joao, format('update public.corretores set nome = nome where id = %L', nova)),
     pg_temp.tentar(joao, format('update public.organizacoes set nome = nome where id = %L', org_a)),
     pg_temp.tentar(joao, format('delete from public.matches where %L not in (request_corretor_id, property_corretor_id)', joao)));

  saida := saida || E'\nTROCA DE DONO (nova, registros proprios):';
  saida := saida || format(E'\n  imovel->org Joao %s | imovel->corretor Joao %s | pedido->org Joao %s | lancamento->org Joao %s | ela vira dona da org do Joao %s',
     pg_temp.tentar(nova, format('update public.imoveis set org_id=%L where org_id=%L', org_j, org_a)),
     pg_temp.tentar(nova, format('update public.imoveis set corretor_id=%L where org_id=%L', joao, org_a)),
     pg_temp.tentar(nova, format('update public.solicitacoes set org_id=%L where org_id=%L', org_j, org_a)),
     pg_temp.tentar(nova, format('update public.lancamentos set org_id=%L where org_id=%L', org_j, org_a)),
     pg_temp.tentar(nova, format('insert into public.membros (org_id, usuario_id, papel, status) values (%L,%L,''dono'',''ativo'')', org_j, nova)));
  saida := saida || format(E'\n  financeiro vira dono por update %s | Joao se insere na org A %s',
     pg_temp.tentar(memb, format('update public.membros set papel=''dono'' where usuario_id=%L and org_id=%L', memb, org_a)),
     pg_temp.tentar(joao, format('insert into public.membros (org_id, usuario_id, papel, status) values (%L,%L,''gestor'',''ativo'')', org_a, joao)));
  update membros set papel='corretor' where usuario_id=memb and org_id=org_a;
  saida := saida || format(E'\n  corretor marca parcela paga %s | corretor marca comissao paga %s',
     pg_temp.tentar(memb, format('update public.contrato_parcelas set status=''pago'' where org_id=%L', org_a)),
     pg_temp.tentar(memb, format('update public.comissoes set status=''paga'' where org_id=%L', org_a)));
  update membros set papel='financeiro' where usuario_id=memb and org_id=org_a;
  saida := saida || format(E'\n  financeiro: aluguel pago direto %s | apaga lancamento %s | altera valor de lancamento %s',
     pg_temp.tentar(memb, format('update public.contrato_parcelas set status=''pago'' where org_id=%L and tipo=''aluguel''', org_a)),
     pg_temp.tentar(memb, format('delete from public.lancamentos where org_id=%L', org_a)),
     pg_temp.tentar(memb, format('update public.lancamentos set valor=valor+1 where org_id=%L', org_a)));
  update membros set papel=papel_orig where usuario_id=memb and org_id=org_a;
  raise exception 'RESULTADO %', saida;
end $$;
