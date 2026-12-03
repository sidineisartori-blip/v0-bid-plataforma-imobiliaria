-- Reversao da 0015 (vinculos visiveis). Nao toca em dados.
drop trigger if exists trg_visitas_vinculos on public.visitas;
drop trigger if exists trg_propostas_vinculos on public.propostas;
drop trigger if exists trg_interacoes_vinculos on public.interacoes;
drop function if exists privado.tg_validar_vinculos();
