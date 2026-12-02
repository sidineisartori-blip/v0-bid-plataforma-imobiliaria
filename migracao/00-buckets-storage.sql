-- ════════════════════════════════════════════════════════════════════
-- 00 · BUCKETS DO STORAGE (banco NOVO)
--
-- Achado da auditoria (2026-12-02): o projeto novo nao tem NENHUM bucket.
-- O codigo grava fotos em 'imoveis' (ModalImovel), anexos em 'chamados'
-- (ModalChamado / portal do inquilino) e 'vistorias' (ModalVistoria): hoje
-- esses uploads falham. Independe da migracao, mas a migracao de fotos
-- (passo 05) precisa do bucket 'imoveis'.
-- Leitura publica (as fotos aparecem no site publico); escrita so de
-- usuario autenticado na propria pasta ou pela service role.
-- Re-executavel. NAO FOI EXECUTADO.
-- ════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('imoveis',   'imoveis',   true, 10485760, array['image/jpeg','image/png','image/webp','image/gif']),
  ('chamados',  'chamados',  true, 10485760, null),
  ('vistorias', 'vistorias', true, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "bid_leitura_publica" on storage.objects;
create policy "bid_leitura_publica" on storage.objects
  for select using (bucket_id in ('imoveis', 'chamados', 'vistorias'));

drop policy if exists "bid_upload_autenticado" on storage.objects;
create policy "bid_upload_autenticado" on storage.objects
  for insert to authenticated with check (bucket_id in ('imoveis', 'chamados', 'vistorias'));

-- Alterar/apagar: so quem enviou o arquivo
drop policy if exists "bid_dono_altera" on storage.objects;
create policy "bid_dono_altera" on storage.objects
  for update to authenticated using (bucket_id in ('imoveis', 'chamados', 'vistorias') and owner = auth.uid());
drop policy if exists "bid_dono_apaga" on storage.objects;
create policy "bid_dono_apaga" on storage.objects
  for delete to authenticated using (bucket_id in ('imoveis', 'chamados', 'vistorias') and owner = auth.uid());
