-- Reverte 0046. APAGA o histórico gravado: fazer cópia antes (select * from public.contrato_historico).
drop table if exists public.contrato_historico;
