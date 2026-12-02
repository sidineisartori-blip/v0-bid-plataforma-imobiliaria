-- Reverte 0003. ATENCAO: apaga organizacoes e membros (so existem a partir da 0003).
drop trigger if exists trg_corretores_cria_org on public.corretores;
drop function if exists public.criar_org_do_corretor();
drop table if exists public.membros;
drop table if exists public.organizacoes;
drop function if exists privado.meu_papel(uuid);
drop function if exists public.meu_papel(uuid);
drop function if exists privado.minhas_orgs();
drop function if exists public.minhas_orgs();
-- handle_new_user_onboarding: a versao anterior (quebrada) esta em 0001_baseline.sql;
-- nao recomendamos voltar a ela.
