-- Reversao da 0019 (volta a quebrar os avisos de match; so use junto com a reversao da 0017)
revoke execute on function privado.inicio_limite_plano() from service_role;
revoke execute on function privado.limite_plano(uuid, text) from service_role;
revoke execute on function privado.lead_bloqueado_plano(uuid) from service_role;
revoke execute on function privado.tentativas_esgotadas_plano(uuid) from service_role;
