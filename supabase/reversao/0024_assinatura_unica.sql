-- Reversao da 0024: reativa os planos antigos e tira a linha 'bid'.
-- So reverter se nenhum corretor/assinatura estiver com plano 'bid'.
update public.planos set ativo = true, updated_at = now() where id in ('pro', 'premium', 'imobiliaria');
delete from public.planos p where p.id = 'bid'
  and not exists (select 1 from public.corretores c where c.plano = 'bid')
  and not exists (select 1 from public.assinaturas a where a.plano = 'bid');
