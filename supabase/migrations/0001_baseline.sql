-- 0001_baseline.sql — esquema public do BID (glybcgawwsmztrkrnajx), exportado via MCP do Supabase em 2026-12-02.
-- DOCUMENTAL: congela o estado ANTES da Fase 1. NAO reexecutar em producao.
-- Fora daqui: schemas auth e storage (gerenciados pelo Supabase), gatilhos em auth.users,
-- buckets e politicas de storage (ver migracao/00-buckets-storage.sql).

-- Extensoes

create extension if not exists pg_stat_statements;
create extension if not exists pgcrypto;
create extension if not exists supabase_vault;
create extension if not exists "uuid-ossp";

-- Tabelas

create table public.admin_users (
  id uuid default uuid_generate_v4() not null,
  email character varying not null,
  full_name character varying,
  password_hash character varying default 'temp_hash'::character varying not null,
  role text default 'admin_completo'::text,
  permissions jsonb default '{}'::jsonb,
  is_active boolean default true,
  two_factor_enabled boolean default false,
  email_verified boolean default false,
  last_login timestamp with time zone,
  last_activity timestamp with time zone,
  created_at timestamp with time zone default CURRENT_TIMESTAMP,
  updated_at timestamp with time zone default now()
);

create table public.alertas_admin (
  id uuid default gen_random_uuid() not null,
  tipo text not null,
  titulo text not null,
  mensagem text,
  imovel_id uuid,
  solicitacao_id uuid,
  resolvido boolean default false not null,
  resolvido_em timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table public.assinaturas (
  id uuid default uuid_generate_v4() not null,
  corretor_id uuid,
  plano text default 'free'::text not null,
  status text default 'ativo'::text,
  valor_mensal numeric,
  gateway_id text,
  periodo_inicio timestamp with time zone default now(),
  periodo_fim timestamp with time zone,
  cancelado_em timestamp with time zone,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  mp_subscription_id text,
  mp_status text,
  mp_checkout_url text,
  valor numeric default 0
);

create table public.audit_log (
  id uuid default gen_random_uuid() not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  performed_by uuid,
  details jsonb default '{}'::jsonb,
  created_at timestamp with time zone default now()
);

create table public.avaliacoes (
  id uuid default uuid_generate_v4() not null,
  negociacao_id uuid,
  avaliador_id uuid,
  avaliado_id uuid,
  nota_agilidade integer,
  nota_profissionalismo integer,
  nota_organizacao integer,
  nota_comprometimento integer,
  nota_comunicacao integer,
  nota_final numeric(3,2),
  comentario text,
  anonima boolean default true,
  created_at timestamp with time zone default now(),
  v0_review_id uuid,
  v0_criteria_raw jsonb
);

create table public.avaliacoes_cliente (
  id uuid default gen_random_uuid() not null,
  token uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  origem text not null,
  imovel_id uuid,
  solicitacao_id uuid,
  parceria_id uuid,
  nota integer,
  comentario text,
  respondida_em timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table public.bid_opcoes (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid,
  categoria text not null,
  valor text not null,
  label text not null,
  ativo boolean default true not null,
  ordem integer default 999 not null,
  sistema boolean default false not null,
  created_at timestamp with time zone default now() not null
);

create table public.blocked_users (
  id uuid default gen_random_uuid() not null,
  blocker_phone text not null,
  blocked_phone text not null,
  reason text,
  created_at timestamp without time zone default now()
);

create table public.chamado_historico (
  id uuid default gen_random_uuid() not null,
  chamado_id uuid not null,
  status_anterior text,
  status_novo text not null,
  comentario text,
  autor text default 'sistema'::text not null,
  autor_nome text,
  created_at timestamp with time zone default now() not null
);

create table public.chamados (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid not null,
  corretor_id uuid not null,
  titulo text not null,
  descricao text not null,
  categoria text default 'outro'::text not null,
  urgencia text default 'media'::text not null,
  status text default 'aberto'::text not null,
  aberto_por text default 'corretor'::text not null,
  aberto_por_nome text,
  midia_urls text[] default '{}'::text[],
  proprietario_token uuid default gen_random_uuid(),
  comentario_recusa text,
  aprovado_corretor_em timestamp with time zone,
  aprovado_proprietario_em timestamp with time zone,
  concluido_em timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.cities (
  id uuid default gen_random_uuid() not null,
  name character varying not null,
  state character varying not null,
  active boolean default true,
  created_at timestamp without time zone default CURRENT_TIMESTAMP,
  updated_at timestamp without time zone default CURRENT_TIMESTAMP,
  slug text,
  created_by uuid
);

create table public.contrato_encargos (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid not null,
  corretor_id uuid not null,
  tipo text default 'outro'::text not null,
  descricao text,
  valor numeric(14,2) default 0 not null,
  percentual numeric(9,4),
  reajustavel boolean default true not null,
  ativo boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.contrato_parcelas (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid not null,
  corretor_id uuid not null,
  competencia date not null,
  valor numeric(14,2) not null,
  status text default 'aberto'::text not null,
  data_pagamento date,
  observacao text,
  created_at timestamp with time zone default now() not null,
  data_vencimento date,
  numero_parcela integer,
  total_parcelas integer,
  tipo text default 'aluguel'::text not null,
  valor_principal numeric(14,2),
  valor_juros numeric(14,2) default 0 not null,
  valor_multa numeric(14,2) default 0 not null,
  valor_desconto numeric(14,2) default 0 not null,
  valor_pago numeric(14,2),
  saldo_devedor numeric(14,2)
);

create table public.contrato_reajustes (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid not null,
  corretor_id uuid not null,
  competencia date not null,
  indice text not null,
  percentual numeric(10,6) not null,
  valor_anterior numeric(14,2) not null,
  valor_novo numeric(14,2) not null,
  aplicado_em timestamp with time zone,
  notificado_em timestamp with time zone,
  created_at timestamp with time zone default now() not null
);

create table public.contratos (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  imovel_id uuid,
  parceria_id uuid,
  tipo text not null,
  status text default 'rascunho'::text not null,
  cliente_nome text not null,
  cliente_cpf_cnpj text,
  cliente_email text,
  cliente_whatsapp text,
  valor_contrato numeric(14,2) not null,
  valor_comissao numeric(14,2),
  percentual_comissao numeric(5,2),
  forma_pagamento text,
  data_inicio date,
  data_fim date,
  data_assinatura date,
  valor_aluguel numeric(14,2),
  dia_vencimento integer,
  indice_reajuste text default 'IGPM'::text,
  garantia text,
  observacoes text,
  arquivo_url text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  portal_token uuid default gen_random_uuid(),
  proprietario_nome text,
  proprietario_email text,
  proprietario_phone text
);

create table public.corretor_strikes (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  imovel_id uuid,
  motivo text not null,
  registrado_por text,
  created_at timestamp with time zone default now() not null
);

create table public.corretores (
  id uuid default uuid_generate_v4() not null,
  slug text not null,
  full_name text not null,
  phone text,
  email text not null,
  avatar_url text,
  bio text,
  city text,
  creci text,
  creci_estado text,
  creci_tipo text default 'PF'::text,
  creci_status text default 'ativo'::text,
  creci_validado_em timestamp with time zone,
  deals_closed integer default 0,
  partnership_score integer default 0,
  nota_media numeric(3,2) default 0,
  total_avaliacoes integer default 0,
  plano text default 'free'::text,
  plano_ativo_desde timestamp with time zone,
  bairros_atuacao text[],
  tipo_imovel_foco text default 'ambos'::text,
  imobiliaria_nome text,
  site_modelo text default '01'::text,
  site_ativo boolean default true,
  site_boas_vindas text,
  site_slug_custom text,
  is_active boolean default true,
  role text default 'corretor'::text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  nome text,
  whatsapp text,
  score numeric(5,1) default 50 not null,
  score_a numeric(5,1),
  score_v numeric(5,1),
  score_q numeric(5,1),
  score_calculado_em timestamp with time zone,
  strikes integer default 0 not null,
  strike_em timestamp with time zone,
  leads_bloqueados_ate timestamp with time zone,
  instagram text,
  linkedin text,
  facebook text,
  status_financeiro text default 'normal'::text not null,
  areas_atuacao jsonb default '[]'::jsonb not null
);

create table public.fichas_cadastrais (
  id uuid default gen_random_uuid() not null,
  token text default encode(gen_random_bytes(16), 'hex'::text) not null,
  corretor_id uuid,
  negociacao_id uuid,
  imovel_id uuid,
  nome_pre text,
  email_pre text,
  nome text,
  cpf text,
  rg text,
  data_nascimento date,
  estado_civil text,
  profissao text,
  renda_mensal numeric(10,2),
  email text,
  telefone text,
  cep text,
  endereco_atual text,
  referencia_1_nome text,
  referencia_1_fone text,
  referencia_2_nome text,
  referencia_2_fone text,
  tem_fiador boolean default false,
  observacoes text,
  status text default 'pendente'::text,
  enviado_em timestamp with time zone,
  created_at timestamp with time zone default now()
);

create table public.follow_ups (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  solicitacao_id uuid,
  cliente_nome text,
  cliente_phone text,
  tipo_negocio text,
  cidade text,
  agendado_para timestamp with time zone not null,
  status text default 'pendente'::text,
  contador integer default 1,
  created_at timestamp with time zone default now()
);

create table public.hub_canais (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  canal_key text not null,
  ativo boolean default true not null,
  updated_at timestamp with time zone default now() not null
);

create table public.imoveis (
  id uuid default uuid_generate_v4() not null,
  corretor_id uuid,
  titulo text not null,
  descricao text,
  tipo_negocio text default 'Locação'::text not null,
  tipo_imovel text default 'Apartamento'::text not null,
  cidade text not null,
  bairro text,
  endereco text,
  latitude double precision,
  longitude double precision,
  quartos integer default 0 not null,
  banheiros integer default 1 not null,
  vagas integer default 0,
  area_total numeric,
  valor numeric not null,
  valor_aluguel numeric,
  image_urls text[] default '{}'::text[],
  status text default 'aguardando_assinatura'::text,
  aceita_animal boolean default false,
  tem_quintal boolean default false,
  lancamento boolean default false,
  publico_no_site boolean default true,
  matching_ativo boolean default false,
  prop_nome text,
  prop_cpf_cnpj text,
  prop_email text,
  prop_whatsapp text,
  prop_matricula text,
  match_count integer default 0,
  view_count integer default 0,
  contact_count integer default 0,
  neighborhood_id uuid,
  authorization_status character varying default 'nao_solicitado'::character varying,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  v0_id uuid,
  cep text,
  estado text,
  logradouro text,
  numero text,
  complemento text,
  prop_nacionalidade text,
  prop_estado_civil text,
  prop_profissao text,
  prop_rg text,
  prop_conjuge_nome text,
  prop_conjuge_cpf text,
  prop_conjuge_whatsapp text,
  cartorio_registro text,
  numero_complemento text,
  percentual_comissao text default '6%'::text,
  formas_pagamento text[],
  aceita_negociacao text default 'Consultar'::text,
  validade_autorizacao text default '90 dias'::text,
  exclusividade text default 'Não exclusiva'::text,
  piscina boolean default false not null,
  mobiliado boolean default false not null,
  source text,
  atribuido_em timestamp with time zone,
  gestor_token uuid,
  gestor_recusados uuid[] default '{}'::uuid[] not null,
  gestor_status text,
  autorizacao_token uuid,
  autorizacao_texto text,
  autorizacao_hash text,
  autorizacao_enviada_em timestamp with time zone,
  autorizada_em timestamp with time zone,
  autorizacao_nome text,
  autorizacao_ip text,
  autorizacao_user_agent text,
  whatsapp_optin boolean default false not null
);

create table public.indices_economicos (
  id uuid default gen_random_uuid() not null,
  indice text not null,
  competencia date not null,
  percentual numeric(10,6) not null,
  fonte text default 'bcb'::text not null,
  created_at timestamp with time zone default now() not null
);

create table public.lancamentos (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  contrato_id uuid,
  imovel_id uuid,
  data date not null,
  tipo text not null,
  categoria text not null,
  descricao text not null,
  valor numeric(14,2) not null,
  origem_tabela text,
  origem_id uuid,
  created_at timestamp with time zone default now() not null
);

create table public.matches (
  id uuid default uuid_generate_v4() not null,
  imovel_id uuid,
  solicitacao_id uuid,
  score integer default 70 not null,
  score_detalhado jsonb default '{}'::jsonb,
  tipo text default 'externo'::text,
  status text default 'pendente'::text,
  comissao_split text,
  responsavel_atend text,
  prazo_parceria_dias integer default 30,
  obs_parceria text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  v0_agency_match_id uuid,
  aceite_imovel_em timestamp with time zone,
  aceite_solicitacao_em timestamp with time zone,
  request_corretor_id uuid,
  property_corretor_id uuid,
  is_partnership boolean default false not null,
  partnership_status text default 'pendente'::text not null,
  kanban_stage text default 'match'::text not null
);

create table public.mensagens (
  id uuid default uuid_generate_v4() not null,
  negociacao_id uuid,
  parceria_id uuid,
  remetente_id uuid,
  conteudo text not null,
  tipo text default 'texto'::text,
  arquivo_url text,
  lida boolean default false,
  lida_em timestamp with time zone,
  fixada boolean default false,
  created_at timestamp with time zone default now(),
  v0_message_id uuid,
  corretor_id uuid
);

create table public.negociacao_historico (
  id uuid default uuid_generate_v4() not null,
  negociacao_id uuid,
  coluna_anterior text,
  coluna_nova text not null,
  movido_por uuid,
  notas text,
  created_at timestamp with time zone default now()
);

create table public.negociacoes (
  id uuid default uuid_generate_v4() not null,
  parceria_id uuid,
  coluna text default 'Parceria Ativa'::text not null,
  checklist jsonb default '{"docs_comprador": false, "contrato_assinado": false, "registro_cartorio": false, "contrato_elaborado": false, "matricula_atualizada": false, "certidoes_proprietario": false}'::jsonb,
  notas text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  v0_deal_pipeline_id uuid,
  corretor_id uuid
);

create table public.neighborhoods (
  id uuid default gen_random_uuid() not null,
  city_id uuid,
  name character varying not null,
  active boolean default true,
  created_at timestamp without time zone default CURRENT_TIMESTAMP,
  updated_at timestamp without time zone default CURRENT_TIMESTAMP,
  slug text,
  created_by uuid
);

create table public.notificacoes (
  id uuid default uuid_generate_v4() not null,
  corretor_id uuid,
  tipo text not null,
  titulo text not null,
  mensagem text not null,
  template_type text,
  lida boolean default false,
  enviada_whatsapp boolean default false,
  enviada_em timestamp with time zone,
  imovel_id uuid,
  solicitacao_id uuid,
  created_at timestamp with time zone default now(),
  v0_notification_id uuid,
  metadata jsonb,
  rota text
);

create table public.pagamentos (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  plano text not null,
  valor numeric default 0 not null,
  mes_referencia text not null,
  data_vencimento date not null,
  data_pagamento date,
  status text default 'pendente'::text not null,
  forma_pagamento text,
  comprovante_url text,
  observacao text,
  registrado_por text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.parcela_itens (
  id uuid default gen_random_uuid() not null,
  parcela_id uuid not null,
  tipo text default 'outro'::text not null,
  descricao text not null,
  valor numeric(14,2) not null,
  created_at timestamp with time zone default now() not null
);

create table public.parcerias (
  id uuid default uuid_generate_v4() not null,
  match_id uuid,
  corretor_proponente_id uuid,
  corretor_receptor_id uuid,
  comissao_split text default '50/50'::text,
  responsavel_atendimento text default 'ambos'::text,
  prazo_dias integer default 30,
  observacoes text,
  status text default 'aguardando_aceite'::text,
  term_hash text,
  term_generated_at timestamp with time zone,
  proponente_assinou_em timestamp with time zone,
  receptor_assinou_em timestamp with time zone,
  rejected_by uuid,
  rejection_reason text,
  is_partnership boolean default false,
  dados_liberados boolean default false,
  expires_at timestamp with time zone,
  encerrado_em timestamp with time zone,
  motivo_encerramento text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  v0_partnership_match_id uuid,
  corretor_id uuid,
  termo_texto text
);

create table public.planos (
  id text not null,
  nome text not null,
  valor numeric default 0 not null,
  cor text default '#64748B'::text not null,
  limite_imoveis integer default 5 not null,
  limite_solicitacoes integer default 10 not null,
  ordem integer default 0 not null,
  ativo boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.repasses (
  id uuid default gen_random_uuid() not null,
  corretor_id uuid not null,
  contrato_id uuid not null,
  competencia date not null,
  valor_aluguel numeric(14,2) not null,
  taxa_administracao numeric(14,2) default 0 not null,
  despesas_proprietario numeric(14,2) default 0 not null,
  valor_liquido numeric(14,2) default ((valor_aluguel - taxa_administracao) - despesas_proprietario),
  status text default 'pendente'::text not null,
  data_repasse date,
  pix_chave text,
  banco text,
  agencia text,
  conta text,
  observacao text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.solicitacao_eventos (
  id uuid default gen_random_uuid() not null,
  solicitacao_id uuid not null,
  corretor_id uuid,
  tipo text not null,
  canal text,
  sucesso boolean,
  imovel_id uuid,
  detalhe text,
  metadata jsonb default '{}'::jsonb not null,
  created_at timestamp with time zone default now() not null
);

create table public.solicitacoes (
  id uuid default uuid_generate_v4() not null,
  corretor_id uuid,
  cliente_nome text not null,
  cliente_phone text not null,
  cliente_email text,
  tipo_negocio text default 'Alugar'::text not null,
  tipo_imovel text default 'Apartamento'::text not null,
  cidade text not null,
  bairro_desejado text,
  quartos integer,
  banheiros integer,
  vagas integer default 0,
  valor_min numeric,
  valor_max numeric,
  tem_animal boolean default false,
  prazo_fechar text default '30 dias'::text,
  observacoes text,
  status text default 'ativa'::text,
  source text default 'plataforma'::text,
  neighborhood_id uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  v0_id uuid,
  ultimo_contato_em timestamp with time zone,
  qtd_imoveis_enviados integer default 0 not null,
  ultimo_followup_status text,
  ultimo_followup_em timestamp with time zone,
  kanban_coluna text default 'novo'::text not null,
  bairros_desejados text[],
  quer_piscina boolean default false not null,
  quer_mobiliado boolean default false not null,
  quer_quintal boolean default false not null,
  atribuido_em timestamp with time zone,
  whatsapp_optin boolean default false not null
);

create table public.terms_acceptance (
  id uuid default gen_random_uuid() not null,
  user_type character varying not null,
  user_phone character varying not null,
  user_name character varying,
  email character varying,
  terms_version character varying not null,
  terms_type character varying not null,
  ip_address character varying,
  user_agent text,
  accepted_at timestamp with time zone default now(),
  created_at timestamp with time zone default now()
);

create table public.user_reputation (
  id uuid default gen_random_uuid() not null,
  user_phone text not null,
  user_type text not null,
  total_reviews integer default 0,
  average_rating numeric default 0,
  communication_avg numeric default 0,
  punctuality_avg numeric default 0,
  honesty_avg numeric default 0,
  quality_property_avg numeric default 0,
  seriousness_avg numeric default 0,
  badge text,
  has_trusted_badge boolean default false,
  blocked_by_count integer default 0,
  created_at timestamp without time zone default now(),
  updated_at timestamp without time zone default now()
);

create table public.venda_planos (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid not null,
  corretor_id uuid not null,
  sistema text default 'price'::text not null,
  valor_total numeric(14,2) not null,
  valor_entrada numeric(14,2) default 0 not null,
  num_parcelas integer not null,
  taxa_juros_mensal numeric(9,6) default 0 not null,
  indice_correcao text,
  data_primeira_parcela date not null,
  dia_vencimento integer,
  observacoes text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.vistoria_itens (
  id uuid default gen_random_uuid() not null,
  vistoria_id uuid not null,
  ambiente text not null,
  item text not null,
  estado text default 'bom'::text not null,
  observacao text,
  foto_urls text[] default '{}'::text[],
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.vistorias (
  id uuid default gen_random_uuid() not null,
  contrato_id uuid not null,
  corretor_id uuid not null,
  tipo text not null,
  status text default 'em_preenchimento'::text not null,
  data_vistoria date,
  observacoes_gerais text,
  assinado_por_corretor_em timestamp with time zone,
  assinado_por_inquilino_em timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.whatsapp_mensagens (
  id uuid default gen_random_uuid() not null,
  telefone text not null,
  direcao text not null,
  modelo text,
  conteudo text,
  wa_message_id text,
  status text,
  erro text,
  imovel_id uuid,
  solicitacao_id uuid,
  match_id uuid,
  created_at timestamp with time zone default now() not null
);

create table public.whatsapp_optout (
  telefone text not null,
  created_at timestamp with time zone default now() not null
);

-- Restricoes (pk, unique, check, fk)

alter table public.admin_users add constraint admin_users_pkey PRIMARY KEY (id);
alter table public.alertas_admin add constraint alertas_admin_pkey PRIMARY KEY (id);
alter table public.assinaturas add constraint assinaturas_pkey PRIMARY KEY (id);
alter table public.audit_log add constraint audit_log_pkey PRIMARY KEY (id);
alter table public.avaliacoes add constraint avaliacoes_pkey PRIMARY KEY (id);
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_pkey PRIMARY KEY (id);
alter table public.bid_opcoes add constraint bid_opcoes_pkey PRIMARY KEY (id);
alter table public.blocked_users add constraint blocked_users_pkey PRIMARY KEY (id);
alter table public.chamado_historico add constraint chamado_historico_pkey PRIMARY KEY (id);
alter table public.chamados add constraint chamados_pkey PRIMARY KEY (id);
alter table public.cities add constraint cities_pkey PRIMARY KEY (id);
alter table public.contrato_encargos add constraint contrato_encargos_pkey PRIMARY KEY (id);
alter table public.contrato_parcelas add constraint contrato_parcelas_pkey PRIMARY KEY (id);
alter table public.contrato_reajustes add constraint contrato_reajustes_pkey PRIMARY KEY (id);
alter table public.contratos add constraint contratos_pkey PRIMARY KEY (id);
alter table public.corretor_strikes add constraint corretor_strikes_pkey PRIMARY KEY (id);
alter table public.corretores add constraint corretores_pkey PRIMARY KEY (id);
alter table public.fichas_cadastrais add constraint fichas_cadastrais_pkey PRIMARY KEY (id);
alter table public.follow_ups add constraint follow_ups_pkey PRIMARY KEY (id);
alter table public.hub_canais add constraint hub_canais_pkey PRIMARY KEY (id);
alter table public.imoveis add constraint imoveis_pkey PRIMARY KEY (id);
alter table public.indices_economicos add constraint indices_economicos_pkey PRIMARY KEY (id);
alter table public.lancamentos add constraint lancamentos_pkey PRIMARY KEY (id);
alter table public.matches add constraint matches_pkey PRIMARY KEY (id);
alter table public.mensagens add constraint mensagens_pkey PRIMARY KEY (id);
alter table public.negociacao_historico add constraint negociacao_historico_pkey PRIMARY KEY (id);
alter table public.negociacoes add constraint negociacoes_pkey PRIMARY KEY (id);
alter table public.neighborhoods add constraint neighborhoods_pkey PRIMARY KEY (id);
alter table public.notificacoes add constraint notificacoes_pkey PRIMARY KEY (id);
alter table public.pagamentos add constraint pagamentos_pkey PRIMARY KEY (id);
alter table public.parcela_itens add constraint parcela_itens_pkey PRIMARY KEY (id);
alter table public.parcerias add constraint parcerias_pkey PRIMARY KEY (id);
alter table public.planos add constraint planos_pkey PRIMARY KEY (id);
alter table public.repasses add constraint repasses_pkey PRIMARY KEY (id);
alter table public.solicitacao_eventos add constraint solicitacao_eventos_pkey PRIMARY KEY (id);
alter table public.solicitacoes add constraint solicitacoes_pkey PRIMARY KEY (id);
alter table public.terms_acceptance add constraint terms_acceptance_pkey PRIMARY KEY (id);
alter table public.user_reputation add constraint user_reputation_pkey PRIMARY KEY (id);
alter table public.venda_planos add constraint venda_planos_pkey PRIMARY KEY (id);
alter table public.vistoria_itens add constraint vistoria_itens_pkey PRIMARY KEY (id);
alter table public.vistorias add constraint vistorias_pkey PRIMARY KEY (id);
alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_pkey PRIMARY KEY (id);
alter table public.whatsapp_optout add constraint whatsapp_optout_pkey PRIMARY KEY (telefone);
alter table public.assinaturas add constraint assinaturas_corretor_id_key UNIQUE (corretor_id);
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_token_key UNIQUE (token);
alter table public.contrato_reajustes add constraint contrato_reajustes_contrato_id_competencia_key UNIQUE (contrato_id, competencia);
alter table public.contratos add constraint contratos_portal_token_key UNIQUE (portal_token);
alter table public.corretores add constraint corretores_slug_key UNIQUE (slug);
alter table public.fichas_cadastrais add constraint fichas_cadastrais_token_key UNIQUE (token);
alter table public.hub_canais add constraint hub_canais_corretor_id_canal_key_key UNIQUE (corretor_id, canal_key);
alter table public.imoveis add constraint imoveis_autorizacao_token_key UNIQUE (autorizacao_token);
alter table public.imoveis add constraint imoveis_gestor_token_key UNIQUE (gestor_token);
alter table public.indices_economicos add constraint indices_economicos_indice_competencia_key UNIQUE (indice, competencia);
alter table public.pagamentos add constraint pagamentos_corretor_id_mes_referencia_key UNIQUE (corretor_id, mes_referencia);
alter table public.venda_planos add constraint venda_planos_contrato_id_key UNIQUE (contrato_id);
alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_wa_message_id_key UNIQUE (wa_message_id);
alter table public.avaliacoes add constraint avaliacoes_nota_agilidade_check CHECK (((nota_agilidade >= 1) AND (nota_agilidade <= 5)));
alter table public.avaliacoes add constraint avaliacoes_nota_comprometimento_check CHECK (((nota_comprometimento >= 1) AND (nota_comprometimento <= 5)));
alter table public.avaliacoes add constraint avaliacoes_nota_comunicacao_check CHECK (((nota_comunicacao >= 1) AND (nota_comunicacao <= 5)));
alter table public.avaliacoes add constraint avaliacoes_nota_organizacao_check CHECK (((nota_organizacao >= 1) AND (nota_organizacao <= 5)));
alter table public.avaliacoes add constraint avaliacoes_nota_profissionalismo_check CHECK (((nota_profissionalismo >= 1) AND (nota_profissionalismo <= 5)));
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_nota_check CHECK (((nota >= 1) AND (nota <= 5)));
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_origem_check CHECK ((origem = ANY (ARRAY['proprietario'::text, 'solicitante'::text])));
alter table public.chamado_historico add constraint chamado_historico_autor_check CHECK ((autor = ANY (ARRAY['corretor'::text, 'inquilino'::text, 'proprietario'::text, 'sistema'::text])));
alter table public.chamados add constraint chamados_aberto_por_check CHECK ((aberto_por = ANY (ARRAY['corretor'::text, 'inquilino'::text])));
alter table public.chamados add constraint chamados_categoria_check CHECK ((categoria = ANY (ARRAY['hidraulica'::text, 'eletrica'::text, 'estrutural'::text, 'pintura'::text, 'limpeza'::text, 'outro'::text])));
alter table public.chamados add constraint chamados_status_check CHECK ((status = ANY (ARRAY['aberto'::text, 'aprovado_corretor'::text, 'aprovado_proprietario'::text, 'em_execucao'::text, 'concluido'::text, 'recusado'::text])));
alter table public.chamados add constraint chamados_urgencia_check CHECK ((urgencia = ANY (ARRAY['baixa'::text, 'media'::text, 'alta'::text, 'urgente'::text])));
alter table public.contrato_encargos add constraint contrato_encargos_tipo_check CHECK ((tipo = ANY (ARRAY['aluguel'::text, 'condominio'::text, 'iptu'::text, 'seguro_incendio'::text, 'taxa_admin'::text, 'outro'::text])));
alter table public.contrato_encargos add constraint contrato_encargos_valor_check CHECK ((valor >= (0)::numeric));
alter table public.contrato_parcelas add constraint contrato_parcelas_status_check CHECK ((status = ANY (ARRAY['aberto'::text, 'pago'::text, 'atrasado'::text, 'isento'::text])));
alter table public.contrato_parcelas add constraint contrato_parcelas_tipo_check CHECK ((tipo = ANY (ARRAY['aluguel'::text, 'venda_parcela'::text, 'entrada'::text, 'balao'::text])));
alter table public.contratos add constraint contratos_dia_vencimento_check CHECK (((dia_vencimento >= 1) AND (dia_vencimento <= 31)));
alter table public.contratos add constraint contratos_status_check CHECK ((status = ANY (ARRAY['rascunho'::text, 'aguardando_assinatura'::text, 'ativo'::text, 'encerrado'::text, 'cancelado'::text])));
alter table public.contratos add constraint contratos_tipo_check CHECK ((tipo = ANY (ARRAY['locacao'::text, 'venda'::text])));
alter table public.corretores add constraint corretores_status_financeiro_check CHECK ((status_financeiro = ANY (ARRAY['normal'::text, 'inadimplente'::text, 'suspenso'::text])));
alter table public.fichas_cadastrais add constraint fichas_cadastrais_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'enviado'::text, 'aprovado'::text, 'reprovado'::text])));
alter table public.follow_ups add constraint follow_ups_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'enviado'::text, 'encerrado'::text])));
alter table public.lancamentos add constraint lancamentos_tipo_check CHECK ((tipo = ANY (ARRAY['entrada'::text, 'saida'::text])));
alter table public.lancamentos add constraint lancamentos_valor_check CHECK ((valor >= (0)::numeric));
alter table public.matches add constraint matches_kanban_stage_check CHECK ((kanban_stage = ANY (ARRAY['match'::text, 'contato'::text, 'visita'::text, 'proposta'::text, 'fechamento'::text])));
alter table public.matches add constraint matches_partnership_status_check CHECK ((partnership_status = ANY (ARRAY['pendente'::text, 'aceito'::text, 'concluido'::text, 'disputa'::text])));
alter table public.pagamentos add constraint pagamentos_forma_pagamento_check CHECK ((forma_pagamento = ANY (ARRAY['pix'::text, 'ted'::text, 'boleto'::text, 'outro'::text])));
alter table public.pagamentos add constraint pagamentos_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'pago'::text, 'atrasado'::text, 'isento'::text])));
alter table public.repasses add constraint repasses_status_check CHECK ((status = ANY (ARRAY['pendente'::text, 'realizado'::text, 'cancelado'::text])));
alter table public.venda_planos add constraint venda_planos_check CHECK ((valor_entrada < valor_total));
alter table public.venda_planos add constraint venda_planos_dia_vencimento_check CHECK (((dia_vencimento >= 1) AND (dia_vencimento <= 31)));
alter table public.venda_planos add constraint venda_planos_num_parcelas_check CHECK (((num_parcelas >= 1) AND (num_parcelas <= 600)));
alter table public.venda_planos add constraint venda_planos_sistema_check CHECK ((sistema = ANY (ARRAY['price'::text, 'sac'::text, 'sem_juros'::text])));
alter table public.venda_planos add constraint venda_planos_taxa_juros_mensal_check CHECK ((taxa_juros_mensal >= (0)::numeric));
alter table public.venda_planos add constraint venda_planos_valor_entrada_check CHECK ((valor_entrada >= (0)::numeric));
alter table public.venda_planos add constraint venda_planos_valor_total_check CHECK ((valor_total > (0)::numeric));
alter table public.vistoria_itens add constraint vistoria_itens_estado_check CHECK ((estado = ANY (ARRAY['otimo'::text, 'bom'::text, 'regular'::text, 'ruim'::text, 'danificado'::text, 'nao_aplicavel'::text])));
alter table public.vistorias add constraint vistorias_status_check CHECK ((status = ANY (ARRAY['em_preenchimento'::text, 'finalizada'::text])));
alter table public.vistorias add constraint vistorias_tipo_check CHECK ((tipo = ANY (ARRAY['entrada'::text, 'saida'::text])));
alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_direcao_check CHECK ((direcao = ANY (ARRAY['entrada'::text, 'saida'::text])));
alter table public.alertas_admin add constraint alertas_admin_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE CASCADE;
alter table public.alertas_admin add constraint alertas_admin_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON DELETE CASCADE;
alter table public.assinaturas add constraint assinaturas_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id);
alter table public.avaliacoes add constraint avaliacoes_avaliado_id_fkey FOREIGN KEY (avaliado_id) REFERENCES corretores(id);
alter table public.avaliacoes add constraint avaliacoes_avaliador_id_fkey FOREIGN KEY (avaliador_id) REFERENCES corretores(id);
alter table public.avaliacoes add constraint avaliacoes_negociacao_id_fkey FOREIGN KEY (negociacao_id) REFERENCES negociacoes(id);
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE SET NULL;
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_parceria_id_fkey FOREIGN KEY (parceria_id) REFERENCES parcerias(id) ON DELETE SET NULL;
alter table public.avaliacoes_cliente add constraint avaliacoes_cliente_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON DELETE SET NULL;
alter table public.bid_opcoes add constraint bid_opcoes_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.chamado_historico add constraint chamado_historico_chamado_id_fkey FOREIGN KEY (chamado_id) REFERENCES chamados(id) ON DELETE CASCADE;
alter table public.chamados add constraint chamados_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.chamados add constraint chamados_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.contrato_encargos add constraint contrato_encargos_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.contrato_encargos add constraint contrato_encargos_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.contrato_parcelas add constraint contrato_parcelas_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.contrato_parcelas add constraint contrato_parcelas_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.contrato_reajustes add constraint contrato_reajustes_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.contrato_reajustes add constraint contrato_reajustes_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.contratos add constraint contratos_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.contratos add constraint contratos_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE SET NULL;
alter table public.contratos add constraint contratos_parceria_id_fkey FOREIGN KEY (parceria_id) REFERENCES parcerias(id) ON DELETE SET NULL;
alter table public.corretor_strikes add constraint corretor_strikes_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.corretor_strikes add constraint corretor_strikes_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE SET NULL;
alter table public.fichas_cadastrais add constraint fichas_cadastrais_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.fichas_cadastrais add constraint fichas_cadastrais_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE SET NULL;
alter table public.fichas_cadastrais add constraint fichas_cadastrais_negociacao_id_fkey FOREIGN KEY (negociacao_id) REFERENCES negociacoes(id) ON DELETE SET NULL;
alter table public.follow_ups add constraint follow_ups_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.follow_ups add constraint follow_ups_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON DELETE CASCADE;
alter table public.hub_canais add constraint hub_canais_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.imoveis add constraint imoveis_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE SET NULL;
alter table public.imoveis add constraint imoveis_neighborhood_id_fkey FOREIGN KEY (neighborhood_id) REFERENCES neighborhoods(id);
alter table public.lancamentos add constraint lancamentos_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE SET NULL;
alter table public.lancamentos add constraint lancamentos_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.lancamentos add constraint lancamentos_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE SET NULL;
alter table public.matches add constraint matches_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE CASCADE;
alter table public.matches add constraint matches_property_corretor_id_fkey FOREIGN KEY (property_corretor_id) REFERENCES corretores(id);
alter table public.matches add constraint matches_request_corretor_id_fkey FOREIGN KEY (request_corretor_id) REFERENCES corretores(id);
alter table public.matches add constraint matches_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON DELETE CASCADE;
alter table public.mensagens add constraint mensagens_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.mensagens add constraint mensagens_negociacao_id_fkey FOREIGN KEY (negociacao_id) REFERENCES negociacoes(id) ON DELETE CASCADE;
alter table public.mensagens add constraint mensagens_parceria_id_fkey FOREIGN KEY (parceria_id) REFERENCES parcerias(id);
alter table public.mensagens add constraint mensagens_remetente_id_fkey FOREIGN KEY (remetente_id) REFERENCES corretores(id);
alter table public.negociacao_historico add constraint negociacao_historico_movido_por_fkey FOREIGN KEY (movido_por) REFERENCES corretores(id);
alter table public.negociacao_historico add constraint negociacao_historico_negociacao_id_fkey FOREIGN KEY (negociacao_id) REFERENCES negociacoes(id) ON DELETE CASCADE;
alter table public.negociacoes add constraint negociacoes_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.negociacoes add constraint negociacoes_parceria_id_fkey FOREIGN KEY (parceria_id) REFERENCES parcerias(id) ON DELETE CASCADE;
alter table public.neighborhoods add constraint neighborhoods_city_id_fkey FOREIGN KEY (city_id) REFERENCES cities(id);
alter table public.notificacoes add constraint notificacoes_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id);
alter table public.notificacoes add constraint notificacoes_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id);
alter table public.notificacoes add constraint notificacoes_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id);
alter table public.pagamentos add constraint pagamentos_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.parcela_itens add constraint parcela_itens_parcela_id_fkey FOREIGN KEY (parcela_id) REFERENCES contrato_parcelas(id) ON DELETE CASCADE;
alter table public.parcerias add constraint parcerias_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.parcerias add constraint parcerias_corretor_proponente_id_fkey FOREIGN KEY (corretor_proponente_id) REFERENCES corretores(id);
alter table public.parcerias add constraint parcerias_corretor_receptor_id_fkey FOREIGN KEY (corretor_receptor_id) REFERENCES corretores(id);
alter table public.parcerias add constraint parcerias_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
alter table public.repasses add constraint repasses_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.repasses add constraint repasses_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.solicitacao_eventos add constraint solicitacao_eventos_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON DELETE CASCADE;
alter table public.solicitacoes add constraint solicitacoes_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE SET NULL;
alter table public.solicitacoes add constraint solicitacoes_neighborhood_id_fkey FOREIGN KEY (neighborhood_id) REFERENCES neighborhoods(id);
alter table public.venda_planos add constraint venda_planos_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.venda_planos add constraint venda_planos_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.vistoria_itens add constraint vistoria_itens_vistoria_id_fkey FOREIGN KEY (vistoria_id) REFERENCES vistorias(id) ON DELETE CASCADE;
alter table public.vistorias add constraint vistorias_contrato_id_fkey FOREIGN KEY (contrato_id) REFERENCES contratos(id) ON DELETE CASCADE;
alter table public.vistorias add constraint vistorias_corretor_id_fkey FOREIGN KEY (corretor_id) REFERENCES corretores(id) ON DELETE CASCADE;
alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_imovel_id_fkey FOREIGN KEY (imovel_id) REFERENCES imoveis(id) ON DELETE SET NULL;
alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL;
alter table public.whatsapp_mensagens add constraint whatsapp_mensagens_solicitacao_id_fkey FOREIGN KEY (solicitacao_id) REFERENCES solicitacoes(id) ON DELETE SET NULL;

