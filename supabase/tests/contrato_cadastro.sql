-- Teste da 0044 (campos de cadastro do contrato). Roda logo depois da migração no mesmo lote;
-- termina em raise, então tudo é desfeito. Fixtures da org [HML].
do $t$
declare
  ok int := 0; falhas text := ''; n int; n0 int; l0 int; l1 int;
  C constant uuid := '04381676-3022-46cd-aa2c-75dec460acb2';
  DONO constant text := '{"sub":"6968e4e1-c8a8-42fd-9dcc-dad05617a9a0","role":"authenticated"}';
  FORA constant text := '{"sub":"d802cf6f-ce25-464a-8782-5dc80922e78e","role":"authenticated"}';
begin
  -- 1 colunas criadas
  select count(*) into n from information_schema.columns where table_schema='public' and table_name='contratos'
   and column_name in ('finalidade','garantia_fim','fiadores','colocatarios','seguro_fim','isencao_multa','repasse_pix_chave','agua_codigo');
  if n = 8 then ok := ok + 1; else falhas := falhas || ' colunas=' || n; end if;
  -- 2..4 escolhas inválidas recusadas
  begin update public.contratos set fiadores = '[{},{},{}]' where id = C; falhas := falhas || ' 3fiadores'; exception when check_violation then ok := ok + 1; end;
  begin update public.contratos set finalidade = 'industria' where id = C; falhas := falhas || ' finalidade'; exception when check_violation then ok := ok + 1; end;
  begin update public.contratos set repasse_pix_tipo = 'boleto' where id = C; falhas := falhas || ' pix'; exception when check_violation then ok := ok + 1; end;
  -- 5 e 6: dono grava (o gestor não altera contrato alheio: RLS atual) os campos novos e nada de cobrança/lançamento muda
  select count(*), coalesce(sum(valor),0)::int into n0, l0 from public.contrato_parcelas where contrato_id = C;
  select count(*) into l1 from public.lancamentos where origem_id in (select id from public.contrato_parcelas where contrato_id = C);
  perform set_config('request.jwt.claims', DONO, true);
  set local role authenticated;
  update public.contratos set finalidade='residencial', garantia_fim=current_date+400, fiadores='[{"nome":"Teste","documento":"000","whatsapp":"0"}]',
    seguro_responsavel='inquilino', seguro_fim=current_date+30, isencao_multa='apos_12_meses', repasse_pix_tipo='cpf', repasse_pix_chave='000', agua_codigo='1'
   where id = C;
  get diagnostics n = row_count;
  if n = 1 then ok := ok + 1; else falhas := falhas || ' dono_gravou=' || n; end if;
  reset role;
  select count(*) into n from public.contrato_parcelas where contrato_id = C;
  if n = n0 and (select coalesce(sum(valor),0)::int from public.contrato_parcelas where contrato_id = C) = l0
     and (select count(*) from public.lancamentos where origem_id in (select id from public.contrato_parcelas where contrato_id = C)) = l1
  then ok := ok + 1; else falhas := falhas || ' cobrancas_mudaram'; end if;
  -- 7 quem é de fora não altera
  perform set_config('request.jwt.claims', FORA, true);
  set local role authenticated;
  update public.contratos set agua_codigo = 'x' where id = C; get diagnostics n = row_count;
  reset role;
  if n = 0 then ok := ok + 1; else falhas := falhas || ' fora_alterou'; end if;

  raise exception 'RESULTADO % de 7 ok;%', ok, falhas;
end $t$;
