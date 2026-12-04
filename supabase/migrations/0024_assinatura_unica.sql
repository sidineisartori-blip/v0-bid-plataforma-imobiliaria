-- 0024 — Assinatura unica de R$ 487,00 (decisao do usuario em 03/12/2026)
--
-- Sem planos: uma mensalidade com acesso livre a todos os modulos e sem limite
-- de uso (limites em -1 desde a 0023). Cria a linha 'bid' em planos (o admin e a
-- lista de pagamentos leem o valor daqui) e desativa Pro, Premium e Imobiliaria
-- para nao aparecerem como opcao. 'free' continua: e o estado de quem ainda nao
-- assinou (sem bloqueio de acesso). Nenhum corretor muda de plano.
-- So aditiva. Reversao: supabase/reversao/0024_assinatura_unica.sql

insert into public.planos (id, nome, valor, cor, limite_imoveis, limite_solicitacoes,
                           limite_leads_por_imovel, limite_parcerias_por_lead, ordem, ativo)
values ('bid', 'BID', 487, '#1D4ED8', -1, -1, -1, -1, 0, true)
on conflict (id) do update set nome = excluded.nome, valor = excluded.valor, ativo = true, updated_at = now();

update public.planos set ativo = false, updated_at = now()
where id in ('pro', 'premium', 'imobiliaria');
