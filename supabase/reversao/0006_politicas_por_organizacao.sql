-- Reverte 0006: remove so as politicas org_* e as duas funcoes. As politicas antigas ficam.
do $$
declare r record;
begin
  for r in select tablename, policyname from pg_policies
           where schemaname = 'public' and policyname in ('org_ler','org_inserir','org_alterar','org_apagar','org_gravar')
             and tablename not in ('organizacoes','membros')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
drop function if exists privado.tenho_papel(uuid, text[]);
drop function if exists privado.papel_de(uuid, uuid);
