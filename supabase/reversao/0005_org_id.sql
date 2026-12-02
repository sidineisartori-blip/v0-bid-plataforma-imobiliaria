-- Reverte 0005 (remove so o que a 0005 criou; nenhum dado antigo e tocado).
do $$
declare t text;
begin
  foreach t in array array[
    'imoveis','solicitacoes','contratos','contrato_parcelas','contrato_encargos','contrato_reajustes',
    'venda_planos','repasses','lancamentos','chamados','vistorias','fichas_cadastrais','follow_ups',
    'notificacoes','negociacoes','hub_canais','bid_opcoes','assinaturas','pagamentos',
    'avaliacoes_cliente','corretor_strikes']
  loop
    execute format('drop trigger if exists %I on public.%I', 'trg_' || t || '_org', t);
    execute format('alter table public.%I drop column if exists org_id', t);
  end loop;
end $$;
drop trigger if exists trg_matches_orgs on public.matches;
alter table public.matches drop column if exists org_imovel_id, drop column if exists org_solicitacao_id;
drop trigger if exists trg_parcerias_orgs on public.parcerias;
alter table public.parcerias drop column if exists org_proponente_id, drop column if exists org_receptor_id;
drop function if exists privado.tg_org_responsavel();
drop function if exists privado.tg_orgs_match();
drop function if exists privado.tg_orgs_parceria();
drop function if exists privado.org_do_corretor(uuid);
drop function if exists privado.eh_membro_ativo(uuid, uuid);
revoke usage on schema privado from anon;
