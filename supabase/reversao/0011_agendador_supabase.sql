-- Reverte 0011. Depois, religar os horarios em .github/workflows/crons.yml.
-- O segredo cron_secret no Vault pode ser apagado pelo painel (Vault > Secrets).
select cron.unschedule(jobname) from cron.job where jobname like 'bid-%';
drop function if exists privado.chamar_rota_cron(text);
drop function if exists privado.cron_base_url();
-- As extensoes ficam (podem servir a outros usos). Para remover:
-- drop extension if exists pg_cron; drop extension if exists pg_net;