-- Indices

CREATE UNIQUE INDEX bid_opcoes_corretor_uniq ON public.bid_opcoes USING btree (corretor_id, categoria, valor) WHERE (corretor_id IS NOT NULL);
CREATE UNIQUE INDEX bid_opcoes_sistema_uniq ON public.bid_opcoes USING btree (categoria, valor) WHERE (corretor_id IS NULL);
CREATE INDEX idx_bid_opcoes_cat ON public.bid_opcoes USING btree (categoria);
CREATE INDEX idx_chamado_hist_chamado ON public.chamado_historico USING btree (chamado_id);
CREATE INDEX idx_chamados_contrato ON public.chamados USING btree (contrato_id);
CREATE INDEX idx_chamados_corretor ON public.chamados USING btree (corretor_id);
CREATE INDEX idx_chamados_prop_token ON public.chamados USING btree (proprietario_token);
CREATE INDEX idx_chamados_status ON public.chamados USING btree (status);
CREATE INDEX cities_active_name_idx ON public.cities USING btree (active, name);
CREATE UNIQUE INDEX cities_slug_state_uniq ON public.cities USING btree (slug, state);
CREATE INDEX idx_contrato_encargos_contrato ON public.contrato_encargos USING btree (contrato_id) WHERE ativo;
CREATE INDEX idx_parcelas_contrato_id ON public.contrato_parcelas USING btree (contrato_id);
CREATE INDEX idx_parcelas_contrato_num ON public.contrato_parcelas USING btree (contrato_id, numero_parcela);
CREATE INDEX idx_parcelas_corretor_id ON public.contrato_parcelas USING btree (corretor_id);
CREATE INDEX idx_parcelas_status ON public.contrato_parcelas USING btree (status);
CREATE INDEX idx_contratos_corretor_id ON public.contratos USING btree (corretor_id);
CREATE INDEX idx_contratos_imovel_id ON public.contratos USING btree (imovel_id);
CREATE INDEX idx_contratos_portal_token ON public.contratos USING btree (portal_token);
CREATE INDEX idx_contratos_status ON public.contratos USING btree (status);
CREATE INDEX idx_contratos_tipo ON public.contratos USING btree (tipo);
CREATE INDEX idx_corretores_cidade ON public.corretores USING btree (city);
CREATE INDEX idx_corretores_creci ON public.corretores USING btree (creci);
CREATE INDEX idx_corretores_plano ON public.corretores USING btree (plano);
CREATE INDEX idx_hub_canais_corretor ON public.hub_canais USING btree (corretor_id);
CREATE INDEX idx_imoveis_cidade ON public.imoveis USING btree (cidade);
CREATE INDEX idx_imoveis_corretor ON public.imoveis USING btree (corretor_id);
CREATE INDEX idx_imoveis_corretor_atrib ON public.imoveis USING btree (corretor_id, atribuido_em);
CREATE INDEX idx_imoveis_corretor_status ON public.imoveis USING btree (corretor_id, status);
CREATE INDEX idx_imoveis_quartos ON public.imoveis USING btree (quartos, banheiros, vagas);
CREATE INDEX idx_imoveis_status ON public.imoveis USING btree (status, matching_ativo);
CREATE INDEX idx_imoveis_valor ON public.imoveis USING btree (valor);
CREATE INDEX idx_indices_lookup ON public.indices_economicos USING btree (indice, competencia DESC);
CREATE INDEX idx_lancamentos_contrato ON public.lancamentos USING btree (contrato_id);
CREATE INDEX idx_lancamentos_corretor_data ON public.lancamentos USING btree (corretor_id, data DESC);
CREATE UNIQUE INDEX lancamentos_origem_uniq ON public.lancamentos USING btree (origem_tabela, origem_id) WHERE (origem_id IS NOT NULL);
CREATE INDEX idx_matches_imovel ON public.matches USING btree (imovel_id);
CREATE INDEX idx_matches_score ON public.matches USING btree (score DESC);
CREATE INDEX idx_matches_solicitacao ON public.matches USING btree (solicitacao_id);
CREATE INDEX idx_matches_status ON public.matches USING btree (status, score DESC);
CREATE INDEX idx_mensagens_corretor_id ON public.mensagens USING btree (corretor_id);
CREATE INDEX idx_mensagens_lida ON public.mensagens USING btree (lida, negociacao_id);
CREATE INDEX idx_msgs_lida ON public.mensagens USING btree (lida) WHERE (lida = false);
CREATE INDEX idx_msgs_negociacao ON public.mensagens USING btree (negociacao_id);
CREATE INDEX idx_negociacoes_corretor_id ON public.negociacoes USING btree (corretor_id);
CREATE INDEX neighborhoods_city_active_idx ON public.neighborhoods USING btree (city_id, active);
CREATE UNIQUE INDEX neighborhoods_city_slug_uniq ON public.neighborhoods USING btree (city_id, slug);
CREATE INDEX idx_pagamentos_corretor_mes ON public.pagamentos USING btree (corretor_id, mes_referencia);
CREATE INDEX idx_pagamentos_status ON public.pagamentos USING btree (status);
CREATE INDEX idx_pagamentos_vencimento ON public.pagamentos USING btree (data_vencimento);
CREATE INDEX idx_parcela_itens_parcela ON public.parcela_itens USING btree (parcela_id);
CREATE INDEX idx_parcerias_corretor_id ON public.parcerias USING btree (corretor_id);
CREATE INDEX idx_repasses_competencia ON public.repasses USING btree (competencia);
CREATE INDEX idx_repasses_corretor_id ON public.repasses USING btree (corretor_id);
CREATE INDEX idx_repasses_status ON public.repasses USING btree (status);
CREATE INDEX sol_eventos_sol_idx ON public.solicitacao_eventos USING btree (solicitacao_id, created_at DESC);
CREATE INDEX sol_eventos_tipo_idx ON public.solicitacao_eventos USING btree (tipo);
CREATE INDEX idx_sol_cidade ON public.solicitacoes USING btree (cidade, status);
CREATE INDEX idx_sol_corretor ON public.solicitacoes USING btree (corretor_id);
CREATE INDEX idx_solicitacoes_corretor_atrib ON public.solicitacoes USING btree (corretor_id, atribuido_em);
CREATE INDEX idx_solicitacoes_corretor_status ON public.solicitacoes USING btree (corretor_id, status);
CREATE INDEX idx_solicitacoes_kanban ON public.solicitacoes USING btree (corretor_id, kanban_coluna);
CREATE INDEX idx_vistoria_itens ON public.vistoria_itens USING btree (vistoria_id);
CREATE INDEX idx_vistorias_contrato ON public.vistorias USING btree (contrato_id);
CREATE INDEX idx_vistorias_corretor ON public.vistorias USING btree (corretor_id);
CREATE INDEX idx_whatsapp_mensagens_tel ON public.whatsapp_mensagens USING btree (telefone, created_at DESC);

