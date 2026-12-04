-- Reversao da 0023: volta os limites de 03/12 (backup antes-0023-2026-12-03.json).
update public.planos set limite_imoveis = 2,  limite_solicitacoes = 1, limite_leads_por_imovel = 2, limite_parcerias_por_lead = 1, updated_at = now() where id = 'free';
update public.planos set limite_imoveis = 20, limite_solicitacoes = 5, limite_leads_por_imovel = 5, limite_parcerias_por_lead = 3, updated_at = now() where id = 'pro';
-- premium e imobiliaria ja eram -1.
