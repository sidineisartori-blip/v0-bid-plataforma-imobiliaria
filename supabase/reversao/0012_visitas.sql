-- Reverte 0012. As linhas de interacoes do tipo 'visita' e os eventos visita.agendada ficam
-- (sao historico); para apagar tambem:
--   delete from public.interacoes where tipo = 'visita';
--   delete from public.eventos_outbox where tipo = 'visita.agendada';
drop trigger if exists trg_visitas_registrar on public.visitas;
drop function if exists privado.tg_visita_registrar();
drop table if exists public.visitas;
drop function if exists privado.sou_parte_da_parceria(uuid);
