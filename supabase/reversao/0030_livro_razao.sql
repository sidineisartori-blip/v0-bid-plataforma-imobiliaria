-- Reversao da 0030 (livro-razao). Recusa se ja houver lancamento no razao novo
-- (nao apaga dinheiro de ninguem): nesse caso, decidir antes com o usuario.
do $$
begin
  if exists (select 1 from public.lancamentos where conta_id is not null) then
    raise exception 'Ha lancamentos no livro-razao: reversao recusada (exportar e decidir antes).';
  end if;
end $$;

drop function if exists public.financeiro_contas(date);
drop function if exists public.conta_salvar(uuid, text, text, numeric, date, boolean);
drop function if exists public.lancamento_estornar(uuid, text);
drop function if exists public.lancamento_cancelar(uuid);
drop function if exists public.lancamento_realizar(uuid, date, numeric, uuid);
drop function if exists public.lancamento_criar(text, text, text, numeric, date, boolean, uuid, text, uuid, uuid);
drop function if exists privado.conta_da_org(uuid, uuid);
drop function if exists privado.lancamento_para_escrita(uuid);
drop function if exists privado.conta_principal(uuid);
drop function if exists privado.org_financeira(boolean);

drop policy if exists razao_ler_so_gestao on public.lancamentos;
drop policy if exists razao_inserir_so_funcoes on public.lancamentos;
drop policy if exists razao_alterar_so_funcoes on public.lancamentos;
drop policy if exists razao_apagar_so_funcoes on public.lancamentos;

drop index if exists public.lancamentos_origem_unica;
drop index if exists public.lancamentos_org_data;
drop index if exists public.lancamentos_conta;
drop index if exists public.lancamentos_estorno_de;
drop index if exists public.lancamentos_grupo;

alter table public.lancamentos
  drop constraint if exists lancamentos_categoria_por_tipo,
  drop constraint if exists lancamentos_realizado_tem_data,
  drop constraint if exists lancamentos_previsto_tem_vencimento,
  drop constraint if exists lancamentos_valor_positivo,
  drop constraint if exists lancamentos_estorno_realizado,
  drop column if exists conta_id, drop column if exists status, drop column if exists vencimento,
  drop column if exists realizado_em, drop column if exists competencia, drop column if exists pessoa_id,
  drop column if exists negociacao_id, drop column if exists comissao_id, drop column if exists parcela_id,
  drop column if exists repasse_id, drop column if exists origem_papel, drop column if exists estorno_de,
  drop column if exists estornado_em, drop column if exists grupo_id, drop column if exists criado_por,
  drop column if exists updated_at;

drop table if exists public.contas_financeiras;
