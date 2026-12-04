-- 0030b — ajuste da 0030 (livro-razao): data do saldo inicial.
-- O saldo da conta so conta lancamentos a partir de saldo_inicial_em. Na 0030 a
-- "Conta principal" nascia com a data de hoje; um lancamento com data "Ontem"
-- sumiria do saldo sem aviso. Agora:
-- * conta com saldo inicial 0 comeca em 2000-01-01 (nada fica de fora);
-- * lancar/realizar com data anterior ao saldo inicial da conta e recusado com mensagem.
-- So aditiva (create or replace + update de datas em contas com saldo 0, sem lancamentos).
-- Reversao: supabase/reversao/0030b_livro_razao_datas.sql

update public.contas_financeiras set saldo_inicial_em = date '2000-01-01', updated_at = now()
 where saldo_inicial = 0 and saldo_inicial_em > date '2000-01-01';

create function privado.conferir_data_conta(p_conta uuid, p_data date) returns void
language plpgsql stable security definer set search_path = '' as $$
declare v_ini date;
begin
  select saldo_inicial_em into v_ini from public.contas_financeiras where id = p_conta;
  if v_ini is not null and p_data < v_ini then
    raise exception 'A data e anterior ao saldo inicial da conta (%).', to_char(v_ini, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
end $$;
revoke execute on function privado.conferir_data_conta(uuid, date) from public, anon, authenticated;

create or replace function privado.conta_principal(p_org uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from public.contas_financeiras where org_id = p_org and principal;
  if v_id is null then
    insert into public.contas_financeiras (org_id, nome, tipo, principal, saldo_inicial_em)
    values (p_org, 'Conta principal', 'banco', true, date '2000-01-01')
    on conflict do nothing returning id into v_id;
    if v_id is null then select id into v_id from public.contas_financeiras where org_id = p_org and principal; end if;
  end if;
  return v_id;
end $$;

create or replace function public.lancamento_criar(
  p_tipo text, p_categoria text, p_descricao text, p_valor numeric, p_data date,
  p_realizado boolean default true, p_conta uuid default null, p_recorrencia text default 'unica',
  p_contrato uuid default null, p_pessoa uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_conta uuid; v_desc text; v_grupo uuid; v_n int; v_id uuid; v_primeiro uuid; v_venc date; i int;
begin
  v_org := privado.org_financeira(true);
  if p_tipo not in ('entrada', 'saida') then raise exception 'Escolha entrada ou saida.' using errcode = 'P0001'; end if;
  if p_valor is null or p_valor <= 0 or p_valor > 100000000 then
    raise exception 'Informe um valor maior que zero.' using errcode = 'P0001';
  end if;
  if p_data is null then raise exception 'Informe a data.' using errcode = 'P0001'; end if;
  if p_recorrencia not in ('unica', 'mensal') then raise exception 'Recorrencia invalida.' using errcode = 'P0001'; end if;
  v_conta := privado.conta_da_org(v_org, p_conta);
  if p_realizado then perform privado.conferir_data_conta(v_conta, p_data); end if;
  if p_contrato is not null and not exists (select 1 from public.contratos where id = p_contrato and org_id = v_org) then
    raise exception 'Contrato nao encontrado.' using errcode = 'P0001';
  end if;
  if p_pessoa is not null and not exists (select 1 from public.pessoas where id = p_pessoa and org_id = v_org) then
    raise exception 'Pessoa nao encontrada.' using errcode = 'P0001';
  end if;
  v_desc := left(coalesce(nullif(btrim(p_descricao), ''), 'Lancamento'), 200);
  v_n := case when p_recorrencia = 'mensal' then 12 else 1 end;
  v_grupo := case when v_n > 1 then gen_random_uuid() end;

  for i in 0 .. v_n - 1 loop
    v_venc := (p_data + make_interval(months => i))::date;
    insert into public.lancamentos (
      corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, vencimento, realizado_em,
      competencia, contrato_id, pessoa_id, grupo_id, criado_por, origem_tabela
    ) values (
      auth.uid(), v_org, v_conta, p_tipo, p_categoria, v_desc, round(p_valor, 2),
      case when p_realizado and i = 0 then 'realizado' else 'previsto' end,
      v_venc, v_venc, case when p_realizado and i = 0 then v_venc end,
      date_trunc('month', v_venc)::date, p_contrato, p_pessoa, v_grupo, auth.uid(), 'manual'
    ) returning id into v_id;
    if i = 0 then v_primeiro := v_id; end if;
  end loop;
  return v_primeiro;
end $$;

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

create or replace function public.conta_salvar(
  p_id uuid, p_nome text, p_tipo text default 'banco', p_saldo_inicial numeric default 0,
  p_saldo_inicial_em date default null, p_ativa boolean default true
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_id uuid; v_principal boolean;
begin
  v_org := privado.org_financeira(true);
  if p_tipo not in ('banco', 'caixa') then raise exception 'Escolha banco ou caixa.' using errcode = 'P0001'; end if;
  if p_nome is null or length(btrim(p_nome)) not between 1 and 60 then
    raise exception 'De um nome para a conta (ate 60 letras).' using errcode = 'P0001';
  end if;
  if p_saldo_inicial is null or abs(p_saldo_inicial) > 100000000 then
    raise exception 'Saldo inicial invalido.' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into public.contas_financeiras (org_id, nome, tipo, saldo_inicial, saldo_inicial_em)
    values (v_org, btrim(p_nome), p_tipo, round(p_saldo_inicial, 2),
            coalesce(p_saldo_inicial_em, case when p_saldo_inicial = 0 then date '2000-01-01' else current_date end))
    returning id into v_id;
    return v_id;
  end if;
  select principal into v_principal from public.contas_financeiras where id = p_id and org_id = v_org;
  if not found then raise exception 'Conta nao encontrada.' using errcode = 'P0001'; end if;
  if v_principal and not p_ativa then raise exception 'A conta principal nao pode ser desativada.' using errcode = 'P0001'; end if;
  update public.contas_financeiras set
    nome = btrim(p_nome), tipo = p_tipo, saldo_inicial = round(p_saldo_inicial, 2),
    saldo_inicial_em = coalesce(p_saldo_inicial_em, saldo_inicial_em), ativa = p_ativa, updated_at = now()
  where id = p_id;
  return p_id;
end $$;