-- Funcoes

CREATE OR REPLACE FUNCTION public.confirmar_usuario_teste()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  NEW.email_confirmed_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO public.corretores (id, email, full_name, slug, creci_status, plano, is_active)
  VALUES (
    NEW.id, NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Novo Corretor'),
    LOWER(REGEXP_REPLACE(COALESCE(NEW.raw_user_meta_data->>'full_name','corretor'),'[^a-zA-Z0-9]','-','g')) || '-' || SUBSTRING(NEW.id::text,1,6),
    'pendente', 'free', false
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user_onboarding()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_slug text;
BEGIN
  IF NEW.raw_user_meta_data->>'creci' IS NULL THEN
    RETURN NEW;
  END IF;
  IF EXISTS (SELECT 1 FROM public.corretores WHERE id = NEW.id) THEN
    RETURN NEW;
  END IF;
  v_slug := COALESCE(NEW.raw_user_meta_data->>'slug', NEW.id::text);
  INSERT INTO public.corretores (
    id, full_name, email, phone, creci, estado_creci, creci_status,
    tipo, nome_imobiliaria, cidade, slug, plano, is_active, matching_ativo
  ) VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'creci',
    NEW.raw_user_meta_data->>'estado_creci',
    'pendente',
    COALESCE(NEW.raw_user_meta_data->>'tipo', 'PF'),
    NEW.raw_user_meta_data->>'nome_imobiliaria',
    NEW.raw_user_meta_data->>'cidade',
    v_slug,
    'free',
    true,
    false
  ) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.imoveis_exige_autorizacao()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if old.status = 'aguardando_assinatura' and new.status in ('ativo', 'disponivel') and coalesce(new.authorization_status, '') <> 'autorizada' and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Imovel so pode ser ativado apos a autorizacao do proprietario (PRD 3.2)';
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.matches_preenche_corretores()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  select corretor_id into new.property_corretor_id from imoveis where id = new.imovel_id;
  select corretor_id into new.request_corretor_id from solicitacoes where id = new.solicitacao_id;
  new.is_partnership := new.property_corretor_id is distinct from new.request_corretor_id;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.notificar_creci_status()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
    BEGIN
      IF OLD.creci_status IS DISTINCT FROM NEW.creci_status THEN
        IF NEW.creci_status = 'ativo' THEN
          INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
          VALUES (NEW.id, 'sistema', 'CRECI aprovado!',
            'Seu credenciamento foi aprovado pela equipe BID. Bem-vindo à plataforma!',
            false, jsonb_build_object('redirect', '/credenciamento'));
        ELSIF NEW.creci_status = 'suspenso' THEN
          INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
          VALUES (NEW.id, 'sistema', 'Credenciamento suspenso',
            'Seu credenciamento foi suspenso. Entre em contato com o suporte.',
            false, jsonb_build_object('redirect', '/credenciamento'));
        END IF;
      END IF;
      RETURN NEW;
    END;
    $function$
