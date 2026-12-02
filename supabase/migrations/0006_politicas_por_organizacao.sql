-- 0006 — Politicas RLS por organizacao, em paralelo as atuais (Fase 1, Etapa 5)
--
-- So ACRESCENTA politicas (permissivas, TO authenticated). As politicas atuais
-- (corretor_id = auth.uid()) continuam valendo e seguem cobrindo o papel
-- "corretor" (so os proprios registros). As novas so dao acesso a papeis com
-- visao da organizacao, conforme o ajuste 13.1 / matriz 1.4:
--
--   comercial (imoveis, solicitacoes, chamados, vistorias, fichas_cadastrais,
--              follow_ups, negociacoes)
--     ler: dono, gestor, assistente | gravar: dono, gestor
--     apagar: dono (tudo) e gestor (so registros cujo responsavel nao e o dono)
--   ERP (contratos, contrato_parcelas, contrato_encargos, contrato_reajustes,
--        venda_planos, repasses, lancamentos)
--     ler: dono, gestor, financeiro | gravar: dono, financeiro | apagar: dono
--   follow_ups: so leitura (hoje o corretor tambem so le; quem grava e o servidor)
--   negociacoes: sem insercao (hoje so o servidor cria)
--   filhas (seguem o pai): parcela_itens, vistoria_itens, chamado_historico,
--     solicitacao_eventos
--
-- Ficam FORA de proposito (dados pessoais do usuario ou da plataforma, so o
-- proprio corretor ve): notificacoes, hub_canais, bid_opcoes, assinaturas,
-- pagamentos, avaliacoes_cliente, corretor_strikes.
-- Responsavel membro da org e org_id imutavel ja sao garantidos pelo gatilho da 0005.
-- Para o corretor autonomo (org de 1, papel dono) o acesso e identico ao atual.
-- Reversao: supabase/reversao/0006_politicas_por_organizacao.sql

create function privado.tenho_papel(p_org uuid, p_papeis text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_org is not null and exists (
    select 1 from public.membros m
    where m.org_id = p_org and m.usuario_id = (select auth.uid())
      and m.status = 'ativo' and m.papel = any (p_papeis))
$$;

create function privado.papel_de(p_org uuid, p_usuario uuid) returns text
language sql stable security definer set search_path = '' as $$
  select m.papel from public.membros m
  where m.org_id = p_org and m.usuario_id = p_usuario and m.status = 'ativo'
  limit 1
$$;

revoke execute on function privado.tenho_papel(uuid, text[]), privado.papel_de(uuid, uuid) from public, anon;
grant execute on function privado.tenho_papel(uuid, text[]), privado.papel_de(uuid, uuid) to authenticated, service_role;

do $$
declare
  r record;
begin
  for r in
    select * from (values
      -- tabela, ler, gravar, apagar_gestor, pode_inserir, pode_alterar
      ('imoveis',            '{dono,gestor,assistente}', '{dono,gestor}',     true,  true,  true),
      ('solicitacoes',       '{dono,gestor,assistente}', '{dono,gestor}',     true,  true,  true),
      ('chamados',           '{dono,gestor,assistente}', '{dono,gestor}',     true,  true,  true),
      ('vistorias',          '{dono,gestor,assistente}', '{dono,gestor}',     true,  true,  true),
      ('fichas_cadastrais',  '{dono,gestor,assistente}', '{dono,gestor}',     true,  true,  true),
      ('follow_ups',         '{dono,gestor,assistente}', '{}',                false, false, false),
      ('negociacoes',        '{dono,gestor,assistente}', '{dono,gestor}',     true,  false, true),
      ('contratos',          '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true),
      ('contrato_parcelas',  '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true),
      ('contrato_encargos',  '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true),
      ('contrato_reajustes', '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true),
      ('venda_planos',       '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true),
      ('repasses',           '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true),
      ('lancamentos',        '{dono,gestor,financeiro}', '{dono,financeiro}', false, true,  true)
    ) as v(tabela, ler, gravar, apagar_gestor, pode_inserir, pode_alterar)
  loop
    execute format(
      'create policy org_ler on public.%I for select to authenticated
         using (privado.tenho_papel(org_id, %L::text[]))', r.tabela, r.ler);
    if r.pode_inserir then
      execute format(
        'create policy org_inserir on public.%I for insert to authenticated
           with check (privado.tenho_papel(org_id, %L::text[]))', r.tabela, r.gravar);
    end if;
    if r.pode_alterar then
      execute format(
        'create policy org_alterar on public.%I for update to authenticated
           using (privado.tenho_papel(org_id, %L::text[]))
           with check (privado.tenho_papel(org_id, %L::text[]))', r.tabela, r.gravar, r.gravar);
      execute format(
        'create policy org_apagar on public.%I for delete to authenticated
           using (privado.tenho_papel(org_id, ''{dono}'')
                  or (%L and privado.tenho_papel(org_id, ''{gestor}'')
                      and coalesce(privado.papel_de(org_id, corretor_id), '''') <> ''dono''))',
        r.tabela, r.apagar_gestor);
    end if;
  end loop;
end $$;

-- Tabelas filhas: seguem o pai
create policy org_ler on public.parcela_itens for select to authenticated
  using (exists (select 1 from public.contrato_parcelas p
                 where p.id = parcela_itens.parcela_id
                   and privado.tenho_papel(p.org_id, '{dono,gestor,financeiro}')));
create policy org_gravar on public.parcela_itens for all to authenticated
  using (exists (select 1 from public.contrato_parcelas p
                 where p.id = parcela_itens.parcela_id
                   and privado.tenho_papel(p.org_id, '{dono,financeiro}')))
  with check (exists (select 1 from public.contrato_parcelas p
                 where p.id = parcela_itens.parcela_id
                   and privado.tenho_papel(p.org_id, '{dono,financeiro}')));

create policy org_ler on public.vistoria_itens for select to authenticated
  using (exists (select 1 from public.vistorias v
                 where v.id = vistoria_itens.vistoria_id
                   and privado.tenho_papel(v.org_id, '{dono,gestor,assistente}')));
create policy org_gravar on public.vistoria_itens for all to authenticated
  using (exists (select 1 from public.vistorias v
                 where v.id = vistoria_itens.vistoria_id
                   and privado.tenho_papel(v.org_id, '{dono,gestor}')))
  with check (exists (select 1 from public.vistorias v
                 where v.id = vistoria_itens.vistoria_id
                   and privado.tenho_papel(v.org_id, '{dono,gestor}')));

create policy org_ler on public.chamado_historico for select to authenticated
  using (exists (select 1 from public.chamados c
                 where c.id = chamado_historico.chamado_id
                   and privado.tenho_papel(c.org_id, '{dono,gestor,assistente}')));

create policy org_ler on public.solicitacao_eventos for select to authenticated
  using (exists (select 1 from public.solicitacoes s
                 where s.id = solicitacao_eventos.solicitacao_id
                   and privado.tenho_papel(s.org_id, '{dono,gestor,assistente}')));
