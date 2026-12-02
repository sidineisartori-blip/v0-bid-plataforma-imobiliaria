-- 0008 — Associacao dos registros antigos a pessoas (Fase 1, Etapa 6)
--
-- Percorre pedidos, imoveis, contratos e fichas em ordem de criacao e chama
-- privado.pessoa_vincular (niveis 1-4 do plano, sempre dentro da organizacao).
-- Pessoas criadas aqui ficam com origem = 'migracao_legado' e guardam em
-- "legado" a tabela, o id e os valores originais. Nenhuma coluna antiga e
-- alterada: so pessoa_id / proprietario_pessoa_id sao preenchidos.
-- Reversao: supabase/reversao/0008_pessoas_associacao_legado.sql

alter table public.contratos disable trigger trg_contratos_updated_at;

do $$
declare r record; v uuid;
begin
  for r in
    select * from (
      select 'solicitacoes' t, id, org_id, corretor_id, created_at,
             cliente_nome nome, cliente_phone tel, cliente_email email, null::text doc
        from public.solicitacoes where pessoa_id is null
      union all
      select 'imoveis', id, org_id, corretor_id, created_at,
             prop_nome, prop_whatsapp, prop_email, prop_cpf_cnpj
        from public.imoveis where proprietario_pessoa_id is null
      union all
      select 'contratos', id, org_id, corretor_id, created_at,
             cliente_nome, cliente_whatsapp, cliente_email, cliente_cpf_cnpj
        from public.contratos where pessoa_id is null
      union all
      select 'fichas_cadastrais', id, org_id, corretor_id, created_at,
             coalesce(nome, nome_pre), telefone, coalesce(email, email_pre), cpf
        from public.fichas_cadastrais where pessoa_id is null
    ) x
    where org_id is not null
    order by created_at, id
  loop
    v := privado.pessoa_vincular(r.org_id, r.corretor_id, r.nome, r.tel, r.email, r.doc, 'migracao_legado',
           jsonb_build_object('tabela', r.t, 'id', r.id, 'nome', r.nome, 'telefone', r.tel,
                              'email', r.email, 'documento', r.doc));
    if v is not null then
      if r.t = 'imoveis' then
        update public.imoveis set proprietario_pessoa_id = v where id = r.id;
      else
        execute format('update public.%I set pessoa_id = $1 where id = $2', r.t) using v, r.id;
      end if;
    end if;
  end loop;
end $$;

alter table public.contratos enable trigger trg_contratos_updated_at;