;

CREATE OR REPLACE FUNCTION public.notificar_nova_parceria()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
    DECLARE v_nome_proponente text;
    BEGIN
      SELECT full_name INTO v_nome_proponente FROM public.corretores WHERE id = NEW.corretor_proponente_id;
      INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
      VALUES (NEW.corretor_receptor_id, 'parceria', 'Proposta de parceria recebida!',
        COALESCE(v_nome_proponente,'Um corretor') || ' propôs uma parceria com você. Acesse Matches para aceitar.',
        false, jsonb_build_object('parceria_id', NEW.id, 'redirect', '/matches'));
      RETURN NEW;
    END;
    $function$
;

CREATE OR REPLACE FUNCTION public.notificar_nova_solicitacao_publica()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
    BEGIN
      IF NEW.corretor_id IS NOT NULL AND NEW.cliente_nome IS NOT NULL AND NEW.cliente_phone IS NOT NULL THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
        VALUES (NEW.corretor_id, 'lead', 'Novo lead recebido!',
          COALESCE(NEW.cliente_nome,'Cliente') || ' entrou em contato pela sua página pública.',
          false, jsonb_build_object('solicitacao_id', NEW.id, 'redirect', '/solicitacoes'));
      END IF;
      RETURN NEW;
    END;
    $function$
