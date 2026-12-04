-- 0031 — Fase 4, Etapa 2: cobranca de aluguel automatica (FASE-4-PLANO 1.2; D1, D2, D3, D8)
--
-- * contratos ganha os parametros financeiros da locacao, com os padroes aprovados:
--   taxa de administracao 10% (D1), multa 2% + juros 1% a.m. pro rata (D2),
--   repasse 5 dias depois do recebimento (D3) e o primeiro vencimento (opcional:
--   sem ele, o dia de vencimento do mes seguinte ao inicio).
-- * privado.gerar_cobrancas: cada locacao ATIVA ganha a cobranca de cada mes
--   (contrato_parcelas tipo 'aluguel') ate a data pedida, sem duplicar
--   (indice unico contrato+competencia), e cada cobranca nasce com o lancamento
--   PREVISTO de entrada no livro-razao (0030). Nao gera meses anteriores ao mes atual.
-- * Gatilho em contratos: ativar a locacao gera na hora; mudar o aluguel atualiza
--   as cobrancas em aberto a vencer; encerrar/cancelar isenta as que venceriam depois.
-- * Job diario bid-cobrancas (06:00 em Sao Paulo): gera ate 35 dias a frente, marca
--   atrasado e publica cobranca.vencendo (3 dias antes) e cobranca.atrasada.
-- * Funcoes da tela (dono e financeiro): cobranca_receber (multa e juros iguais a
--   lib/financeiro/encargos.ts; valor menor que o devido = desconto, primeiro sobre os
--   encargos), cobranca_isentar (motivo em botoes) e cobranca_desfazer (estorno).
-- * D8: cobranca de aluguel so muda pelas funcoes (politicas restrictive por tipo;
--   as parcelas de venda seguem como estao ate a Etapa 4).
-- * lancamento_estornar (0030) passa a estornar so lancamento manual: o que veio de uma
--   cobranca se corrige na cobranca ("Desfazer recebimento"), para razao e cobranca nao divergirem.
-- So aditiva. Reversao: supabase/reversao/0031_cobranca_aluguel.sql

-- 1. Parametros do contrato ---------------------------------------------------------------
alter table public.contratos
  add column taxa_administracao_pct numeric(5,2) not null default 10 check (taxa_administracao_pct between 0 and 50),
  add column multa_pct              numeric(5,2) not null default 2  check (multa_pct between 0 and 20),
  add column juros_mes_pct          numeric(5,2) not null default 1  check (juros_mes_pct between 0 and 10),
  add column repasse_dias           integer      not null default 5  check (repasse_dias between 0 and 30),
  add column primeiro_vencimento    date;

-- 2. Cobranca: forma, isencao, vinculo com o razao ----------------------------------------
alter table public.contrato_parcelas
  add column forma_recebimento text check (forma_recebimento in ('pix', 'boleto', 'transferencia', 'dinheiro')),
  add column isencao_motivo    text check (isencao_motivo in ('acordo', 'carencia', 'erro', 'pago_fora', 'contrato_encerrado')),
  add column recebido_por      uuid references public.corretores(id) on delete set null,
  add column lancamento_id     uuid references public.lancamentos(id) on delete set null,
  add column updated_at        timestamptz not null default now();

create unique index contrato_parcelas_aluguel_unico on public.contrato_parcelas (contrato_id, competencia) where tipo = 'aluguel';
create index contrato_parcelas_venc on public.contrato_parcelas (status, data_vencimento) where tipo = 'aluguel';

-- 3. D8: cobranca de aluguel so pelas funcoes ----------------------------------------------
create policy aluguel_inserir_so_funcoes on public.contrato_parcelas as restrictive for insert to authenticated
  with check (tipo <> 'aluguel');
create policy aluguel_alterar_so_funcoes on public.contrato_parcelas as restrictive for update to authenticated
  using (tipo <> 'aluguel') with check (tipo <> 'aluguel');
create policy aluguel_apagar_so_funcoes on public.contrato_parcelas as restrictive for delete to authenticated
  using (tipo <> 'aluguel');

-- 4. Auxiliares -----------------------------------------------------------------------------
create function privado.hoje_sp() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
revoke execute on function privado.hoje_sp() from public, anon, authenticated;

