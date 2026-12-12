-- Reverte 0048. Atenção: apaga os banners cadastrados. Os arquivos do bucket "site"
-- precisam ser removidos pelo painel do Supabase antes de apagar o bucket.
drop policy if exists site_midia_apaga on storage.objects;
drop policy if exists site_midia_envio on storage.objects;
drop policy if exists site_midia_leitura on storage.objects;
drop function if exists public.site_banners_publicos(text);
drop table if exists public.site_banners;
-- delete from storage.buckets where id = 'site';  -- só depois de esvaziar o bucket