;

CREATE OR REPLACE FUNCTION public.notificar_novo_match()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
    DECLARE
      v_corretor_imovel uuid;
      v_corretor_sol uuid;
      v_titulo_imovel text;
      v_nome_cliente text;
    BEGIN
      SELECT corretor_id, titulo INTO v_corretor_imovel, v_titulo_imovel
        FROM public.imoveis WHERE id = NEW.imovel_id;
      SELECT corretor_id, cliente_nome INTO v_corretor_sol, v_nome_cliente
        FROM public.solicitacoes WHERE id = NEW.solicitacao_id;

      IF v_corretor_imovel IS NOT NULL THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
        VALUES (v_corretor_imovel, 'match', 'Novo match externo!',
          'Seu imóvel "' || COALESCE(v_titulo_imovel,'') || '" gerou um match com score ' || NEW.score || '%.',
          false, jsonb_build_object('match_id', NEW.id, 'score', NEW.score, 'redirect', '/matches'));
      END IF;

      IF v_corretor_sol IS NOT NULL AND v_corretor_sol != v_corretor_imovel THEN
        INSERT INTO public.notificacoes (corretor_id, tipo, titulo, mensagem, lida, metadata)
        VALUES (v_corretor_sol, 'match', 'Novo match para seu cliente!',
          'A solicitação de ' || COALESCE(v_nome_cliente,'cliente') || ' gerou um match com score ' || NEW.score || '%.',
          false, jsonb_build_object('match_id', NEW.id, 'score', NEW.score, 'redirect', '/matches'));
      END IF;
      RETURN NEW;
    END;
    $function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.update_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$function$
