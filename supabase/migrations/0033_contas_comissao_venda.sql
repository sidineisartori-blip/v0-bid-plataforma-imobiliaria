-- 0033 — Fase 4, Etapa 4: contas a pagar e receber, comissao paga no razao, parcelas de venda
-- (FASE-4-PLANO 1.4; D4, D8)
--
-- * Comissao paga -> razao (D4): comissao_pagar(id, data, conta) lanca a entrada do honorario
--   do lado da imobiliaria (valor_lado; honorarios_venda ou honorarios_locacao pelo anuncio)
--   e a saida da parte de cada corretor (comissoes_partes com corretor; categoria
--   comissao_corretor). A parte "Imobiliaria" fica como resultado. Publica comissao.paga.
--   comissao_marcar_paga(id) (0028) passa a chamar comissao_pagar com a data de hoje.
--   Pagar passa a ser so do dono ou do financeiro (quem lanca no caixa); antes o gestor podia.
--   Se o corretor da parte ja saiu da org, o lancamento fica com quem registrou (corretor_id e
--   obrigatorio e precisa ser membro ativo); o nome do corretor continua na descricao.
-- * comissao_desfazer_pagamento: estorna os lancamentos e a comissao volta a "conferida".
-- * Parcelas de venda (plano de venda, tipo <> aluguel): parcela_venda_receber / _desfazer
--   lancam no razao (honorarios_venda). Parcela de venda nao vira "paga" nem e apagada
--   depois de paga direto do navegador (politicas restritivas novas).
-- * Contas a pagar e receber: o "Todo mes" (12 previstos) ja existe (0030). Novo:
--   lancamento_cancelar_proximos (cancela este previsto e os seguintes da mesma serie).
-- So aditiva. Reversao: supabase/reversao/0033_contas_comissao_venda.sql

-- 1. Comissao paga -> razao ------------------------------------------------------------------
create function public.comissao_pagar(p_id uuid, p_data date default null, p_conta uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.comissoes; v_org uuid; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid;
  v_tipo text; v_titulo text; v_cat text; p record;
begin
  c := privado.comissao_para_usuario(p_id, true);
  v_org := privado.org_financeira(true);
  if c.org_id <> v_org then
    raise exception 'Somente o dono ou o financeiro marca a comissao como paga.' using errcode = '42501';
  end if;
  select * into c from public.comissoes where id = p_id for update;
  if c.status <> 'conferida' then raise exception 'Confira a comissao antes de marcar como paga.' using errcode = 'P0001'; end if;
  if c.valor_lado is null or c.valor_lado <= 0 then
    raise exception 'Informe o valor e o percentual antes de pagar.' using errcode = 'P0001';
  end if;
  v_data := coalesce(p_data, v_hoje);
  if v_data > v_hoje then raise exception 'A data do pagamento nao pode ser no futuro.' using errcode = 'P0001'; end if;
  v_conta := privado.conta_da_org(v_org, p_conta);
  perform privado.conferir_data_conta(v_conta, v_data);

  select lower(coalesce(i.tipo_negocio, '')), i.titulo into v_tipo, v_titulo from public.imoveis i where i.id = c.imovel_id;
  v_cat := case when v_tipo like '%loca%' or v_tipo like '%alug%' then 'honorarios_locacao' else 'honorarios_venda' end;
  v_titulo := coalesce(nullif(btrim(v_titulo), ''), 'negocio');

  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
    imovel_id, negociacao_id, comissao_id, origem_tabela, origem_id, origem_papel, criado_por
  ) values (
    case when privado.eh_membro_ativo(v_org, c.vendedor_id) then c.vendedor_id else auth.uid() end, v_org, v_conta, 'entrada', v_cat, left('Honorarios - ' || v_titulo, 200), c.valor_lado, 'realizado',
    v_data, v_data, date_trunc('month', v_data)::date, c.imovel_id, c.negociacao_id, c.id, 'comissoes', c.id, 'honorarios', auth.uid()
  );
  for p in
    select cp.id, cp.corretor_id, cp.papel, cp.valor, coalesce(nullif(btrim(co.nome), ''), co.full_name) as nome
      from public.comissoes_partes cp left join public.corretores co on co.id = cp.corretor_id
     where cp.comissao_id = c.id and cp.corretor_id is not null and cp.valor > 0
     order by cp.papel
  loop
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      imovel_id, negociacao_id, comissao_id, origem_tabela, origem_id, origem_papel, criado_por
    ) values (
      case when privado.eh_membro_ativo(v_org, p.corretor_id) then p.corretor_id else auth.uid() end, v_org, v_conta, 'saida', 'comissao_corretor',
      left('Comissao ' || p.papel || ' - ' || coalesce(nullif(btrim(p.nome), ''), 'corretor') || ' - ' || v_titulo, 200), p.valor, 'realizado',
      v_data, v_data, date_trunc('month', v_data)::date, c.imovel_id, c.negociacao_id, c.id, 'comissoes_partes', p.id, 'comissao', auth.uid()
    );
  end loop;

  update public.comissoes set
    status = 'paga',
    paga_em = case when v_data = v_hoje then now() else (v_data + time '12:00') at time zone 'America/Sao_Paulo' end,
    updated_at = now()
  where id = c.id;
  perform privado.publicar_evento('comissao.paga', 'comissao.paga:' || c.id || ':' || to_char(now(), 'YYYYMMDDHH24MISSMS'),
    c.org_id, 'comissoes', c.id, jsonb_build_object('valor_lado', c.valor_lado, 'data', v_data, 'por', auth.uid()));
