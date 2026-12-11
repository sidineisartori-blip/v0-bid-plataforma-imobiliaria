-- Homologacao H4, fluxo E: remove a trava de teste que simulava falha em 2 eventos.
-- A trava so agia nos eventos 45251a35-... e 341017a8-... (chave 'hml-h4-fluxoE-*').
drop trigger if exists h4_teste_falha on public.notificacoes;
drop function if exists privado.h4_teste_falha();
