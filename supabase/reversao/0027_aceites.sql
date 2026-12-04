-- Reversao da 0027. ATENCAO: aceites registrados sao prova juridica dos aceites;
-- so apagar a tabela se ela estiver vazia (ou depois de exportar o conteudo).
do $$
begin
  if exists (select 1 from public.aceites where aceito_em is not null or recusado_em is not null) then
    raise exception 'Ha aceites registrados: exporte antes de reverter.';
  end if;
  drop table public.aceites;
  drop function if exists privado.tg_aceite_imutavel();
end $$;
