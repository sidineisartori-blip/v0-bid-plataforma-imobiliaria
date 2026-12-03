-- 0019 — Correcao da 0017: o service role (plataforma) nao tinha EXECUTE nas
-- funcoes privado.* que os campos calculados public.lead_bloqueado_plano /
-- public.tentativas_esgotadas_plano chamam (os campos sao invoker). Efeito: o
-- consumidor de match.criado falhava com "permission denied for function
-- lead_bloqueado_plano" e os avisos de match novo ficaram parados na fila
-- (reprocessados sozinhos depois da correcao). Achado no smoke test de 03/12.
-- So concede permissao; nao muda dados nem regra.
grant execute on function privado.inicio_limite_plano() to service_role;
grant execute on function privado.limite_plano(uuid, text) to service_role;
grant execute on function privado.lead_bloqueado_plano(uuid) to service_role;
grant execute on function privado.tentativas_esgotadas_plano(uuid) to service_role;
