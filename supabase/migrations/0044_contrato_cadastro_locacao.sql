-- 0044: campos de cadastro do contrato de locação (benchmark Superlógica, seção 6.2).
-- Só colunas novas, todas opcionais. Nenhuma mexe em cobrança, repasse ou lançamento:
-- o gatilho trg_contratos_cobrancas só observa status, valores e datas já existentes.
-- RLS: as colunas herdam as políticas atuais de contratos (nada muda).

alter table public.contratos
  add column if not exists finalidade          text,
  add column if not exists garantia_valor      numeric(12,2),
  add column if not exists garantia_fim        date,
  add column if not exists garantia_seguradora text,
  add column if not exists fiadores            jsonb not null default '[]'::jsonb,
  add column if not exists colocatarios        jsonb not null default '[]'::jsonb,
  add column if not exists seguro_responsavel  text,
  add column if not exists seguro_seguradora   text,
  add column if not exists seguro_apolice      text,
  add column if not exists seguro_fim          date,
  add column if not exists isencao_multa       text,
  add column if not exists repasse_pix_tipo    text,
  add column if not exists repasse_pix_chave   text,
  add column if not exists repasse_banco       text,
  add column if not exists repasse_agencia     text,
  add column if not exists repasse_conta       text,
  add column if not exists repasse_titular     text,
  add column if not exists agua_codigo         text,
  add column if not exists energia_codigo      text,
  add column if not exists gas_codigo          text;

alter table public.contratos
  add constraint contratos_finalidade_chk check (finalidade is null or finalidade in ('residencial','comercial','temporada','mista')),
  add constraint contratos_garantia_valor_chk check (garantia_valor is null or garantia_valor >= 0),
  add constraint contratos_fiadores_chk check (jsonb_typeof(fiadores) = 'array' and jsonb_array_length(fiadores) <= 2),
  add constraint contratos_colocatarios_chk check (jsonb_typeof(colocatarios) = 'array' and jsonb_array_length(colocatarios) <= 2),
  add constraint contratos_seguro_resp_chk check (seguro_responsavel is null or seguro_responsavel in ('inquilino','proprietario','imobiliaria','sem_seguro')),
  add constraint contratos_isencao_multa_chk check (isencao_multa is null or isencao_multa in ('sem_isencao','apos_12_meses','isento')),
  add constraint contratos_pix_tipo_chk check (repasse_pix_tipo is null or repasse_pix_tipo in ('cpf','cnpj','celular','email','aleatoria')),
  add constraint contratos_textos_cadastro_chk check (
    coalesce(length(garantia_seguradora),0) <= 120 and coalesce(length(seguro_seguradora),0) <= 120
    and coalesce(length(seguro_apolice),0) <= 60 and coalesce(length(repasse_pix_chave),0) <= 120
    and coalesce(length(repasse_banco),0) <= 80 and coalesce(length(repasse_agencia),0) <= 20
    and coalesce(length(repasse_conta),0) <= 30 and coalesce(length(repasse_titular),0) <= 120
    and coalesce(length(agua_codigo),0) <= 40 and coalesce(length(energia_codigo),0) <= 40
    and coalesce(length(gas_codigo),0) <= 40);

comment on column public.contratos.fiadores is 'Até 2: [{nome, documento, whatsapp}]';
comment on column public.contratos.colocatarios is 'Até 2: [{nome, documento, whatsapp}]; o principal é cliente_nome';
comment on column public.contratos.repasse_pix_chave is 'Para onde pagar o repasse ao proprietário (PIX ou conta abaixo)';