-- Dia p_dia do mes de p_mes; dia 31 em fevereiro vira o ultimo dia.
create function privado.vencimento_no_mes(p_mes date, p_dia integer) returns date
language sql immutable set search_path = '' as $$
  select make_date(extract(year from p_mes)::int, extract(month from p_mes)::int,
    least(p_dia, extract(day from (date_trunc('month', p_mes) + interval '1 month - 1 day'))::int))
$$;
revoke execute on function privado.vencimento_no_mes(date, integer) from public, anon, authenticated;

-- Lancamento previsto de uma cobranca (sem papel: chamada so por funcoes deste arquivo).
create function privado.previsto_da_cobranca(p_parcela uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; c public.contratos; v_id uuid;
begin
  select * into p from public.contrato_parcelas where id = p_parcela;
  select * into c from public.contratos where id = p.contrato_id;
  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, vencimento, competencia,
    contrato_id, imovel_id, pessoa_id, parcela_id, origem_tabela, origem_id, origem_papel
  ) values (
    c.corretor_id, p.org_id, privado.conta_principal(p.org_id), 'entrada', 'aluguel_recebido',
    left('Aluguel ' || to_char(p.competencia, 'MM/YYYY') || ' - ' || c.cliente_nome, 200), p.valor, 'previsto',
    p.data_vencimento, p.data_vencimento, p.competencia, c.id, c.imovel_id, c.pessoa_id, p.id,
    'contrato_parcelas', p.id, 'aluguel'
  ) returning id into v_id;
  update public.contrato_parcelas set lancamento_id = v_id, updated_at = now() where id = p.id;
  return v_id;
end $$;
revoke execute on function privado.previsto_da_cobranca(uuid) from public, anon, authenticated;

