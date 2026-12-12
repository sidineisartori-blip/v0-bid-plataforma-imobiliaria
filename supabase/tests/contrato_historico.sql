-- Teste da 0046 (termina em raise, tudo é desfeito). Fixtures [HML].
do $t$
declare
  ok int := 0; falhas text := ''; n int;
  C constant uuid := '04381676-3022-46cd-aa2c-75dec460acb2';
  GESTOR constant text := '{"sub":"4154a52e-891d-4d2b-8fab-7fec3c5caa92","role":"authenticated"}';
  FORA constant text := '{"sub":"d802cf6f-ce25-464a-8782-5dc80922e78e","role":"authenticated"}';
  hid uuid;
begin
  -- registro importado (como o servidor fará na virada)
  insert into public.contrato_historico (contrato_id, ocorrido_em, texto, origem, autor_id, autor_nome)
  values (C, '2025-10-20 10:00-03', 'Novo contrato (importado)', 'superlogica', null, 'Usuário Superlógica');

  perform set_config('request.jwt.claims', GESTOR, true);
  set local role authenticated;
  -- 1 quem vê o contrato anota
  insert into public.contrato_historico (contrato_id, texto) values (C, 'Inquilino pediu 2ª via') returning id into hid;
  ok := ok + 1;
  -- 2 lê as duas origens
  select count(*) into n from public.contrato_historico where contrato_id = C;
  if n = 2 then ok := ok + 1; else falhas := falhas || ' leu=' || n; end if;
  -- 3 app não grava origem superlogica
  begin
    insert into public.contrato_historico (contrato_id, texto, origem, autor_nome) values (C, 'x', 'superlogica', 'y');
    falhas := falhas || ' gravou_superlogica';
  exception when others then ok := ok + 1; end;
  -- 4 não antedata
  begin
    insert into public.contrato_historico (contrato_id, texto, ocorrido_em) values (C, 'x', now() - interval '2 days');
    falhas := falhas || ' antedatou';
  exception when others then ok := ok + 1; end;
  -- 5 não edita nem apaga
  begin
    update public.contrato_historico set texto = 'mudou' where id = hid;
    falhas := falhas || ' editou';
  exception when insufficient_privilege then ok := ok + 1; end;
  begin
    delete from public.contrato_historico where id = hid;
    falhas := falhas || ' apagou';
  exception when insufficient_privilege then ok := ok + 1; end;
  -- 7 texto vazio recusado
  begin
    insert into public.contrato_historico (contrato_id, texto) values (C, '   ');
    falhas := falhas || ' vazio';
  exception when check_violation then ok := ok + 1; end;
  reset role;
  -- 8 quem é de fora não lê nem anota
  perform set_config('request.jwt.claims', FORA, true);
  set local role authenticated;
  select count(*) into n from public.contrato_historico where contrato_id = C;
  if n = 0 then ok := ok + 1; else falhas := falhas || ' fora_leu=' || n; end if;
  begin
    insert into public.contrato_historico (contrato_id, texto) values (C, 'x');
    falhas := falhas || ' fora_anotou';
  exception when others then ok := ok + 1; end;
  reset role;
  raise exception 'RESULTADO % de 9 ok;%', ok, falhas;
end $t$;
