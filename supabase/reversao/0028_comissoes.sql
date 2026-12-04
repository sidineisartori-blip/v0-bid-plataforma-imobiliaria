-- Reversao da 0028. ATENCAO: comissoes conferidas/pagas sao registro financeiro;
-- so apagar se nao houver nenhuma (ou depois de exportar o conteudo).
do $$
begin
  if exists (select 1 from public.comissoes) then
    raise exception 'Ha comissoes registradas: exporte antes de reverter.';
  end if;
  drop function if exists public.comissao_definir_regra(text, numeric, numeric, numeric);
  drop function if exists public.comissao_cancelar(uuid);
  drop function if exists public.comissao_marcar_paga(uuid);
  drop function if exists public.comissao_conferir(uuid);
  drop function if exists public.comissao_informar(uuid, text, numeric, numeric);
  drop function if exists privado.comissao_para_usuario(uuid, boolean);
  drop function if exists public.comissao_gerar(uuid);
  drop function if exists privado.comissao_recalcular(uuid);
  drop function if exists privado.regra_comissao(uuid);
  drop function if exists privado.pct_de_texto(text);
  drop table public.comissoes_partes;
  drop table public.comissoes;
  drop table public.regras_comissao;
end $$;
