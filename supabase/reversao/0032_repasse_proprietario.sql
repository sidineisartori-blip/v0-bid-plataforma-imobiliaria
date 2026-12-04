-- Reversao da 0032 (repasse ao proprietario). Recusa se ja houver repasse ou despesa do
-- proprietario com registro no razao (exportar e decidir com o usuario antes).
do $$
begin
  if exists (select 1 from public.repasses where parcela_id is not null or lancamento_id is not null)
     or exists (select 1 from public.despesas_proprietario) then
    raise exception 'Ha repasses ou despesas do proprietario registrados: reversao recusada (exportar e decidir antes).';
  end if;
end $$;

-- Funcoes substituidas voltam ao texto anterior
-- cobranca_receber e cobranca_desfazer: texto da 0031
create or replace function public.cobranca_receber(
  p_id uuid, p_data date default null, p_forma text default 'pix', p_valor numeric default null, p_conta uuid default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p public.contrato_parcelas; c public.contratos; v_hoje date := privado.hoje_sp(); v_data date; v_conta uuid;
  v_dias int; v_multa numeric; v_juros numeric; v_total numeric; v_receb numeric; v_desc numeric; v_enc numeric; v_princ numeric;
  v_lanc uuid;
begin
  p := privado.cobranca_para_escrita(p_id);
  if p.status not in ('aberto', 'atrasado') then raise exception 'Esta cobranca ja foi recebida ou isentada.' using errcode = 'P0001'; end if;
  if p_forma not in ('pix', 'boleto', 'transferencia', 'dinheiro') then raise exception 'Escolha a forma de recebimento.' using errcode = 'P0001'; end if;
  v_data := coalesce(p_data, v_hoje);
  if v_data > v_hoje then raise exception 'A data do recebimento nao pode ser no futuro.' using errcode = 'P0001'; end if;
  select * into c from public.contratos where id = p.contrato_id;
  v_conta := privado.conta_da_org(p.org_id, p_conta);
  perform privado.conferir_data_conta(v_conta, v_data);

  v_dias := greatest(0, v_data - p.data_vencimento);
  v_multa := case when v_dias > 0 then round(p.valor * c.multa_pct / 100, 2) else 0 end;
  v_juros := case when v_dias > 0 then round(p.valor * (c.juros_mes_pct / 100 / 30) * v_dias, 2) else 0 end;
  v_total := p.valor + v_multa + v_juros;
  v_receb := coalesce(round(p_valor, 2), v_total);
  if v_receb <= 0 or v_receb > v_total then
    raise exception 'O valor recebido deve ser maior que zero e no maximo %.', to_char(v_total, 'FM999G999G990D00') using errcode = 'P0001';
  end if;
  -- Desconto (recebeu menos) abate primeiro os encargos, depois o aluguel
  v_desc := v_total - v_receb;
  v_enc := greatest(0, v_multa + v_juros - v_desc);
  v_princ := v_receb - v_enc;
  if v_princ <= 0 then raise exception 'O valor recebido nao cobre o aluguel.' using errcode = 'P0001'; end if;

  -- Aluguel: o previsto vira realizado (ou nasce realizado, se faltar)
  update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, valor = v_princ,
         conta_id = v_conta, updated_at = now()
   where id = p.lancamento_id and status = 'previsto'
  returning id into v_lanc;
  if v_lanc is null then
    v_lanc := privado.previsto_da_cobranca(p.id);
    update public.lancamentos set status = 'realizado', realizado_em = v_data, data = v_data, valor = v_princ,
           conta_id = v_conta, updated_at = now() where id = v_lanc;
  end if;
  -- Multa e juros: lancamento proprio (D2: vao para o proprietario no repasse da Etapa 3)
  if v_enc > 0 then
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, origem_tabela, origem_id, origem_papel, criado_por
    ) values (
      c.corretor_id, p.org_id, v_conta, 'entrada', 'multa_juros',
      left('Multa e juros ' || to_char(p.competencia, 'MM/YYYY') || ' - ' || c.cliente_nome, 200), v_enc, 'realizado',
      v_data, v_data, p.competencia, c.id, c.imovel_id, c.pessoa_id, p.id, 'contrato_parcelas_encargos', p.id, 'encargos', auth.uid()
    );
  end if;

  update public.contrato_parcelas set
    status = 'pago', data_pagamento = v_data, valor_pago = v_receb, valor_multa = v_multa, valor_juros = v_juros,
    valor_desconto = v_desc, valor_principal = p.valor, forma_recebimento = p_forma, recebido_por = auth.uid(),
    lancamento_id = v_lanc, updated_at = now()
  where id = p.id;

  perform privado.publicar_evento('pagamento.recebido', 'pagamento.recebido:' || v_lanc, p.org_id, 'contrato_parcelas', p.id,
    jsonb_build_object('contrato_id', c.id, 'corretor_id', c.corretor_id, 'cliente', c.cliente_nome,
                       'valor', v_receb, 'data', v_data, 'competencia', p.competencia));
  return jsonb_build_object('dias', v_dias, 'multa', v_multa, 'juros', v_juros, 'total', v_total,
                            'recebido', v_receb, 'desconto', v_desc);
