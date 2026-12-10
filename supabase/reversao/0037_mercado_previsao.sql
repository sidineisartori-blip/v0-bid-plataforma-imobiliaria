-- Reversao da 0037 (preco e mercado + previsao de caixa). So funcoes: nenhum dado se perde.
drop function if exists public.financeiro_previsao(integer);
drop function if exists public.mercado_demanda(text, text, text, numeric);
drop function if exists public.mercado_comparaveis(text, text, text, text, integer, uuid);
drop function if exists privado.negocio_norm(text);
drop function if exists privado.txt_norm(text);
