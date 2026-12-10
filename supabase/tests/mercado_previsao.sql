-- Teste da 0037 (preco e mercado + previsao de caixa). Seguro em qualquer ambiente: termina SEMPRE
-- com erro proposital "RESULTADO ...", o que desfaz tudo. Usa a nova (dona da org 08bcd497).
do $$
declare
  nova uuid := '4d47142c-96a6-4183-a2e1-2ffaee2b1676'; org_n uuid := '08bcd497-882e-48e9-99e7-16aeea7e4566';
  ok int := 0; falhas text := ''; r record; n int; med numeric; v numeric; v2 numeric; hoje date := privado.hoje_sp();
begin
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  -- 1. comparaveis batem com a consulta direta (cidade, tipo, negocio normalizados)
  select * into r from public.mercado_comparaveis('Jacarezinho', 'Casa', 'Venda');
  execute 'reset role';
  select count(*), round(percentile_cont(0.5) within group (order by valor)::numeric, 0) into n, med
    from public.imoveis where status in ('ativo', 'disponivel') and valor > 0
     and lower(btrim(cidade)) = 'jacarezinho' and lower(tipo_imovel) = 'casa' and lower(tipo_negocio) = 'venda';
  if r.nivel = 'cidade' and r.quantidade = n and r.mediana = med and n >= 5 and r.q1 <= r.mediana and r.mediana <= r.q3
    then ok := ok + 1; else falhas := falhas || format(' comparaveis(%s,%s/%s,%s/%s)', r.nivel, r.quantidade, n, r.mediana, med); end if;
  execute 'set local role authenticated';

  -- 2. com quartos: nivel mais especifico e sem o proprio imovel
  select * into r from public.mercado_comparaveis(' JACAREZINHO ', 'casa', 'Comprar', null, 3, null);
  if r.quantidade >= 5 and r.nivel in ('cidade_quartos', 'cidade') then ok := ok + 1;
  else falhas := falhas || format(' quartos(%s,%s)', r.nivel, r.quantidade); end if;

  -- 3. menos de 5: so a quantidade, sem valores
  select * into r from public.mercado_comparaveis('Ourinhos', 'Terreno', 'Venda');
  if r.quantidade between 0 and 4 and r.mediana is null and r.q1 is null and r.q3 is null and r.m2_mediana is null
    then ok := ok + 1; else falhas := falhas || format(' poucos(%s,%s)', r.quantidade, r.mediana); end if;
  select * into r from public.mercado_comparaveis('Cidade Que Nao Existe', 'Casa', 'Venda');
  if r.quantidade = 0 and r.mediana is null then ok := ok + 1; else falhas := falhas || ' cidade_vazia'; end if;

  -- 4. demanda bate com a consulta direta (Alugar = Locacao)
  select * into r from public.mercado_demanda('Jacarezinho', 'Casa', 'Locacao', 1500);
  execute 'reset role';
  select count(*) into n from public.solicitacoes s
   where s.status = 'ativa' and lower(btrim(s.cidade)) = 'jacarezinho' and lower(s.tipo_negocio) = 'alugar'
     and (s.tipo_imovel is null or lower(s.tipo_imovel) = 'casa');
  if r.pedidos = n and (r.com_valor < 5) = (r.valor_max_mediana is null) then ok := ok + 1;
  else falhas := falhas || format(' demanda(%s/%s,%s)', r.pedidos, n, r.com_valor); end if;
  execute 'set local role authenticated';

  -- 5. sem cidade: recusa
  begin perform public.mercado_comparaveis('', 'Casa', 'Venda'); falhas := falhas || ' sem_cidade';
  exception when sqlstate 'P0001' then ok := ok + 1; end;

  -- 6. previsao: semana 0 + 13 semanas (90 dias), periodo invalido vira 90
  select count(*) into n from public.financeiro_previsao(90);
  if n = 14 then ok := ok + 1; else falhas := falhas || ' semanas90=' || n; end if;
  select count(*) into n from public.financeiro_previsao(30);
  if n = 6 then ok := ok + 1; else falhas := falhas || ' semanas30=' || n; end if;
  select count(*) into n from public.financeiro_previsao(7);
  if n = 14 then ok := ok + 1; else falhas := falhas || ' invalido=' || n; end if;

  -- 7. previsao = soma dos previstos: cria 2 previstos (entrada 1000 em 10 dias, saida 300 em 40 dias)
  select coalesce(sum(entradas), 0), coalesce(sum(saidas), 0) into v, v2 from public.financeiro_previsao(90);
  perform public.lancamento_criar('entrada', 'taxa_administracao', 'teste previsao', 1000, hoje + 10, false);
  perform public.lancamento_criar('saida', 'aluguel_escritorio', 'teste previsao', 300, hoje + 40, false);
  select * into r from (select sum(entradas) e, sum(saidas) s from public.financeiro_previsao(90)) x;
  if r.e = v + 1000 and r.s = v2 + 300 then ok := ok + 1; else falhas := falhas || format(' soma(%s,%s)', r.e - v, r.s - v2); end if;
  execute 'reset role';
  select coalesce(sum(valor) filter (where tipo = 'entrada'), 0), coalesce(sum(valor) filter (where tipo = 'saida'), 0) into v, v2
    from public.lancamentos where org_id = org_n and status = 'previsto' and estorno_de is null and vencimento <= hoje + 89;
  if r.e = v and r.s = v2 then ok := ok + 1; else falhas := falhas || format(' direto(%s/%s,%s/%s)', r.e, v, r.s, v2); end if;
  execute 'set local role authenticated';
  -- 30 dias nao pega a saida de 40 dias
  select sum(saidas) into v from public.financeiro_previsao(30);
  if v = v2 - 300 or (v2 = 300 and coalesce(v, 0) = 0) or v < v2 then ok := ok + 1; else falhas := falhas || ' corte30'; end if;
  -- saldo final = saldo da primeira linha menos o que ela somou + tudo
  select (array_agg(saldo_projetado order by semana desc))[1] - (array_agg(saldo_projetado order by semana))[1]
         - (sum(entradas - saidas) - (array_agg(entradas - saidas order by semana))[1])
    into v from public.financeiro_previsao(90);
  if v = 0 then ok := ok + 1; else falhas := falhas || ' acumulado=' || v; end if;
  execute 'reset role';

  -- 8. corretor da org nao ve a previsao (mas ve os agregados de mercado): a nova vira corretor so aqui
  update public.membros set papel = 'corretor' where usuario_id = nova and org_id = org_n;
  perform set_config('request.jwt.claims', json_build_object('sub', nova, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.financeiro_previsao(90); falhas := falhas || ' corretor_ve';
  exception when insufficient_privilege then ok := ok + 1; end;
  select quantidade into n from public.mercado_comparaveis('Jacarezinho', 'Casa', 'Venda');
  if n >= 5 then ok := ok + 1; else falhas := falhas || ' corretor_mercado'; end if;
  execute 'reset role';

  -- 9. visitante (anon) nao executa nenhuma
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  begin perform public.mercado_comparaveis('Jacarezinho', 'Casa', 'Venda'); falhas := falhas || ' anon_mercado';
  exception when insufficient_privilege then ok := ok + 1; end;
  begin perform public.financeiro_previsao(90); falhas := falhas || ' anon_previsao';
  exception when insufficient_privilege then ok := ok + 1; end;
  execute 'reset role';

  raise exception 'RESULTADO ok=% falhas=%:%', ok, case when falhas = '' then 0 else 1 end, falhas;
end $$;
