-- Reversao da 0026. ATENCAO: se ja houver documentos enviados, a tabela e o bucket
-- `documentos` guardam arquivos de clientes: NAO apagar sem decisao do usuario.
-- Esta reversao so tira as politicas novas e devolve os buckets antigos a publicos;
-- a tabela e o bucket de documentos so saem se estiverem vazios.
drop policy if exists bid_privados_so_autor on storage.objects;
drop policy if exists bid_documentos_so_servidor on storage.objects;
update storage.buckets set public = true where id in ('chamados', 'vistorias');
alter table public.negociacoes drop constraint if exists negociacoes_checklist_objeto;
do $$
begin
  if not exists (select 1 from public.documentos) then
    drop table public.documentos;
    drop function if exists privado.tg_documento_vinculo();
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'documentos') then
    delete from storage.buckets where id = 'documentos';
  end if;
end $$;