end $$;

create or replace function public.comissao_marcar_paga(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.comissao_pagar(p_id, null, null);
end $$;

create function public.comissao_desfazer_pagamento(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.comissoes; v_org uuid; l public.lancamentos; v_hoje date := privado.hoje_sp();
begin
  c := privado.comissao_para_usuario(p_id, true);
  v_org := privado.org_financeira(true);
  if c.org_id <> v_org then
    raise exception 'Somente o dono ou o financeiro desfaz o pagamento.' using errcode = '42501';
  end if;
  select * into c from public.comissoes where id = p_id for update;
  if c.status <> 'paga' then raise exception 'So comissao paga pode ter o pagamento desfeito.' using errcode = 'P0001'; end if;
  for l in
    select * from public.lancamentos
     where comissao_id = c.id and org_id = v_org and status = 'realizado' and estorno_de is null and estornado_em is null
     for update
  loop
    update public.lancamentos set estornado_em = now(), origem_tabela = origem_tabela || ':estornado:' || l.id, updated_at = now() where id = l.id;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      imovel_id, negociacao_id, comissao_id, estorno_de, criado_por, origem_tabela
    ) values (
      case when privado.eh_membro_ativo(l.org_id, l.corretor_id) then l.corretor_id else auth.uid() end, l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (pagamento desfeito): ' || l.descricao, 200),
      l.valor, 'realizado', v_hoje, v_hoje, date_trunc('month', v_hoje)::date,
      l.imovel_id, l.negociacao_id, l.comissao_id, l.id, auth.uid(), 'estorno'
    );
  end loop;
  update public.comissoes set status = 'conferida', paga_em = null, updated_at = now() where id = c.id;
end $$;

-- 2. Parcelas de venda -------------------------------------------------------------------------
-- Pago so pelas funcoes; parcela paga nao se apaga pelo navegador (o plano de venda pode
-- continuar trocando as parcelas em aberto). Aluguel ja e todo restrito (0031).
create policy venda_parcela_paga_so_funcoes_ins on public.contrato_parcelas as restrictive for insert to authenticated
  with check (status <> 'pago');
create policy venda_parcela_paga_so_funcoes_upd on public.contrato_parcelas as restrictive for update to authenticated
  using (status <> 'pago') with check (status <> 'pago');
create policy venda_parcela_paga_so_funcoes_del on public.contrato_parcelas as restrictive for delete to authenticated
  using (status <> 'pago');

create function privado.parcela_venda_para_escrita(p_id uuid) returns public.contrato_parcelas
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into p from public.contrato_parcelas where id = p_id and org_id = v_org and tipo <> 'aluguel' for update;
  if not found then raise exception 'Parcela nao encontrada.' using errcode = 'P0001'; end if;
  return p;
end $$;
revoke execute on function privado.parcela_venda_para_escrita(uuid) from public, anon, authenticated;

create function public.parcela_venda_receber(
  p_id uuid, p_data date default null, p_forma text default 'pix', p_conta uuid default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; c public.contratos; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid; v_lanc uuid; v_rot text;
begin
  p := privado.parcela_venda_para_escrita(p_id);
  if p.status not in ('aberto', 'atrasado') then raise exception 'Esta parcela ja foi recebida.' using errcode = 'P0001'; end if;
  if p_forma not in ('pix', 'boleto', 'transferencia', 'dinheiro') then raise exception 'Escolha a forma de recebimento.' using errcode = 'P0001'; end if;
  v_data := coalesce(p_data, v_hoje);
  if v_data > v_hoje then raise exception 'A data do recebimento nao pode ser no futuro.' using errcode = 'P0001'; end if;
  select * into c from public.contratos where id = p.contrato_id;
  v_conta := privado.conta_da_org(p.org_id, p_conta);
  perform privado.conferir_data_conta(v_conta, v_data);
  v_rot := case p.tipo when 'entrada' then 'Entrada' when 'balao' then 'Parcela intermediaria'
           else 'Parcela' || coalesce(' ' || p.numero_parcela || coalesce('/' || p.total_parcelas, ''), '') end;
  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
    contrato_id, imovel_id, pessoa_id, parcela_id, origem_tabela, origem_id, origem_papel, criado_por
  ) values (
    case when privado.eh_membro_ativo(p.org_id, c.corretor_id) then c.corretor_id else auth.uid() end, p.org_id, v_conta, 'entrada', 'honorarios_venda', left(v_rot || ' - ' || c.cliente_nome, 200), p.valor, 'realizado',
    v_data, v_data, coalesce(p.competencia, date_trunc('month', v_data)::date), c.id, c.imovel_id, c.pessoa_id, p.id,
    'contrato_parcelas', p.id, 'parcela_venda', auth.uid()
  ) returning id into v_lanc;
  update public.contrato_parcelas set
    status = 'pago', data_pagamento = v_data, valor_pago = p.valor, forma_recebimento = p_forma, recebido_por = auth.uid(),
    lancamento_id = v_lanc, updated_at = now()
  where id = p.id;
  perform privado.publicar_evento('pagamento.recebido', 'pagamento.recebido:' || v_lanc, p.org_id, 'contrato_parcelas', p.id,
    jsonb_build_object('contrato_id', c.id, 'corretor_id', c.corretor_id, 'cliente', c.cliente_nome,
                       'valor', p.valor, 'data', v_data, 'competencia', p.competencia));
end $$;

create function public.parcela_venda_desfazer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; l public.lancamentos; v_hoje date := privado.hoje_sp();
begin
  p := privado.parcela_venda_para_escrita(p_id);
  if p.status <> 'pago' then raise exception 'So um recebimento registrado pode ser desfeito.' using errcode = 'P0001'; end if;
  select * into l from public.lancamentos where id = p.lancamento_id for update;
  if found and l.status = 'realizado' and l.estornado_em is null and l.estorno_de is null then
    update public.lancamentos set estornado_em = now(), origem_tabela = origem_tabela || ':estornado:' || l.id, updated_at = now() where id = l.id;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, estorno_de, criado_por, origem_tabela
    ) values (
      case when privado.eh_membro_ativo(l.org_id, l.corretor_id) then l.corretor_id else auth.uid() end, l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (recebimento desfeito): ' || l.descricao, 200),
      l.valor, 'realizado', v_hoje, v_hoje, date_trunc('month', v_hoje)::date,
      l.contrato_id, l.imovel_id, l.pessoa_id, l.parcela_id, l.id, auth.uid(), 'estorno'
    );
  end if;
  update public.contrato_parcelas set
    status = 'aberto', data_pagamento = null, valor_pago = null, forma_recebimento = null, recebido_por = null,
    lancamento_id = null, updated_at = now()
  where id = p.id;
