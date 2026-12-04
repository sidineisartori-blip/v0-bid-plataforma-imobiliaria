-- 0023 — Acesso livre, sem limite de uso (decisao do usuario em 03/12/2026)
--
-- "Neste primeiro momento nao vamos colocar planos: sera apenas uma mensalidade
-- com acesso livre a todos os modulos e sem limite de uso."
--
-- So dados: os 4 limites de todos os planos viram -1 (ilimitado). Os gatilhos e
-- funcoes da 0017-0019 continuam no banco, inertes (com -1 nada e travado nem
-- contado), para a regra voltar sem migracao de estrutura se um dia houver
-- planos. Antes desta migracao nenhum match estava travado.
-- Reversao: supabase/reversao/0023_acesso_livre_sem_limites.sql

update public.planos
set limite_imoveis = -1,
    limite_solicitacoes = -1,
    limite_leads_por_imovel = -1,
    limite_parcerias_por_lead = -1,
    updated_at = now();
