-- 0004 — Funcoes de tenancy fora da API (Fase 1, Etapa 3)
-- minhas_orgs() e meu_papel() sao usadas pelas politicas RLS. Ficavam em public e,
-- por isso, expostas em /rest/v1/rpc (alerta do Supabase). O esquema "privado" nao
-- e exposto pelo PostgREST; as politicas apontam pela funcao (OID) e seguem
-- funcionando (testado em begin/rollback).
-- Reversao: supabase/reversao/0004_tenancy_schema_privado.sql
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated, service_role;
alter function public.minhas_orgs() set schema privado;
alter function public.meu_papel(uuid) set schema privado;
