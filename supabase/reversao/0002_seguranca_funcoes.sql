-- Reverte 0002: devolve EXECUTE e remove o search_path fixo.
grant execute on function
  public.confirmar_usuario_teste(), public.handle_new_user(), public.handle_new_user_onboarding(),
  public.imoveis_exige_autorizacao(), public.matches_preenche_corretores(), public.notificar_creci_status(),
  public.notificar_nova_parceria(), public.notificar_nova_solicitacao_publica(), public.notificar_novo_match(),
  public.rls_auto_enable(), public.set_updated_at(), public.update_updated_at()
to public, anon, authenticated;
alter function public.confirmar_usuario_teste()            reset search_path;
alter function public.handle_new_user()                    reset search_path;
alter function public.handle_new_user_onboarding()         reset search_path;
alter function public.imoveis_exige_autorizacao()          reset search_path;
alter function public.notificar_creci_status()             reset search_path;
alter function public.notificar_nova_parceria()            reset search_path;
alter function public.notificar_nova_solicitacao_publica() reset search_path;
alter function public.notificar_novo_match()               reset search_path;
alter function public.set_updated_at()                     reset search_path;
alter function public.update_updated_at()                  reset search_path;
