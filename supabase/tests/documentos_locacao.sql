-- Teste da 0045 (rodar logo depois da migração; termina em raise, tudo é desfeito). Fixtures [HML].
do $t$
declare
  ok int := 0; falhas text := ''; n int;
  C constant uuid := '04381676-3022-46cd-aa2c-75dec460acb2';
  DONO constant text := '{"sub":"6968e4e1-c8a8-42fd-9dcc-dad05617a9a0","role":"authenticated"}';
  FORA constant text := '{"sub":"d802cf6f-ce25-464a-8782-5dc80922e78e","role":"authenticated"}';
  H constant text := repeat('a', 64);
begin
  perform set_config('request.jwt.claims', DONO, true);
  set local role authenticated;
  -- 1 tipo novo aceito no contrato, org vem do contrato
  insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256, enviado_por, contrato_id)
  values ('00000000-0000-0000-0000-000000000000', 'docs_inquilino', 'teste/contratos/x1.pdf', 'rg.pdf', 10, 'application/pdf', H,
          '6968e4e1-c8a8-42fd-9dcc-dad05617a9a0', C);
  select count(*) into n from public.documentos where caminho = 'teste/contratos/x1.pdf' and org_id = 'f684fd00-f2ca-4967-a539-9d30bae48595';
  if n = 1 then ok := ok + 1; else falhas := falhas || ' novo_tipo'; end if;
  -- 2 tipo antigo continua aceito
  insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256, enviado_por, contrato_id)
  values ('f684fd00-f2ca-4967-a539-9d30bae48595', 'contrato_assinado', 'teste/contratos/x2.pdf', 'c.pdf', 10, 'application/pdf', H,
          '6968e4e1-c8a8-42fd-9dcc-dad05617a9a0', C);
  ok := ok + 1;
  -- 3 tipo inválido recusado
  begin
    insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256, enviado_por, contrato_id)
    values ('f684fd00-f2ca-4967-a539-9d30bae48595', 'boleto', 'teste/contratos/x3.pdf', 'b.pdf', 10, 'application/pdf', H,
            '6968e4e1-c8a8-42fd-9dcc-dad05617a9a0', C);
    falhas := falhas || ' tipo_invalido';
  exception when check_violation then ok := ok + 1; end;
  reset role;
  -- 4 quem é de fora não envia nem lê
  perform set_config('request.jwt.claims', FORA, true);
  set local role authenticated;
  begin
    insert into public.documentos (org_id, tipo, caminho, nome_original, tamanho, mime, hash_sha256, enviado_por, contrato_id)
    values ('f684fd00-f2ca-4967-a539-9d30bae48595', 'outro', 'teste/contratos/x4.pdf', 'o.pdf', 10, 'application/pdf', H,
            'd802cf6f-ce25-464a-8782-5dc80922e78e', C);
    falhas := falhas || ' fora_enviou';
  exception when others then ok := ok + 1; end;
  select count(*) into n from public.documentos where contrato_id = C;
  if n = 0 then ok := ok + 1; else falhas := falhas || ' fora_leu=' || n; end if;
  reset role;
  raise exception 'RESULTADO % de 5 ok;%', ok, falhas;
end $t$;