;

-- Gatilhos

CREATE TRIGGER set_corretores_updated_at BEFORE UPDATE ON public.corretores FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_contratos_updated_at BEFORE UPDATE ON public.contratos FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_imoveis_exige_autorizacao BEFORE UPDATE OF status ON public.imoveis FOR EACH ROW EXECUTE FUNCTION imoveis_exige_autorizacao();
CREATE TRIGGER trg_matches_corretores BEFORE INSERT OR UPDATE OF imovel_id, solicitacao_id ON public.matches FOR EACH ROW EXECUTE FUNCTION matches_preenche_corretores();
CREATE TRIGGER trg_repasses_updated_at BEFORE UPDATE ON public.repasses FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trigger_notificar_creci AFTER UPDATE OF creci_status ON public.corretores FOR EACH ROW EXECUTE FUNCTION notificar_creci_status();
CREATE TRIGGER trigger_notificar_parceria AFTER INSERT ON public.parcerias FOR EACH ROW EXECUTE FUNCTION notificar_nova_parceria();

-- RLS

alter table public.admin_users enable row level security;
alter table public.alertas_admin enable row level security;
alter table public.assinaturas enable row level security;
alter table public.audit_log enable row level security;
alter table public.avaliacoes enable row level security;
alter table public.avaliacoes_cliente enable row level security;
alter table public.bid_opcoes enable row level security;
alter table public.blocked_users enable row level security;
alter table public.chamado_historico enable row level security;
alter table public.chamados enable row level security;
alter table public.cities enable row level security;
alter table public.contrato_encargos enable row level security;
alter table public.contrato_parcelas enable row level security;
alter table public.contrato_reajustes enable row level security;
alter table public.contratos enable row level security;
alter table public.corretor_strikes enable row level security;
alter table public.corretores enable row level security;
alter table public.fichas_cadastrais enable row level security;
alter table public.follow_ups enable row level security;
alter table public.hub_canais enable row level security;
alter table public.imoveis enable row level security;
alter table public.indices_economicos enable row level security;
alter table public.lancamentos enable row level security;
alter table public.matches enable row level security;
alter table public.mensagens enable row level security;
alter table public.negociacao_historico enable row level security;
alter table public.negociacoes enable row level security;
alter table public.neighborhoods enable row level security;
alter table public.notificacoes enable row level security;
alter table public.pagamentos enable row level security;
alter table public.parcela_itens enable row level security;
alter table public.parcerias enable row level security;
alter table public.planos enable row level security;
alter table public.repasses enable row level security;
alter table public.solicitacao_eventos enable row level security;
alter table public.solicitacoes enable row level security;
alter table public.terms_acceptance enable row level security;
alter table public.user_reputation enable row level security;
alter table public.venda_planos enable row level security;
alter table public.vistoria_itens enable row level security;
alter table public.vistorias enable row level security;
alter table public.whatsapp_mensagens enable row level security;
alter table public.whatsapp_optout enable row level security;

