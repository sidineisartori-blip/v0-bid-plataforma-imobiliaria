-- Reverte 0008: desfaz a associacao dos registros antigos (as colunas antigas nunca mudaram).
update public.solicitacoes s set pessoa_id = null
  from public.pessoas p where p.id = s.pessoa_id and p.origem = 'migracao_legado';
update public.imoveis i set proprietario_pessoa_id = null
  from public.pessoas p where p.id = i.proprietario_pessoa_id and p.origem = 'migracao_legado';
update public.contratos c set pessoa_id = null
  from public.pessoas p where p.id = c.pessoa_id and p.origem = 'migracao_legado';
update public.fichas_cadastrais f set pessoa_id = null
  from public.pessoas p where p.id = f.pessoa_id and p.origem = 'migracao_legado';
delete from public.pessoas where origem = 'migracao_legado';  -- revisoes caem em cascata
