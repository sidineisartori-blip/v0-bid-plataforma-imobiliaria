-- Seguranca: fichas_cadastrais estava legivel por qualquer um (policy
-- "ficha_publica_por_token" com USING (true) para o papel public), expondo
-- CPF, RG, renda e referencias de todos os locatarios via chave anon.
-- O app acessa a ficha publica so pelas rotas /api/ficha/* com service role,
-- entao a leitura publica nao e necessaria. Cada corretor le apenas as suas.
-- Executado no Supabase em 2026-12-02. Re-executavel.

drop policy if exists ficha_publica_por_token on public.fichas_cadastrais;
drop policy if exists fichas_dono_select on public.fichas_cadastrais;
create policy fichas_dono_select on public.fichas_cadastrais
  for select to authenticated
  using (corretor_id = auth.uid());

alter table public.fichas_cadastrais enable row level security;
