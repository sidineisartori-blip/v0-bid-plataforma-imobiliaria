-- ════════════════════════════════════════════════════════════════════
-- SEGURANCA DA PRODUCAO ANTIGA (zdlbgciogphjsbmjudze / www.bid.app.br)
-- Autorizado pelo usuario em 2026-12-02. Altera SOMENTE politicas (RLS);
-- nenhum registro e criado, alterado ou apagado.
--
-- Cada mudanca foi conferida no codigo do v0-real-estate-app:
--  * Storage 'properties': o codigo grava fotos no Vercel Blob, nao no
--    Storage. Fica so a leitura publica (as 68 imagens continuam visiveis).
--  * lead_tracking, properties: usados so no painel admin/corretor, que
--    exige login do Supabase -> so corretor ativo autenticado.
--  * negotiation_tracking, matching_contact_requests, follow_up_actions:
--    nenhuma tela em uso le/grava -> so corretor ativo autenticado.
--  * compatibility_check_log: gravado so pela API com service role ->
--    sem politica (service role ignora RLS).
-- property_requests NAO e alterada aqui: o site publico (feed, pagina do
-- proprietario, portal do comprador) le essa tabela sem login.
-- ════════════════════════════════════════════════════════════════════

create or replace function public.eh_corretor_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from corretores where id = auth.uid() and is_active)
$$;

-- Storage: somente leitura publica
drop policy if exists "Allow all operations" on storage.objects;
drop policy if exists "Allow uploads" on storage.objects;
drop policy if exists "Allow authenticated uploads" on storage.objects;

-- lead_tracking
drop policy if exists "Allow all operations on lead_tracking" on public.lead_tracking;
drop policy if exists lt_corretores on public.lead_tracking;
create policy lt_corretores on public.lead_tracking for all to authenticated
  using (public.eh_corretor_ativo()) with check (public.eh_corretor_ativo());

-- matching_contact_requests
drop policy if exists "Allow all operations on matching_contact_requests" on public.matching_contact_requests;
drop policy if exists mcr_corretores on public.matching_contact_requests;
create policy mcr_corretores on public.matching_contact_requests for all to authenticated
  using (public.eh_corretor_ativo()) with check (public.eh_corretor_ativo());

-- follow_up_actions
drop policy if exists "Allow admin follow_up_actions" on public.follow_up_actions;
drop policy if exists fua_corretores on public.follow_up_actions;
create policy fua_corretores on public.follow_up_actions for all to authenticated
  using (public.eh_corretor_ativo()) with check (public.eh_corretor_ativo());

-- negotiation_tracking
drop policy if exists "Allow admin read negotiations" on public.negotiation_tracking;
drop policy if exists "Allow admin insert negotiations" on public.negotiation_tracking;
drop policy if exists "Allow admin update negotiations" on public.negotiation_tracking;
drop policy if exists "Allow admin delete negotiations" on public.negotiation_tracking;
drop policy if exists nt_corretores on public.negotiation_tracking;
create policy nt_corretores on public.negotiation_tracking for all to authenticated
  using (public.eh_corretor_ativo()) with check (public.eh_corretor_ativo());

-- compatibility_check_log: so service role
drop policy if exists "Allow all on compatibility_check_log" on public.compatibility_check_log;

-- properties: leitura publica mantida; escrita so corretor ativo autenticado
drop policy if exists "Allow admin insert properties" on public.properties;
drop policy if exists "Allow admin update properties" on public.properties;
drop policy if exists "Allow admin delete properties" on public.properties;
drop policy if exists prop_escrita_corretores on public.properties;
create policy prop_escrita_corretores on public.properties for all to authenticated
  using (public.eh_corretor_ativo()) with check (public.eh_corretor_ativo());
