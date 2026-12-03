-- Reversao da 0022 (contraproposta de parceria). Perde o historico das rodadas
-- gravado depois da 0022; os termos finais continuam nas colunas antigas
-- (matches.comissao_split etc. e parcerias.comissao_split etc.) e no termo.
-- Reverter junto com o codigo (a API grava essas colunas).
drop trigger if exists trg_matches_termos_rodada on public.matches;
drop function if exists privado.tg_match_termos_rodada();
alter table public.parcerias drop column if exists termos_historico;
alter table public.parcerias drop column if exists rodada;
alter table public.matches drop column if exists termos_historico;
alter table public.matches drop column if exists termos_por;
alter table public.matches drop column if exists termos_rodada;