end $$;

-- 3. Contas a pagar e receber: cancelar a serie "Todo mes" daqui para frente -----------------
create function public.lancamento_cancelar_proximos(p_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; n int;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.origem_tabela is distinct from 'manual' then
    raise exception 'Este lancamento e de uma cobranca, repasse ou despesa. Use a tela de origem.' using errcode = 'P0001';
  end if;
  if l.status <> 'previsto' then raise exception 'So um lancamento previsto pode ser cancelado.' using errcode = 'P0001'; end if;
  if l.grupo_id is null then
    update public.lancamentos set status = 'cancelado', updated_at = now() where id = l.id;
    return 1;
  end if;
  update public.lancamentos set status = 'cancelado', updated_at = now()
   where org_id = l.org_id and grupo_id = l.grupo_id and status = 'previsto' and origem_tabela = 'manual'
     and vencimento >= l.vencimento;
  get diagnostics n = row_count;
  return n;
end $$;

-- 4. Permissoes ---------------------------------------------------------------------------------
revoke execute on function public.comissao_pagar(uuid, date, uuid) from public, anon;
revoke execute on function public.comissao_desfazer_pagamento(uuid) from public, anon;
revoke execute on function public.parcela_venda_receber(uuid, date, text, uuid) from public, anon;
revoke execute on function public.parcela_venda_desfazer(uuid) from public, anon;
revoke execute on function public.lancamento_cancelar_proximos(uuid) from public, anon;
grant execute on function public.comissao_pagar(uuid, date, uuid) to authenticated;
grant execute on function public.comissao_desfazer_pagamento(uuid) to authenticated;
grant execute on function public.parcela_venda_receber(uuid, date, text, uuid) to authenticated;
grant execute on function public.parcela_venda_desfazer(uuid) to authenticated;
grant execute on function public.lancamento_cancelar_proximos(uuid) to authenticated;
