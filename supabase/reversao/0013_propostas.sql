-- Reverte 0013. As linhas de interacoes do tipo 'proposta' e os eventos proposta.criada
-- ficam (sao historico); para apagar tambem:
--   delete from public.interacoes where tipo = 'proposta';
--   delete from public.eventos_outbox where tipo = 'proposta.criada';
select cron.unschedule('bid-propostas-expirar') where exists (select 1 from cron.job where jobname = 'bid-propostas-expirar');
drop table if exists public.propostas;
drop function if exists privado.tg_proposta_registrar();
drop function if exists privado.tg_proposta_validar();
