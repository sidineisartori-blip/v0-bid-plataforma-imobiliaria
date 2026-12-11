-- Reverte 0039: remove a função da vitrine. A página volta a não exibir imóveis a visitantes.
drop function if exists public.vitrine_corretor(text);