-- 5. Geracao --------------------------------------------------------------------------------
create function privado.gerar_cobrancas(p_ate date, p_contrato uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  c public.contratos; v_hoje date := privado.hoje_sp(); v_ini date; v_mes date; v_venc date; v_id uuid; n int := 0;
begin
  for c in
    select * from public.contratos
     where tipo = 'locacao' and status = 'ativo' and coalesce(valor_aluguel, 0) > 0
       and dia_vencimento is not null and data_inicio is not null and org_id is not null
       and (p_contrato is null or id = p_contrato)
  loop
    v_ini := coalesce(c.primeiro_vencimento,
      privado.vencimento_no_mes((date_trunc('month', c.data_inicio) + interval '1 month')::date, c.dia_vencimento));
    -- Nada antes do mes atual (sem historico de atrasos ficticios)
    v_mes := greatest(date_trunc('month', v_ini), date_trunc('month', v_hoje))::date;
    loop
      v_venc := case when v_mes = date_trunc('month', v_ini)::date then v_ini
                     else privado.vencimento_no_mes(v_mes, c.dia_vencimento) end;
      exit when v_venc > p_ate or (c.data_fim is not null and v_venc > c.data_fim);
      v_id := null;
      insert into public.contrato_parcelas (contrato_id, corretor_id, org_id, competencia, data_vencimento, valor, valor_principal, status, tipo)
      values (c.id, c.corretor_id, c.org_id, v_mes, v_venc, c.valor_aluguel, c.valor_aluguel,
              case when v_venc < v_hoje then 'atrasado' else 'aberto' end, 'aluguel')
      on conflict (contrato_id, competencia) where tipo = 'aluguel' do nothing
      returning id into v_id;
      if v_id is not null then
        perform privado.previsto_da_cobranca(v_id);
        n := n + 1;
      end if;
      v_mes := (v_mes + interval '1 month')::date;
    end loop;
  end loop;
  return n;
end $$;
revoke execute on function privado.gerar_cobrancas(date, uuid) from public, anon, authenticated;

-- 6. Gatilho em contratos -------------------------------------------------------------------
create function privado.tg_contrato_cobrancas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_hoje date := privado.hoje_sp();
begin
  if new.tipo <> 'locacao' then return null; end if;
  -- Aluguel mudou: cobrancas em aberto que ainda vao vencer passam a ter o valor novo
  if tg_op = 'UPDATE' and new.valor_aluguel is distinct from old.valor_aluguel and coalesce(new.valor_aluguel, 0) > 0 then
    update public.lancamentos l set valor = new.valor_aluguel, updated_at = now()
      from public.contrato_parcelas p
     where p.contrato_id = new.id and p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento >= v_hoje
       and l.id = p.lancamento_id and l.status = 'previsto';
    update public.contrato_parcelas set valor = new.valor_aluguel, valor_principal = new.valor_aluguel, updated_at = now()
     where contrato_id = new.id and tipo = 'aluguel' and status = 'aberto' and data_vencimento >= v_hoje;
  end if;
  -- Encerrado ou cancelado: o que venceria depois de hoje deixa de ser cobrado
  if tg_op = 'UPDATE' and old.status = 'ativo' and new.status in ('encerrado', 'cancelado') then
    update public.lancamentos l set status = 'cancelado', updated_at = now()
      from public.contrato_parcelas p
     where p.contrato_id = new.id and p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento > v_hoje
       and l.id = p.lancamento_id and l.status = 'previsto';
    update public.contrato_parcelas set status = 'isento', isencao_motivo = 'contrato_encerrado', updated_at = now()
     where contrato_id = new.id and tipo = 'aluguel' and status = 'aberto' and data_vencimento > v_hoje;
  end if;
  if new.status = 'ativo' then
    perform privado.gerar_cobrancas(v_hoje + 35, new.id);
  end if;
  return null;
end $$;
revoke execute on function privado.tg_contrato_cobrancas() from public, anon, authenticated;

create trigger trg_contratos_cobrancas
  after insert or update of status, valor_aluguel, dia_vencimento, data_inicio, data_fim, primeiro_vencimento, tipo
  on public.contratos for each row execute function privado.tg_contrato_cobrancas();

-- 7. Job diario ------------------------------------------------------------------------------
create function privado.job_cobrancas() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_hoje date := privado.hoje_sp(); r record; n int;
begin
  n := privado.gerar_cobrancas(v_hoje + 35);
  for r in
    update public.contrato_parcelas p set status = 'atrasado', updated_at = now()
      from public.contratos c
     where c.id = p.contrato_id and p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento < v_hoje
    returning p.id, p.org_id, p.contrato_id, p.valor, p.data_vencimento, c.corretor_id, c.cliente_nome
  loop
    perform privado.publicar_evento('cobranca.atrasada', 'cobranca.atrasada:' || r.id, r.org_id, 'contrato_parcelas', r.id,
      jsonb_build_object('contrato_id', r.contrato_id, 'corretor_id', r.corretor_id, 'cliente', r.cliente_nome,
                         'valor', r.valor, 'vencimento', r.data_vencimento));
  end loop;
  for r in
    select p.id, p.org_id, p.contrato_id, p.valor, p.data_vencimento, c.corretor_id, c.cliente_nome
      from public.contrato_parcelas p join public.contratos c on c.id = p.contrato_id
     where p.tipo = 'aluguel' and p.status = 'aberto' and p.data_vencimento = v_hoje + 3
  loop
    perform privado.publicar_evento('cobranca.vencendo', 'cobranca.vencendo:' || r.id, r.org_id, 'contrato_parcelas', r.id,
      jsonb_build_object('contrato_id', r.contrato_id, 'corretor_id', r.corretor_id, 'cliente', r.cliente_nome,
                         'valor', r.valor, 'vencimento', r.data_vencimento));
  end loop;
  return n;
end $$;
revoke execute on function privado.job_cobrancas() from public, anon, authenticated;

select cron.schedule('bid-cobrancas', '0 9 * * *', $$select privado.job_cobrancas()$$);

-- 8. Funcoes da tela ---------------------------------------------------------------------------
-- Cobranca da organizacao de quem chama, travada para escrita (dono/financeiro).
create function privado.cobranca_para_escrita(p_id uuid) returns public.contrato_parcelas
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas; v_org uuid;
begin
  v_org := privado.org_financeira(true);
  select * into p from public.contrato_parcelas where id = p_id and org_id = v_org and tipo = 'aluguel' for update;
  if not found then raise exception 'Cobranca nao encontrada.' using errcode = 'P0001'; end if;
  return p;
end $$;
revoke execute on function privado.cobranca_para_escrita(uuid) from public, anon, authenticated;

-- Recebimento: multa (uma vez) + juros pro rata (mes de 30 dias), como lib/financeiro/encargos.ts.
create function public.cobranca_receber(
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

-- Isentar (motivo em botoes). O previsto do razao e cancelado.
create function public.cobranca_isentar(p_id uuid, p_motivo text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.contrato_parcelas;
begin
  p := privado.cobranca_para_escrita(p_id);
  if p.status not in ('aberto', 'atrasado') then raise exception 'So uma cobranca em aberto pode ser isentada.' using errcode = 'P0001'; end if;
  if p_motivo not in ('acordo', 'carencia', 'erro', 'pago_fora') then raise exception 'Escolha o motivo.' using errcode = 'P0001'; end if;
  update public.lancamentos set status = 'cancelado', updated_at = now() where id = p.lancamento_id and status = 'previsto';
  update public.contrato_parcelas set status = 'isento', isencao_motivo = p_motivo, updated_at = now() where id = p.id;
end $$;

-- Desfazer recebimento: estorna o que entrou no razao e a cobranca volta a ficar em aberto.
create function public.cobranca_desfazer(p_id uuid) returns void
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

-- Estorno pelo Extrato: so lancamento manual (create or replace mantem as permissoes)
create or replace function public.lancamento_estornar(p_id uuid, p_motivo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare l public.lancamentos; v_id uuid; v_motivo text;
begin
  l := privado.lancamento_para_escrita(p_id);
  if l.estorno_de is not null then raise exception 'Um estorno nao pode ser estornado.' using errcode = 'P0001'; end if;
  if l.origem_tabela is distinct from 'manual' then
    raise exception 'Este lancamento veio de uma cobranca. Corrija pela tela de origem (Desfazer recebimento).' using errcode = 'P0001';
  end if;
  if l.status <> 'realizado' then raise exception 'So um lancamento realizado pode ser estornado.' using errcode = 'P0001'; end if;
  if l.estornado_em is not null then raise exception 'Este lancamento ja foi estornado.' using errcode = 'P0001'; end if;
  v_motivo := case p_motivo
    when 'valor_errado' then 'valor errado'
    when 'duplicado' then 'lancado em dobro'
    when 'nao_aconteceu' then 'nao aconteceu'
    when 'outro' then 'outro motivo'
    else null end;
  if v_motivo is null then raise exception 'Escolha o motivo do estorno.' using errcode = 'P0001'; end if;
  update public.lancamentos set estornado_em = now(), updated_at = now() where id = p_id;
  insert into public.lancamentos (
    corretor_id, org_id, conta_id, tipo, categoria, descricao, valor, status, data, realizado_em, competencia,
    contrato_id, imovel_id, pessoa_id, negociacao_id, comissao_id, parcela_id, repasse_id, estorno_de, criado_por, origem_tabela
  ) values (
    auth.uid(), l.org_id, l.conta_id, l.tipo, l.categoria, left('Estorno (' || v_motivo || '): ' || l.descricao, 200), l.valor,
    'realizado', current_date, current_date, date_trunc('month', current_date)::date,
    l.contrato_id, l.imovel_id, l.pessoa_id, l.negociacao_id, l.comissao_id, l.parcela_id, l.repasse_id, l.id, auth.uid(), 'estorno'
  ) returning id into v_id;
  return v_id;
end $$;

revoke execute on function public.cobranca_receber(uuid, date, text, numeric, uuid) from public, anon;
revoke execute on function public.cobranca_isentar(uuid, text) from public, anon;
revoke execute on function public.cobranca_desfazer(uuid) from public, anon;
grant execute on function public.cobranca_receber(uuid, date, text, numeric, uuid) to authenticated;
grant execute on function public.cobranca_isentar(uuid, text) to authenticated;
grant execute on function public.cobranca_desfazer(uuid) to authenticated;

-- Locacoes ja ativas (hoje: nenhuma) entram na geracao
select privado.gerar_cobrancas(privado.hoje_sp() + 35);