-- Politicas

create policy corretor_le_propria_assinatura on public.assinaturas as PERMISSIVE for SELECT to public
  using ((auth.uid() = corretor_id));
create policy corretor_ve_propria_assinatura on public.assinaturas as PERMISSIVE for ALL to public
  using ((auth.uid() = corretor_id));
create policy avaliacoes_cliente_dono on public.avaliacoes_cliente as PERMISSIVE for SELECT to public
  using ((corretor_id = auth.uid()));
create policy delete_bid_opcoes on public.bid_opcoes as PERMISSIVE for DELETE to public
  using (((corretor_id = auth.uid()) AND (sistema = false)));
create policy read_bid_opcoes on public.bid_opcoes as PERMISSIVE for SELECT to public
  using (((corretor_id IS NULL) OR (corretor_id = auth.uid())));
create policy update_bid_opcoes on public.bid_opcoes as PERMISSIVE for UPDATE to public
  using (((corretor_id = auth.uid()) AND (sistema = false)));
create policy write_bid_opcoes on public.bid_opcoes as PERMISSIVE for INSERT to public
  with check ((corretor_id = auth.uid()));
create policy chamado_hist_corretor on public.chamado_historico as PERMISSIVE for SELECT to public
  using ((chamado_id IN ( SELECT chamados.id
   FROM chamados
  WHERE (chamados.corretor_id = auth.uid()))));
create policy chamado_hist_service on public.chamado_historico as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy chamados_corretor_all on public.chamados as PERMISSIVE for ALL to public
  using ((auth.uid() = corretor_id));
create policy chamados_service_all on public.chamados as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy cities_select_all on public.cities as PERMISSIVE for SELECT to public
  using (true);
create policy cities_service_role_all on public.cities as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy own_contrato_encargos on public.contrato_encargos as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()))
  with check ((corretor_id = auth.uid()));
create policy corretor_owns_parcela on public.contrato_parcelas as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()));
create policy own_contrato_reajustes on public.contrato_reajustes as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()))
  with check ((corretor_id = auth.uid()));
