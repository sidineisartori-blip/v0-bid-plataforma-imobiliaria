-- 0016 — Card manual no CRM (achado no smoke test de 03/12)
--
-- A tela "Criar card manual" grava titulo e detalhe em negociacoes, mas as
-- colunas nao existiam e nao havia politica de INSERT para o corretor: a
-- gravacao falhava em silencio e o card nunca aparecia (desde antes da Fase 1).
--
-- So aditivo: duas colunas opcionais e uma politica de INSERT restrita a card
-- manual (sem parceria; negociacao de parceria continua nascendo so pela
-- plataforma, no aceite do match).

alter table public.negociacoes
  add column if not exists titulo text check (titulo is null or length(titulo) <= 200),
  add column if not exists detalhe text check (detalhe is null or length(detalhe) <= 1000);

create policy negociacoes_card_manual_inserir on public.negociacoes
  for insert to authenticated
  with check (
    corretor_id = (select auth.uid())
    and parceria_id is null
    and privado.eh_membro_ativo(org_id, (select auth.uid()))
  );
