-- Reverte 0042 (régua de cobrança). Apaga a escolha das imobiliárias e o histórico de envios.
-- Antes de rodar: exportar as duas tabelas para BD/backups se houver linhas.
select cron.unschedule('bid-regua-cobranca');
drop table if exists public.regua_cobranca_envios;
drop table if exists public.regua_cobranca;
