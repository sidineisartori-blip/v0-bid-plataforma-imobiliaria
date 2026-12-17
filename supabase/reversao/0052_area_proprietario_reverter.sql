-- Reverte 0052. Apaga os contadores por dia e o perfil dos links (links de proprietário deixam de valer).
drop function if exists public.imovel_registrar_metrica(uuid, text);
drop table if exists public.imovel_metricas_dia;
delete from public.cliente_acessos where perfil = 'proprietario';
alter table public.cliente_acessos drop constraint if exists cliente_acessos_perfil_check;
alter table public.cliente_acessos drop column if exists perfil;
