-- Reversao da 0033_contas_comissao_venda
-- Recusa se ja houver dinheiro registrado pelas funcoes novas (lancamentos de comissao ou de parcela de venda).
-- Nesse caso, desfaca os pagamentos/recebimentos pela tela antes de reverter.
do $$
begin
  if exists (select 1 from public.lancamentos where comissao_id is not null) then
    raise exception 'Ha lancamentos de comissao no razao. Desfaca os pagamentos antes de reverter.';
  end if;
  if exists (select 1 from public.lancamentos where origem_papel = 'parcela_venda') then
    raise exception 'Ha recebimentos de parcela de venda no razao. Desfaca antes de reverter.';
  end if;
end $$;

-- comissao_marcar_paga volta ao texto da 0028 (so marca o status)
create or replace function public.comissao_marcar_paga(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes;
begin
  c := privado.comissao_para_usuario(p_id, true);
  if c.status <> 'conferida' then raise exception 'Confira a comissao antes de marcar como paga.' using errcode = 'P0001'; end if;
  update public.comissoes set status = 'paga', paga_em = now(), updated_at = now() where id = p_id;
end $$;

drop function if exists public.lancamento_cancelar_proximos(uuid);
drop function if exists public.parcela_venda_desfazer(uuid);
drop function if exists public.parcela_venda_receber(uuid, date, text, uuid);
drop function if exists privado.parcela_venda_para_escrita(uuid);
drop function if exists public.comissao_desfazer_pagamento(uuid);
drop function if exists public.comissao_pagar(uuid, date, uuid);

drop policy if exists venda_parcela_paga_so_funcoes_ins on public.contrato_parcelas;
drop policy if exists venda_parcela_paga_so_funcoes_upd on public.contrato_parcelas;
drop policy if exists venda_parcela_paga_so_funcoes_del on public.contrato_parcelas;