end $$;


create or replace function public.cobranca_desfazer(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; l public.lancamentos; v_hoje date := privado.hoje_sp();
begin
  p := privado.cobranca_para_escrita(p_id);
  if p.status <> 'pago' then raise exception 'So um recebimento registrado pode ser desfeito.' using errcode = 'P0001'; end if;
  for l in
    select * from public.lancamentos
     where parcela_id = p.id and origem_tabela in ('contrato_parcelas', 'contrato_parcelas_encargos') and status = 'realizado'
       and estorno_de is null and estornado_em is null
     for update
  loop
    -- O indice antigo lancamentos_origem_uniq (origem_tabela, origem_id) nao ignora estornados:
    -- a origem do estornado ganha o sufixo ':estornado:<id>' para a cobranca poder ser recebida (e desfeita) de novo.
    update public.lancamentos set estornado_em = now(), origem_tabela = origem_tabela || ':estornado:' || l.id, updated_at = now() where id = l.id;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
      contrato_id, imovel_id, pessoa_id, parcela_id, estorno_de, criado_por, origem_tabela
    ) values (
      l.corretor_id, l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (recebimento desfeito): ' || l.descricao, 200),
      l.valor, 'realizado', v_hoje, v_hoje, date_trunc('month', v_hoje)::date,
      l.contrato_id, l.imovel_id, l.pessoa_id, l.parcela_id, l.id, auth.uid(), 'estorno'
    );
  end loop;
  update public.contrato_parcelas set
    status = case when data_vencimento < v_hoje then 'atrasado' else 'aberto' end,
    data_pagamento = null, valor_pago = null, valor_multa = 0, valor_juros = 0, valor_desconto = 0,
    forma_recebimento = null, recebido_por = null, lancamento_id = null, updated_at = now()
  where id = p.id;
  perform privado.previsto_da_cobranca(p.id);
end $$;


-- lancamento_realizar: texto da 0030b
create or replace function public.lancamento_realizar(p_id uuid, p_data date default null, p_valor numeric default null, p_conta uuid default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; v_data date; v_conta uuid;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.status <> 'previsto' then raise exception 'So um lancamento previsto pode ser marcado como pago ou recebido.' using errcode = 'P0001'; end if;
  if p_valor is not null and (p_valor <= 0 or p_valor > 100000000) then
    raise exception 'Informe um valor maior que zero.' using errcode = 'P0001';
  end if;
  v_data := coalesce(p_data, current_date);
  v_conta := privado.conta_da_org(l.org_id, coalesce(p_conta, l.conta_id));
  perform privado.conferir_data_conta(v_conta, v_data);
  update public.lancamentos set
    status = 'realizado', realizado_em = v_data, data = v_data,
    valor = coalesce(round(p_valor, 2), valor),
    conta_id = v_conta,
    updated_at = now()
  where id = p_id;
end $$;


-- lancamento_cancelar: texto da 0030
create or replace function public.lancamento_cancelar(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.status <> 'previsto' then
    raise exception 'So um lancamento previsto pode ser cancelado. Um lancamento realizado se corrige com estorno.' using errcode = 'P0001';
  end if;
  update public.lancamentos set status = 'cancelado', updated_at = now() where id = p_id;
end $$;


-- Funcoes novas
drop function if exists public.despesa_proprietario_cancelar(uuid);
drop function if exists public.despesa_proprietario_lancar(uuid, text, numeric, date, text, uuid);
drop function if exists public.repasse_desfazer(uuid);
drop function if exists public.repasse_realizar(uuid, date, uuid);
drop function if exists privado.repasse_para_escrita(uuid);
drop function if exists privado.repasse_ligar_despesas(uuid);
drop function if exists privado.repasse_recalcular(uuid);
drop function if exists privado.lancamento_cancelar_origem(uuid);
drop function if exists privado.previsto_do_repasse(uuid);

-- Estruturas novas
drop table if exists public.despesas_proprietario;
drop index if exists public.contratos_proprietario_token;
alter table public.contratos drop column if exists proprietario_token;
drop policy if exists repasses_inserir_so_funcoes on public.repasses;
drop policy if exists repasses_alterar_so_funcoes on public.repasses;
drop policy if exists repasses_apagar_so_funcoes on public.repasses;
drop index if exists public.repasses_parcela_unica;
drop index if exists public.repasses_contrato_status;
comment on column public.repasses.valor_aluguel is null;
alter table public.repasses
  drop column if exists parcela_id,
  drop column if exists taxa_pct,
  drop column if exists encargos,
  drop column if exists recebido_em,
  drop column if exists previsto_para,
  drop column if exists lancamento_id,
  drop column if exists realizado_por;
