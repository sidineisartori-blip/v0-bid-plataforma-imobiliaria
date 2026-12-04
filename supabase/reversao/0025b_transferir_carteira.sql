-- Reversao da 0025b: tira a funcao de passar a carteira.
-- Registros ja transferidos NAO voltam sozinhos (o evento carteira.transferida em eventos_outbox
-- guarda de quem para quem; desfazer exige decisao do usuario).
drop function if exists public.equipe_transferir_carteira(uuid, uuid);
