-- Reversao da 0016 (card manual). Cards manuais criados depois da 0016
-- perdem titulo e detalhe; apague-os antes se nao forem mais necessarios.
drop policy if exists negociacoes_card_manual_inserir on public.negociacoes;
alter table public.negociacoes drop column if exists detalhe;
alter table public.negociacoes drop column if exists titulo;
