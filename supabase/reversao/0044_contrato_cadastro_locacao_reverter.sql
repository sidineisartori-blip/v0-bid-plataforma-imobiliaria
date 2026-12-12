-- Reverte 0044. ATENÇÃO: apaga os dados preenchidos nessas colunas; fazer cópia antes.
alter table public.contratos
  drop constraint if exists contratos_finalidade_chk,
  drop constraint if exists contratos_garantia_valor_chk,
  drop constraint if exists contratos_fiadores_chk,
  drop constraint if exists contratos_colocatarios_chk,
  drop constraint if exists contratos_seguro_resp_chk,
  drop constraint if exists contratos_isencao_multa_chk,
  drop constraint if exists contratos_pix_tipo_chk,
  drop constraint if exists contratos_textos_cadastro_chk;
alter table public.contratos
  drop column if exists finalidade, drop column if exists garantia_valor, drop column if exists garantia_fim,
  drop column if exists garantia_seguradora, drop column if exists fiadores, drop column if exists colocatarios,
  drop column if exists seguro_responsavel, drop column if exists seguro_seguradora, drop column if exists seguro_apolice,
  drop column if exists seguro_fim, drop column if exists isencao_multa, drop column if exists repasse_pix_tipo,
  drop column if exists repasse_pix_chave, drop column if exists repasse_banco, drop column if exists repasse_agencia,
  drop column if exists repasse_conta, drop column if exists repasse_titular, drop column if exists agua_codigo,
  drop column if exists energia_codigo, drop column if exists gas_codigo;
