-- Teste da 0043 (acordos de parcelamento). Roda com a migração aplicada (ou logo depois dela no
-- mesmo lote); termina em raise, então tudo é desfeito. Fixtures da org [HML].
do $t$
declare
  ok int := 0; falhas text := ''; n int; v jsonb; v_par uuid; v_acordo uuid; v_p1 uuid; x record;
  C constant uuid := '04381676-3022-46cd-aa2c-75dec460acb2';
  DONO constant text := '{"sub":"6968e4e1-c8a8-42fd-9dcc-dad05617a9a0","role":"authenticated"}';
  CORR constant text := '{"sub":"438524e1-9959-40cc-8918-99cae3cc910f","role":"authenticated"}';
  hoje date := privado.hoje_sp();
begin
  -- cobrança de aluguel atrasada há 20 dias, R$ 1.000
  insert into public.contrato_parcelas (contrato_id, corretor_id, org_id, tipo, competencia, data_vencimento, valor, status)
  values (C, '6968e4e1-c8a8-42fd-9dcc-dad05617a9a0', 'f684fd00-f2ca-4967-a539-9d30bae48595', 'aluguel',
          (date_trunc('month', hoje - 20) - interval '1 year')::date, hoje - 20, 1000, 'atrasado') returning id into v_par;
  perform privado.previsto_da_cobranca(v_par);

  -- corretor não cria acordo
  perform set_config('request.jwt.claims', CORR, true);
  begin perform public.acordo_criar(C, 3, 'perdoar_juros', 7); falhas := falhas || ' corretor_criou'; exception when others then ok := ok + 1; end;

  -- escolhas inválidas
  perform set_config('request.jwt.claims', DONO, true);
  begin perform public.acordo_criar(C, 7, 'tudo', 7); falhas := falhas || ' 7x'; exception when others then ok := ok + 1; end;
  begin perform public.acordo_criar(C, 2, 'tudo', 10); falhas := falhas || ' 10dias'; exception when others then ok := ok + 1; end;

  -- dono cria: 3x, perdoa juros, primeira em 7 dias -> 1000 + multa 20 = 1020 (340 x 3)
  v := public.acordo_criar(C, 3, 'perdoar_juros', 7);
  v_acordo := (v ->> 'acordo_id')::uuid;
  if (v ->> 'total')::numeric = 1020 and (v ->> 'perdoado')::numeric = 6.67 then ok := ok + 1; else falhas := falhas || ' total=' || v::text; end if;
  select count(*) into n from public.contrato_parcelas where acordo_id = v_acordo and tipo = 'acordo' and status = 'aberto' and valor = 340;
  if n = 3 then ok := ok + 1; else falhas := falhas || ' parcelas=' || n; end if;
  if (select sum(parte_aluguel) from public.contrato_parcelas where acordo_id = v_acordo) = 1000 then ok := ok + 1; else falhas := falhas || ' parte_aluguel'; end if;
  if (select min(data_vencimento) from public.contrato_parcelas where acordo_id = v_acordo) = hoje + 7 then ok := ok + 1; else falhas := falhas || ' venc1'; end if;
  select status, isencao_motivo, acordo_origem_id into x from public.contrato_parcelas where id = v_par;
  if x.status = 'isento' and x.isencao_motivo = 'acordo' and x.acordo_origem_id = v_acordo then ok := ok + 1; else falhas := falhas || ' original'; end if;
  if (select l.status from public.lancamentos l join public.contrato_parcelas p on p.lancamento_id = l.id where p.id = v_par) = 'cancelado' then ok := ok + 1; else falhas := falhas || ' previsto_original'; end if;
  select count(*) into n from public.lancamentos l join public.contrato_parcelas p on p.lancamento_id = l.id
   where p.acordo_id = v_acordo and l.status = 'previsto' and l.descricao like 'Acordo %';
  if n = 3 then ok := ok + 1; else falhas := falhas || ' previstos_acordo=' || n; end if;

  -- sem atrasada, não cria outro
  begin perform public.acordo_criar(C, 1, 'tudo', 3); falhas := falhas || ' sem_atrasada'; exception when others then ok := ok + 1; end;

  -- parcela de acordo não muda direto (D8) nem pelas funções de venda
  select id into v_p1 from public.contrato_parcelas where acordo_id = v_acordo and numero_parcela = 1;
  set local role authenticated;
  update public.contrato_parcelas set valor = 1 where id = v_p1; get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else falhas := falhas || ' update_direto'; end if;
  begin insert into public.contrato_parcelas (contrato_id, org_id, tipo, competencia, valor, status) values (C, 'f684fd00-f2ca-4967-a539-9d30bae48595', 'acordo', hoje, 1, 'aberto');
    falhas := falhas || ' insert_direto'; exception when others then ok := ok + 1; end;
  select count(*) into n from public.acordos; if n >= 1 then ok := ok + 1; else falhas := falhas || ' dono_nao_ve_acordo'; end if;
  begin insert into public.acordos (org_id, contrato_id, parcelas, encargos_opcao, primeira_em_dias, valor_aluguel, valor_total) values ('f684fd00-f2ca-4967-a539-9d30bae48595', C, 1, 'tudo', 3, 1, 1);
    falhas := falhas || ' acordo_direto'; exception when others then ok := ok + 1; end;
  reset role;
  begin perform privado.parcela_venda_para_escrita(v_p1); falhas := falhas || ' venda_pegou_acordo'; exception when others then ok := ok + 1; end;

  -- receber a 1ª parcela: taxa só sobre a parte de aluguel (333,33 -> 33,33); 6,67 vira encargo
  v := public.cobranca_receber(v_p1, hoje, 'pix', null, null);
  if (v ->> 'taxa')::numeric = 33.33 then ok := ok + 1; else falhas := falhas || ' taxa=' || v::text; end if;
  if (select valor from public.lancamentos where parcela_id = v_p1 and categoria = 'aluguel_recebido' and status = 'realizado') = 300.00 then ok := ok + 1; else falhas := falhas || ' lanc_aluguel'; end if;
  if (select valor from public.lancamentos where parcela_id = v_p1 and categoria = 'multa_juros') = 6.67 then ok := ok + 1; else falhas := falhas || ' lanc_encargos'; end if;
  select valor_aluguel, encargos, taxa_administracao into x from public.repasses where parcela_id = v_p1 and status = 'pendente';
  if x.valor_aluguel = 340 and x.encargos = 6.67 and x.taxa_administracao = 33.33 then ok := ok + 1; else falhas := falhas || ' repasse'; end if;

  -- com parcela recebida, não desfaz; desfeito o recebimento, desfaz
  begin perform public.acordo_desfazer(v_acordo); falhas := falhas || ' desfez_com_paga'; exception when others then ok := ok + 1; end;
  perform public.cobranca_desfazer(v_p1);
  perform public.acordo_desfazer(v_acordo);
  select status, isencao_motivo into x from public.contrato_parcelas where id = v_par;
  if x.status = 'atrasado' and x.isencao_motivo is null then ok := ok + 1; else falhas := falhas || ' original_voltou'; end if;
  if (select l.status from public.lancamentos l join public.contrato_parcelas p on p.lancamento_id = l.id where p.id = v_par) = 'previsto' then ok := ok + 1; else falhas := falhas || ' previsto_voltou'; end if;
  select count(*) into n from public.contrato_parcelas where acordo_id = v_acordo and status = 'isento' and isencao_motivo = 'acordo_desfeito';
  if n = 3 then ok := ok + 1; else falhas := falhas || ' acordo_isentas=' || n; end if;
  if (select status from public.acordos where id = v_acordo) = 'desfeito' then ok := ok + 1; else falhas := falhas || ' status_acordo'; end if;

  -- o caminho do aluguel não mudou: 1000 com 20 dias -> taxa 100, aluguel 900, encargos 26,67
  v := public.cobranca_receber(v_par, hoje, 'pix', null, null);
  if (v ->> 'taxa')::numeric = 100 and (v ->> 'multa')::numeric = 20 and (v ->> 'juros')::numeric = 6.67 then ok := ok + 1; else falhas := falhas || ' aluguel=' || v::text; end if;
  if (select valor from public.lancamentos where parcela_id = v_par and categoria = 'aluguel_recebido' and status = 'realizado') = 900 then ok := ok + 1; else falhas := falhas || ' aluguel_lanc'; end if;

  raise exception 'RESULTADO ok=% falhas=%', ok, falhas;
end $t$;