create policy corretor_owns_contrato on public.contratos as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()));
create policy corretor_strikes_dono on public.corretor_strikes as PERMISSIVE for SELECT to public
  using ((corretor_id = auth.uid()));
create policy corretores_public_site_select on public.corretores as PERMISSIVE for SELECT to anon, authenticated
  using (((site_ativo = true) AND (is_active = true)));
create policy corretores_select_own on public.corretores as PERMISSIVE for SELECT to public
  using ((auth.uid() = id));
create policy corretores_service_role_all on public.corretores as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy corretores_update_own on public.corretores as PERMISSIVE for UPDATE to public
  using ((auth.uid() = id));
create policy corretor_gerencia_fichas on public.fichas_cadastrais as PERMISSIVE for ALL to public
  using ((auth.uid() = corretor_id));
create policy fichas_dono_select on public.fichas_cadastrais as PERMISSIVE for SELECT to authenticated
  using ((corretor_id = auth.uid()));
create policy corretor_le_follow_ups on public.follow_ups as PERMISSIVE for SELECT to public
  using ((auth.uid() = corretor_id));
create policy corretor_own_hub_canais on public.hub_canais as PERMISSIVE for ALL to public
  using ((auth.uid() = corretor_id))
  with check ((auth.uid() = corretor_id));
create policy imoveis_owner on public.imoveis as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()));
create policy read_indices on public.indices_economicos as PERMISSIVE for SELECT to public
  using ((auth.role() = 'authenticated'::text));
create policy own_lancamentos on public.lancamentos as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()))
  with check ((corretor_id = auth.uid()));
create policy matches_visible on public.matches as PERMISSIVE for SELECT to public
  using (((imovel_id IN ( SELECT imoveis.id
   FROM imoveis
  WHERE (imoveis.corretor_id = auth.uid()))) OR (solicitacao_id IN ( SELECT solicitacoes.id
   FROM solicitacoes
  WHERE (solicitacoes.corretor_id = auth.uid())))));
create policy mensagens_insert on public.mensagens as PERMISSIVE for INSERT to authenticated
  with check (((remetente_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM negociacoes n
  WHERE ((n.id = mensagens.negociacao_id) AND (n.corretor_id = auth.uid()))))));
create policy mensagens_participante on public.mensagens as PERMISSIVE for ALL to public
  using ((parceria_id IN ( SELECT parcerias.id
   FROM parcerias
  WHERE ((parcerias.corretor_proponente_id = auth.uid()) OR (parcerias.corretor_receptor_id = auth.uid())))));
create policy mensagens_select on public.mensagens as PERMISSIVE for SELECT to authenticated
  using ((EXISTS ( SELECT 1
   FROM negociacoes n
  WHERE ((n.id = mensagens.negociacao_id) AND (n.corretor_id = auth.uid())))));
create policy mensagens_update on public.mensagens as PERMISSIVE for UPDATE to authenticated
  using ((EXISTS ( SELECT 1
   FROM negociacoes n
  WHERE ((n.id = mensagens.negociacao_id) AND (n.corretor_id = auth.uid())))));
create policy negociacoes_dono_delete on public.negociacoes as PERMISSIVE for DELETE to public
  using ((corretor_id = auth.uid()));
create policy negociacoes_dono_select on public.negociacoes as PERMISSIVE for SELECT to public
  using ((corretor_id = auth.uid()));
create policy negociacoes_dono_update on public.negociacoes as PERMISSIVE for UPDATE to public
  using ((corretor_id = auth.uid()))
  with check ((corretor_id = auth.uid()));
create policy neighborhoods_select_all on public.neighborhoods as PERMISSIVE for SELECT to public
  using (true);
create policy neighborhoods_service_role_all on public.neighborhoods as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy corretor_le_notificacoes on public.notificacoes as PERMISSIVE for ALL to public
  using ((auth.uid() = corretor_id));
create policy pagamentos_corretor_select on public.pagamentos as PERMISSIVE for SELECT to public
  using ((auth.uid() = corretor_id));
create policy pagamentos_service_all on public.pagamentos as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy own_parcela_itens on public.parcela_itens as PERMISSIVE for ALL to public
  using ((EXISTS ( SELECT 1
   FROM contrato_parcelas p
  WHERE ((p.id = parcela_itens.parcela_id) AND (p.corretor_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM contrato_parcelas p
  WHERE ((p.id = parcela_itens.parcela_id) AND (p.corretor_id = auth.uid())))));
create policy parcerias_participante on public.parcerias as PERMISSIVE for SELECT to public
  using (((corretor_proponente_id = auth.uid()) OR (corretor_receptor_id = auth.uid())));
create policy planos_select_all on public.planos as PERMISSIVE for SELECT to public
  using (true);
create policy planos_service_all on public.planos as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy corretor_owns_repasse on public.repasses as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()));
create policy sol_eventos_select_own on public.solicitacao_eventos as PERMISSIVE for SELECT to public
  using ((EXISTS ( SELECT 1
   FROM solicitacoes s
  WHERE ((s.id = solicitacao_eventos.solicitacao_id) AND (s.corretor_id = auth.uid())))));
create policy sol_eventos_service_all on public.solicitacao_eventos as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy sol_owner on public.solicitacoes as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()));
create policy own_venda_planos on public.venda_planos as PERMISSIVE for ALL to public
  using ((corretor_id = auth.uid()))
  with check ((corretor_id = auth.uid()));
create policy vistoria_itens_corretor on public.vistoria_itens as PERMISSIVE for ALL to public
  using ((vistoria_id IN ( SELECT vistorias.id
   FROM vistorias
  WHERE (vistorias.corretor_id = auth.uid()))));
create policy vistoria_itens_service on public.vistoria_itens as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));
create policy vistorias_corretor_all on public.vistorias as PERMISSIVE for ALL to public
  using ((auth.uid() = corretor_id));
create policy vistorias_service_all on public.vistorias as PERMISSIVE for ALL to public
  using ((auth.role() = 'service_role'::text));

-- Privilegios por coluna (visitante em corretores)

revoke select on public.corretores from anon;

grant INSERT (areas_atuacao, avatar_url, bairros_atuacao, bio, city, created_at, creci, creci_estado, creci_status, creci_tipo, creci_validado_em, deals_closed, email, facebook, full_name, id, imobiliaria_nome, instagram, is_active, leads_bloqueados_ate, linkedin, nome, nota_media, partnership_score, phone, plano, plano_ativo_desde, role, score, score_a, score_calculado_em, score_q, score_v, site_ativo, site_boas_vindas, site_modelo, site_slug_custom, slug, status_financeiro, strike_em, strikes, tipo_imovel_foco, total_avaliacoes, updated_at, whatsapp) on public.corretores to anon;
grant REFERENCES (areas_atuacao, avatar_url, bairros_atuacao, bio, city, created_at, creci, creci_estado, creci_status, creci_tipo, creci_validado_em, deals_closed, email, facebook, full_name, id, imobiliaria_nome, instagram, is_active, leads_bloqueados_ate, linkedin, nome, nota_media, partnership_score, phone, plano, plano_ativo_desde, role, score, score_a, score_calculado_em, score_q, score_v, site_ativo, site_boas_vindas, site_modelo, site_slug_custom, slug, status_financeiro, strike_em, strikes, tipo_imovel_foco, total_avaliacoes, updated_at, whatsapp) on public.corretores to anon;
grant SELECT (avatar_url, bio, city, creci, deals_closed, facebook, full_name, id, instagram, is_active, linkedin, nota_media, phone, plano, site_ativo, site_boas_vindas, site_modelo, slug, total_avaliacoes, updated_at) on public.corretores to anon;
grant UPDATE (areas_atuacao, avatar_url, bairros_atuacao, bio, city, created_at, creci, creci_estado, creci_status, creci_tipo, creci_validado_em, deals_closed, email, facebook, full_name, id, imobiliaria_nome, instagram, is_active, leads_bloqueados_ate, linkedin, nome, nota_media, partnership_score, phone, plano, plano_ativo_desde, role, score, score_a, score_calculado_em, score_q, score_v, site_ativo, site_boas_vindas, site_modelo, site_slug_custom, slug, status_financeiro, strike_em, strikes, tipo_imovel_foco, total_avaliacoes, updated_at, whatsapp) on public.corretores to anon;
