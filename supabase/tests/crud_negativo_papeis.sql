-- Homologacao H3: teste negativo de SELECT / UPDATE / DELETE / INSERT em todas as tabelas
-- com org_id, para cada papel e para quem e de fora. Seguro em qualquer ambiente:
-- cada operacao roda num subbloco desfeito e o bloco termina SEMPRE com erro proposital
-- "RESULTADO ...", que desfaz tudo (inclusive a troca de papel do membro de teste).
--
-- Org A = 08bcd497 (dona: nova 4d47142c). Membro de teste: c50741fe (papel trocado aqui).
-- De fora: Joao d802cf6f (dono da org c1014f11; tem 1 parceria com a nova).
-- Celula: s/u/d = linhas lidas/alteradas/apagadas; i = insercao de copia de uma linha da
-- org A: B (bloqueado pela RLS/permissao), T (barrado por regra do banco), OK (gravou),
-- E (erro de outro tipo: ver a lista no fim). '-' = tabela sem linha da org A para testar.

create or replace function pg_temp.tentar(p_sub uuid, p_sql text, p_j jsonb default null)
returns text language plpgsql as $f$
declare n int;
begin
  begin
    if p_sub is null then
      perform set_config('request.jwt.claims', json_build_object('role','anon')::text, true);
      execute 'set local role anon';
    else
      perform set_config('request.jwt.claims', json_build_object('sub', p_sub, 'role', 'authenticated')::text, true);
      execute 'set local role authenticated';
    end if;
    if p_j is null then execute p_sql; else execute p_sql using p_j; end if;
    get diagnostics n = row_count;
    raise exception using errcode = 'P0099', message = n::text;
  exception
    when sqlstate 'P0099' then return sqlerrm;
    when insufficient_privilege then return 'B';
    when raise_exception or check_violation then return 'T:' || left(sqlerrm, 70);
    when others then return 'E:' || sqlstate || ':' || left(sqlerrm, 70);
  end;
end $f$;

do $$
declare
  org_a uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676';
  memb uuid := 'c50741fe-d3f3-4598-a62c-650eae057007';
  joao uuid := 'd802cf6f-ce25-464a-8782-5dc80922e78e';
  papel_orig text;
  t text; total int; j jsonb; cols text; w text; setc text; linha text; saida text := ''; erros text := '';
  atores text[] := array['anon','fora','corretor','assistente','gestor','financeiro'];
  a text; sub uuid; s text; u text; d text; i text;
begin
  select papel into papel_orig from public.membros where usuario_id = memb and org_id = org_a;

  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and exists (select 1 from information_schema.columns x where x.table_schema = 'public' and x.table_name = c.relname and x.column_name = 'org_id')
    order by 1
  loop
    w := format('org_id = %L', org_a);
    execute format('select count(*) from public.%I where %s', t, w) into total;
    linha := format('%s(%s)', t, total);
    if total = 0 then saida := saida || E'\n' || linha || ' -'; continue; end if;

    -- copia de uma linha da org A (sem colunas geradas; id novo)
    execute format('select to_jsonb(x) from public.%I x where %s limit 1', t, w) into j;
    if j ? 'id' then j := jsonb_set(j, '{id}', to_jsonb(gen_random_uuid())); end if;
    select string_agg(quote_ident(attname), ',') into cols
      from pg_attribute where attrelid = ('public.' || quote_ident(t))::regclass and attnum > 0 and not attisdropped
       and attgenerated = '' and attidentity = '' and j ? attname;
    select quote_ident(attname) into setc from pg_attribute
      where attrelid = ('public.' || quote_ident(t))::regclass and attname = 'org_id';

    foreach a in array atores loop
      sub := case a when 'anon' then null when 'fora' then joao else memb end;
      if a not in ('anon','fora') then
        update public.membros set papel = a where usuario_id = memb and org_id = org_a;
      end if;
      s := pg_temp.tentar(sub, format('select 1 from public.%I where %s', t, w));
      u := pg_temp.tentar(sub, format('update public.%I set %s = %s where %s', t, setc, setc, w));
      d := pg_temp.tentar(sub, format('delete from public.%I where %s', t, w));
      i := pg_temp.tentar(sub, format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)', t, cols, cols, t), j);
      if i like 'E:%' or i like 'T:%' then erros := erros || E'\n  ' || t || '/' || a || ' ' || i; end if;
      if i ~ '^[0-9]+$' then i := 'OK'; elsif i like 'E:%' then i := 'E'; elsif i like 'T:%' then i := 'T'; end if;
      if u like 'E:%' or u like 'T:%' then u := left(u,1); end if;
      if d like 'E:%' or d like 'T:%' then d := left(d,1); end if;
      if s like 'E:%' then s := 'E'; end if;
      linha := linha || format(' | %s %s/%s/%s/%s', a, s, u, d, i);
    end loop;
    saida := saida || E'\n' || linha;
  end loop;

  update public.membros set papel = papel_orig where usuario_id = memb and org_id = org_a;
  raise exception 'RESULTADO%', saida || E'\nERROS DE INSERCAO:' || erros;
end $$;
