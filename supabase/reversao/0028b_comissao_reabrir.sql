-- Reversao da 0028b: tira a funcao "Reabrir". A mensagem antiga de comissao_informar
-- volta reaplicando a secao 5 de supabase/migrations/0028_comissoes.sql (so texto).
drop function if exists public.comissao_reabrir(uuid);
