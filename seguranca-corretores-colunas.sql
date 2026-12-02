-- Seguranca: visitante (anon) lia TODAS as colunas dos corretores com site
-- ativo, inclusive status_financeiro (inadimplencia), strikes, bloqueio de
-- leads, plano/score detalhado e e-mail. Agora o anon le so o perfil publico
-- usado por /corretor/[slug], sitemap e link curto. Usuarios logados e a
-- service role nao mudam. Executado no Supabase em 2026-12-02. Re-executavel.

revoke select on public.corretores from anon;
grant select (
  id, slug, full_name, creci, city, bio, avatar_url,
  nota_media, total_avaliacoes, deals_closed, plano,
  site_ativo, site_boas_vindas, site_modelo, phone,
  instagram, linkedin, facebook, is_active, updated_at
) on public.corretores to anon;
