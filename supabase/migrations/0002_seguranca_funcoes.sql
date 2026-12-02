-- 0002 — Seguranca das funcoes de gatilho (advisors do Supabase, autorizado em 2026-12-02)
--
-- 1) Todas as funcoes do schema public sao de GATILHO (trigger/event trigger). O Postgres
--    nao checa EXECUTE quando um gatilho dispara, entao revogar a chamada direta via
--    /rest/v1/rpc nao muda o comportamento. Testado em begin/rollback: set_updated_at,
--    imoveis_exige_autorizacao (como authenticated), matches_preenche_corretores e
--    rls_auto_enable continuaram disparando.
-- 2) search_path fixo ('') nas funcoes que nao tinham. Todos os corpos ja usam nomes
--    qualificados (public.x, auth.role()) ou funcoes do pg_catalog.
-- Reversao: supabase/reversao/0002_seguranca_funcoes.sql

alter function public.confirmar_usuario_teste()            set search_path = '';
alter function public.handle_new_user()                    set search_path = '';
alter function public.handle_new_user_onboarding()         set search_path = '';
alter function public.imoveis_exige_autorizacao()          set search_path = '';
alter function public.notificar_creci_status()             set search_path = '';
alter function public.notificar_nova_parceria()            set search_path = '';
alter function public.notificar_nova_solicitacao_publica() set search_path = '';
alter function public.notificar_novo_match()               set search_path = '';
alter function public.set_updated_at()                     set search_path = '';
alter function public.update_updated_at()                  set search_path = '';

revoke execute on function
  public.confirmar_usuario_teste(),
  public.handle_new_user(),
  public.handle_new_user_onboarding(),
  public.imoveis_exige_autorizacao(),
  public.matches_preenche_corretores(),
  public.notificar_creci_status(),
  public.notificar_nova_parceria(),
  public.notificar_nova_solicitacao_publica(),
  public.notificar_novo_match(),
  public.rls_auto_enable(),
  public.set_updated_at(),
  public.update_updated_at()
from public, anon, authenticated;
