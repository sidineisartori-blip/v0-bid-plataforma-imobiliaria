-- Reversão da 0041. Apaga só as duas tabelas criadas por ela (e os itens marcados e lembretes
-- registrados nelas). Nenhuma outra tabela é tocada. Rodar só com autorização.
drop table if exists public.cobranca_lembretes;
drop table if exists public.contrato_checklist;
