# BID — Mapa de Domínio e Dados

> Entidades, relacionamentos, responsabilidade de cada domínio, regras multi-tenant e permissões.
> Última revisão: 2026-12-11 (homologação: regras da §7 confirmadas pelo usuário). Antes: 2026-12-10 (fim da Fase 5; o inventário da §1 é o retrato de 02/12, as tabelas e colunas novas das Fases 2 a 5 estão na §3). Banco de referência: Supabase `glybcgawwsmztrkrnajx` (BID novo).
> Legenda: ✅ implementado · 🟡 parcial · 🔴 necessário · 🔵 futuro

---

## 1. Inventário atual (42 tabelas)

Formato: `tabela` (linhas em 02/12, políticas RLS). Nenhuma tabela está sem RLS. As que têm 0 políticas ficam fechadas e são acessadas só pela service role.

| Domínio | Tabelas |
|---|---|
| Identidade / plataforma | `corretores` (5, 4p) · `admin_users` (1, 0p) · `planos` (4, 2p) · `assinaturas` (0, 2p) · `pagamentos` (0, 2p) · `audit_log` (10, 0p) · `terms_acceptance` (0, 0p) · `blocked_users` (0, 0p) · `user_reputation` (0, 0p) · `corretor_strikes` (0, 1p) |
| Localidades | `cities` (5, 2p) · `neighborhoods` (37, 2p) · `bid_opcoes` (27, 4p) |
| Marketplace | `imoveis` (56, 1p; 72 colunas) · `solicitacoes` (85, 1p) · `matches` (12, 1p) · `alertas_admin` (0, 0p) |
| CRM / parcerias | `parcerias` (1, 1p) · `negociacoes` (3, 3p) · `negociacao_historico` (2, 0p) · `mensagens` (0, 4p) · `solicitacao_eventos` (9, 2p) · `follow_ups` (7, 1p) · `avaliacoes` (0, 0p) · `avaliacoes_cliente` (0, 1p) · `notificacoes` (120, 1p) |
| ERP / locação | `contratos` (1, 1p) · `contrato_parcelas` · `parcela_itens` · `contrato_encargos` · `contrato_reajustes` · `contrato_checklist` (0041) · `cobranca_lembretes` (0041) · `regua_cobranca` (0042) · `regua_cobranca_envios` (0042) · `acordos` (0043; parcelas tipo `acordo` em `contrato_parcelas`) · `venda_planos` · `repasses` · `lancamentos` (sem uso) · `chamados` · `chamado_historico` · `vistorias` · `vistoria_itens` · `fichas_cadastrais` · `indices_economicos` (93) |
| Canais | `hub_canais` · `whatsapp_mensagens` (4, 0p) · `whatsapp_optout` (0, 0p) |

**Funções e gatilhos que existem hoje:**
- `handle_new_user` / `handle_new_user_onboarding`: criam o corretor no cadastro.
- `matches_preenche_corretores`: preenche os dois corretores do match.
- `imoveis_exige_autorizacao`: bloqueia a ativação sem autorização do proprietário.
- `notificar_creci_status` e `notificar_nova_parceria`.
- `set_updated_at` / `update_updated_at`.

Os gatilhos `notificar_novo_match` e `notificar_nova_solicitacao_publica` foram desligados em 02/12 porque duplicavam avisos. As funções continuam no banco, sem uso.

---

## 2. Diagrama de entidades — hoje

```mermaid
erDiagram
  corretores ||--o{ imoveis : "corretor_id"
  corretores ||--o{ solicitacoes : "corretor_id"
  imoveis ||--o{ matches : ""
  solicitacoes ||--o{ matches : ""
  matches ||--o| parcerias : "match_id"
  parcerias ||--o{ negociacoes : "1 por lado"
  negociacoes ||--o{ negociacao_historico : ""
  parcerias ||--o{ mensagens : ""
  solicitacoes ||--o{ solicitacao_eventos : ""
  solicitacoes ||--o{ follow_ups : ""
  corretores ||--o{ contratos : ""
  imoveis ||--o{ contratos : ""
  contratos ||--o{ contrato_parcelas : ""
  contratos ||--o{ repasses : ""
  contratos ||--o{ vistorias : ""
  contratos ||--o{ chamados : ""
  corretores ||--o{ notificacoes : ""
  cities ||--o{ neighborhoods : ""
```

**A lacuna central:** não existe entidade **Pessoa**. O cliente, o proprietário e o locatário estão como texto dentro de outras tabelas:

| Papel | Onde está hoje |
|---|---|
| Cliente comprador ou locatário | `solicitacoes.cliente_nome/phone/email` |
| Proprietário | `imoveis.prop_nome/cpf_cnpj/whatsapp/email/rg/...` (13 colunas) |
| Locatário ou comprador no contrato | `contratos.cliente_nome/cpf_cnpj/email/whatsapp` |
| Candidato a locação | `fichas_cadastrais.nome/cpf/...` |

Consequência: a mesma pessoa que pede um imóvel, depois vende o seu e depois aluga vira 3 registros sem ligação. Não há histórico de relacionamento.

---

## 3. Modelo-alvo

### 3.1 Núcleo compartilhado

| Entidade | Tabela-alvo | Dono (módulo) | Usada por | Status |
|---|---|---|---|---|
| Organização (corretor autônomo = organização de 1) | `organizacoes` | core/tenancy | todos | ✅ (0003) |
| Filial | `filiais` | core/tenancy | equipe, relatórios | 🔵 |
| Equipe | `equipes` | core/tenancy | crm, comissões | 🔵 |
| Membro (vínculo usuário ↔ organização, com papel) | `membros` | core/tenancy | todos | ✅ (0003) |
| Usuário / corretor (perfil profissional) | `corretores` (mantida) | core/auth | todos | ✅ |
| Pessoa **da organização** (contato: nome, documento, telefone, observações privadas, consentimentos) — é também o relacionamento comercial com aquela org | `pessoas` (com `org_id`) | core/pessoas | todos | ✅ (0007–0008; 124 pessoas, 139/139 registros antigos ligados) |
| Identidade técnica (hash de documento/telefone) que liga registros `pessoas` de orgs diferentes da mesma pessoa real — só service role | `identidades` + `pessoas_identidades` | core/pessoas | plataforma (antifraude, estatística) | ✅ (0007; HMAC gerado pelo cron `/api/cron/identidades`) |
| Papéis da pessoa (comprador, locatário, proprietário, interessado) — derivados dos vínculos | view `pessoas_papeis` | core/pessoas | crm, erp | ✅ (0007) |
| Imóvel | `imoveis` (mantida; `prop_*` → `proprietario_id`) | imoveis | todos | 🟡 |
| Demanda (pedido) | `solicitacoes` (mantida; `cliente_*` → `pessoa_id`; 0014: `status = perdida` + `perdida_em`/`motivo_perda`/`reativada_em`, `ultima_interacao_em` mantida pelo banco) | demandas | matching, crm | 🟡 |
| Imóvel enviado / recusado pelo cliente | `interacoes` (`imovel_enviado`, `imovel_recusado`; `resultado = reconsiderado` desfaz) | crm | matching (só filtro de tela, D3) | 🟢 |
| Negócio (oportunidade no pipeline) | `negociacoes` (generalizada) | crm | parcerias, comissões, financeiro | 🟡 |
| Contrato | `contratos` (`cliente_*` → `pessoa_id`) | locacoes | financeiro, documentos | 🟡 |
| Documento / anexo | `documentos` (0026; ligado a uma negociação ou a um contrato; arquivo no bucket privado `documentos`, URL assinada pelo servidor; parceiro lê os da parceria) | documentos | crm, locacoes | ✅ |
| Aceite eletrônico (termo de parceria, contrato) | `aceites` (0027; texto aceito + hash, IP, data; link por token) | core/aceites | parcerias, locacoes | ✅ |
| Convite para a equipe | `convites` (0025; token, papel, expira) | core/tenancy | equipe | ✅ |
| Comissão | `comissoes` + `comissoes_partes` + `regras_comissao` (0028; gerada no fechamento, um lado por organização, modelo pronto por organização) | comissoes | financeiro, relatórios | ✅ |
| Lançamento (livro-razão) | `lancamentos` (0030; entrada ou saída, previsto ou realizado, conta, categoria fixa por tipo, estorno por lançamento inverso — nunca apaga; gravado só pelas funções do banco, D8) | financeiro | relatórios, comissões, locações | ✅ |
| Conta da imobiliária | `contas_financeiras` (0030; "Conta principal" em toda organização + outras; saldo inicial com data) | financeiro | — | ✅ |
| Cobrança (aluguel ou parcela de venda) | `contrato_parcelas` (0031/0033; gerada pelo contrato e pelo job `bid-cobrancas`; multa 2% + juros 1% a.m. calculados na data do recebimento, D2) | financeiro | locacoes, portal do inquilino | ✅ |
| Repasse ao proprietário e despesa dele | `repasses` + `despesas_proprietario` (0032; nasce no recebimento: aluguel − taxa de administração − despesas; encargos vão ao proprietário, D1–D3) | financeiro | portal do proprietário | ✅ |
| Fechamento do mês | `fechamentos` (0034; saldos de cada conta no fim do mês + histórico de reaberturas; trava por gatilho no razão, D5) | financeiro | relatórios | ✅ |
| Conferência com o banco | `conciliacoes` (0035; só a marca de cada linha do extrato OFX conferida — conta + FITID único; o arquivo não é guardado, D6) | financeiro | — | ✅ |
| Interação (contato, envio, visita, proposta) | `interacoes` (0010; absorve `solicitacao_eventos` e `negociacao_historico` por gatilho de gravação dupla; só acréscimo, notas editáveis) | crm | intelligence, analytics | 🟢 |
| Visita | `visitas` (0012; parceiro lê com dados liberados) | crm | marketplace (parceria), analytics | 🟢 |
| Proposta e contraproposta | `propostas` (0013; cadeia por `proposta_anterior_id`; os dois lados da parceria respondem) | crm | erp (fechamento, Fase 3), analytics | 🟢 |
| Termos da parceria em negociação | `matches.termos_rodada` (0–2), `termos_por`, `termos_historico` (0022); copiados para `parcerias.rodada`/`termos_historico` no aceite mútuo. Divisão = proponente/receptor (RSK-45) | parcerias | comissões (Fase 3) | 🟢 |
| Limites do plano | `planos`: imóveis, pedidos, leads por imóvel, parcerias por lead (0017–0019; `-1` = ilimitado). **Todos em -1 desde a 0023** (sem planos, mensalidade única) | plataforma | imoveis, demandas, matching (aceite) | ⏸️ |
| Mensagem do chat | `mensagens` com `parceria_id` como chave (0021; políticas RESTRICTIVE; conteúdo imutável) | parcerias | — | 🟢 |
| Notificação | `notificacoes.rota` (0021; `metadata.redirect` só como fallback até o fim da fase) | notificacoes | todos | 🟢 |
| Divergência de dados da pessoa | `pessoas_revisao` motivo `dados_divergentes` + `dados_novos` + `registro` (0020) | core/pessoas | crm | 🟢 |

**Usuário × membro × pessoa × relacionamento** (decisão detalhada em [FASE-1-PLANO §1](FASE-1-PLANO.md#1-modelo-proposto)):
- **Usuário autenticado:** `auth.users` + `corretores`.
- **Membro:** `membros` (usuário + organização + papel).
- **Pessoa:** `pessoas`, sempre **de uma organização**, pode não ter login. A mesma pessoa real em duas organizações são dois registros, sem compartilhar observações, histórico nem dados privados; o elo entre eles é `identidades`, oculto das organizações.
- **Relacionamento comercial:** o próprio registro `pessoas` da organização mais os pedidos, imóveis, contratos e interações ligados a ele. Os papéis derivam desses vínculos.
- **Origem do lead:** `source` na demanda e no imóvel, e `pessoas.origem`.

### 3.2 Diagrama de entidades — alvo

```mermaid
erDiagram
  organizacoes ||--o{ membros : ""
  corretores ||--o{ membros : "usuario"
  organizacoes ||--o{ filiais : ""
  filiais ||--o{ equipes : ""
  equipes ||--o{ membros : ""
  organizacoes ||--o{ pessoas : "dona"
  identidades ||--o{ pessoas : "mesma pessoa real (oculto)"
  pessoas ||--o{ imoveis : "proprietario"
  pessoas ||--o{ solicitacoes : "cliente"
  organizacoes ||--o{ imoveis : "org_id"
  organizacoes ||--o{ solicitacoes : "org_id"
  imoveis ||--o{ matches : ""
  solicitacoes ||--o{ matches : ""
  matches ||--o| negociacoes : "origem"
  negociacoes ||--o{ interacoes : ""
  negociacoes ||--o| contratos : "fechamento"
  negociacoes ||--o{ comissoes : ""
  comissoes ||--o{ comissoes_partes : "corretor/org"
  contratos ||--o{ lancamentos : "parcelas, repasses"
  pessoas ||--o{ contratos : "locatario/comprador"
  documentos }o--|| organizacoes : ""
```

### 3.3 Plano de evolução do banco (só migrações aditivas)

Cada passo é reversível e aplicado primeiro em homologação. Nenhum passo apaga coluna antes da etapa de limpeza, e a limpeza só acontece com a validação feita.

| # | Migração | Tipo | Fase |
|---|---|---|---|
| 1 | ✅ `0001_baseline.sql`: esquema atual congelado (gerado do banco) | Documental | 1 |
| 2 | ✅ `0003`: `organizacoes`, `membros` (`papel`: dono, gestor, corretor, financeiro, assistente); **uma organização por corretor existente**, com ele como dono; gatilho `trg_corretores_cria_org` cria a organização de todo corretor novo | Aditiva | 1 |
| 3 | ✅ `0005`: `org_id` em 21 tabelas de negócio (populado a partir de `corretor_id`, índice, check "com responsável, org obrigatória"); `matches.org_imovel_id/org_solicitacao_id`, `parcerias.org_proponente_id/org_receptor_id` | Aditiva | 1 |
| 4 | ✅ `0003`/`0004`: `privado.minhas_orgs()` e `privado.meu_papel(org)` (security definer, estáveis, fora da API). `pode_ver_tudo` fica para as políticas da Etapa 5 | Aditiva | 1 |
| 5 | ✅ `0006`: políticas novas por organização **em paralelo** às de `corretor_id`; testes de isolamento. Remoção das antigas: depois | Troca controlada | 1 |
| 6 | ✅ `0007`–`0008`: `pessoas` (por organização), `identidades`, `pessoas_revisao`; associação dos registros antigos em níveis (só documento ou telefone+nome idênticos são automáticos; o resto vai para revisão humana); colunas `pessoa_id` / `proprietario_pessoa_id` — ver [FASE-1-PLANO §4](FASE-1-PLANO.md#4-preservação-e-associação-dos-registros-antigos) | Aditiva | 1 |
| 7 | ✅ `0009`: `eventos_outbox`, `eventos_entregas`, `eventos_erros_publicacao`; piloto `match.criado` | Aditiva | 1 |
| 8 | ✅ `0010`: `interacoes` (absorve `solicitacao_eventos` e `negociacao_historico`; `follow_ups` segue como agenda do cron) | Aditiva + backfill | 2 |
| 8a | ✅ `0011` agendador `pg_cron`+`pg_net` · `0012` `visitas` · `0013` `propostas` · `0014` perda e reativação · `0015` vínculos visíveis · `0016` card manual | Aditiva | 2 |
| 8b | ✅ `0017`–`0019` limites do plano (matches e cadastro) · `0020` sincronização pessoa ↔ pedido/imóvel + `demanda.criada`/`negocio.fechado` · `0021` `rota` + chat por parceria · `0022` contraproposta de parceria | Aditiva | 2 |
| 9 | ✅ `0028`/`0028b`: `comissoes`, `comissoes_partes`, `regras_comissao` · `0025`/`0025b` convites e carteira · `0027` aceites · `0029` painel do gestor | Aditiva | 3 |
| 10 | ✅ `0026`: `documentos` (Storage privado + metadados) e checklist salvo | Aditiva | 3 |
| 11 | ✅ `0030`/`0030b` razão e contas · `0031` cobrança de aluguel · `0032` repasse e despesas do proprietário · `0033` a pagar e receber, comissão paga, parcelas de venda · `0034`/`0034b` fechamento e relatórios · `0035` conciliação OFX | Reuso + aditiva | 4 |
| 12 | ✅ `0036`: `ia_uso` (só metadados: quem, quando, caso, modelo, tokens, custo, situação — nunca o texto) + `organizacoes.ia_limite_mes` (100) · `0037`: funções `mercado_comparaveis`, `mercado_demanda` (só agregados, 5+) e `financeiro_previsao` | Aditiva | 5 |
| 13 | Limpeza: colunas `prop_*`, `cliente_*`, `nome/whatsapp` de corretores, `follow_ups` | Destrutiva, **só com aprovação** | depois de 2 |

---

## 4. Módulos em detalhe

As tabelas listadas por módulo são as tabelas-alvo. Ⓔ marca eventos publicados, Ⓒ eventos consumidos.

### Marketplace
| Módulo | Funcionalidades | Telas | Regras (onde) | Tabelas | Permissões | Eventos |
|---|---|---|---|---|---|---|
| imoveis | Cadastro, fotos, autorização do proprietário, campos por tipo, publicação | Meus imóveis, cadastro, `/autorizar` | `tipos-imovel`, `autorizacao`, gatilho de autorização | imoveis, documentos | imovel.criar/editar (membro), publicar (corretor responsável) | Ⓔ imovel.criado/atualizado/autorizado/inativado |
| demandas | Pedido do cliente, origem, opt-in | Solicitações, home pública | validação de origem | solicitacoes, pessoas | demanda.* (membro) | Ⓔ demanda.criada/atualizada · Ⓒ lead.atribuido |
| matching | Score, oportunidades, radar, mapa de demanda | Matches, Notificações > Oportunidades, Demanda | `matching` (**não alterar sem aprovação**) | matches | ver match: os dois lados | Ⓒ imovel.*, demanda.* · Ⓔ match.criado |
| distribuicao | Lead orgânico, cota 2x, score, strikes | Admin > Distribuição | `distribuicao`, `score`, `areas` | corretores (score), corretor_strikes | admin plataforma | Ⓒ demanda.criada(orgânica) · Ⓔ lead.atribuido |
| site | Site do corretor, link curto, hub, arte do post | Meu site, Publicação (Hub), `/corretor/[slug]`, arte do post (Imóveis e Hub) | `site-url`, atribuição por cookie; arte: `modules/site/regras/arte.ts` (só bairro e cidade; nada do proprietário; marca = quem está logado) | corretores (perfil público; logo `site_logo_url`, foto `avatar_url`, `whatsapp`/`phone`, Creci), hub_canais, imoveis (leitura pela RLS) | dono do perfil; arte: quem vê o imóvel | Ⓔ lead.criado(slug) |

### CRM e gestão comercial
| Módulo | Funcionalidades | Telas | Tabelas | Permissões | Eventos |
|---|---|---|---|---|---|
| crm | Pipeline único, interações, visitas, propostas e contrapropostas, imóveis enviados e rejeitados, reativação | CRM | negociacoes, interacoes | negocio.ver (responsável, gestor da equipe), negocio.mover | Ⓒ match.criado, lead.atribuido · Ⓔ visita.agendada, proposta.criada, negocio.fechado |
| parcerias | Aceite mútuo, termo, chat, avaliação entre corretores | Matches, Conversas | parcerias, mensagens, avaliacoes | só as duas partes | Ⓔ parceria.aceita |
| comissoes ✅ | Modelos prontos por organização (D2: "Corretor 100%" padrão), um lado por organização na parceria, valor da proposta aceita (D6), conferir/pagar/reabrir | ERP > Comissões, cartão no negócio, Configurações da regra | comissoes, comissoes_partes, regras_comissao | dono, gestor, financeiro; corretor vê e informa as suas | Ⓒ negocio.fechado · Ⓔ comissao.conferida |

### ERP e gestão empresarial
| Módulo | Funcionalidades | Tabelas | Permissões | Eventos |
|---|---|---|---|---|
| locacoes | Contratos, reajustes (índices BCB), vistorias, chamados, garantias, portais | contratos, contrato_*, vistorias, chamados | contrato.* (responsável, financeiro) | Ⓔ contrato.vencendo, reajuste.devido |
| financeiro ✅ | Extrato (razão), contas, cobranças de aluguel, repasses, a pagar e receber, parcelas de venda, fechamento do mês, relatórios/CSV, conferência com o banco (OFX) | lancamentos, contas_financeiras, contrato_parcelas, repasses, despesas_proprietario, fechamentos, conciliacoes | ler: dono, gestor, financeiro; registrar: dono e financeiro; reabrir mês: só dono; corretor e assistente não leem | Ⓔ cobranca.vencendo, cobranca.atrasada, pagamento.recebido, repasse.realizado, comissao.paga, mes.fechado |
| documentos ✅ | Fichas, termos, anexos, checklist salvo, aceite eletrônico próprio (D1) | documentos, aceites, fichas_cadastrais | conforme a entidade dona (negócio ou contrato; parceiro lê os da parceria) | Ⓔ aceite.registrado, aceite.recusado |
| equipe ✅ | Membros, papéis, convites, passar carteira, painel do gestor (sem filiais, D4) | membros, convites | dono e gestor (gestor não mexe no dono) | Ⓔ membro.entrou |

### Intelligence
| Módulo | Funcionalidades | Tabelas | Regras de acesso |
|---|---|---|---|
| intelligence | Gateway único de IA; textos do anúncio; mensagem e resumo do lead; "O que fazer hoje" (regra); preço e mercado (regra); previsão de caixa (regra) | ia_uso (+ funções da 0037 sobre imoveis, solicitacoes e lancamentos) | A IA recebe só o que o serviço chamador já leu **com o cliente do usuário** (RLS), sem telefone, e-mail, documento nem endereço; nunca a service role. `ia_uso`: membro lê a própria org, grava só `ia_registrar`. Mercado: agregados de todas as orgs, nunca linha individual, só com 5+. Previsão: dono, gestor e financeiro |
| analytics | Indicadores, produtividade, funil, previsão | (consultas e visões) | por papel |
| integracoes | WhatsApp Meta, Mercado Pago, Resend, BCB, portais, API v1, webhooks; **planejado:** núcleo comum de adaptadores (seguros, NFS-e) | whatsapp_mensagens, webhooks_saida; **planejado:** integracao_parceiros, integracao_conexoes, integracao_segredos (privado), integracao_chamadas, integracao_webhooks | chaves por organização, segredos só no servidor |

---

## 5. Multi-tenant e permissões

### 5.1 Hierarquia

```
Plataforma (BID) ── admin_plataforma
 └─ Organização (imobiliária ou corretor autônomo)
     ├─ Filial (opcional)
     │   └─ Equipe (opcional)
     └─ Membro (usuário + papel)
Representante Master ── papel de plataforma com escopo de região (cidades) — 🔵
```

**Decisão:** o corretor autônomo é uma organização com um único membro. Assim existe uma só regra de RLS para todos os perfis, e a migração mantém o comportamento atual ("só eu vejo os meus dados").

### 5.2 Matriz de permissões (alvo)

| Recurso \ Papel | Admin plataforma | Dono da org | Gestor | Corretor | Financeiro | Parceiro (outra org) | Visitante |
|---|---|---|---|---|---|---|---|
| Imóveis da org | ver tudo (suporte, auditado) | CRUD | CRUD | CRUD dos seus; ver os da org | ver | ver dados públicos | site público |
| Proprietário (pessoa) | ver (auditado) | CRUD | CRUD | dos seus imóveis | ver | **nunca** antes do aceite mútuo | — |
| Demandas / pessoas | ver (auditado) | CRUD | CRUD | CRUD dos seus | — | sigiloso até o aceite | — |
| Matches | ver | ver | ver | os seus lados | — | o seu lado | — |
| Negócios / pipeline | ver | tudo | equipe | os seus | ver fechados | os compartilhados | — |
| Contratos / financeiro | ver | tudo | ver | os seus | CRUD | — | portal por token |
| Comissões ✅ (0028) | ver | definir regra, conferir, pagar, reabrir | ver equipe, conferir, reabrir | ver as suas, informar valor | conferir, pagar | ver a sua parte | — |
| Membros e papéis | gerenciar | gerenciar | convidar corretor | — | — | — | — |
| Distribuição e score | gerenciar | ver | ver | ver o próprio | — | — | — |

### 5.3 Como aplicar (banco e backend)

- **RLS por organização**, nunca só na interface: `using (org_id in (select public.minhas_orgs()))`, com refinamento por papel em `public.tenho_papel(org_id, 'financeiro')`.
- **Dados privados do corretor** dentro da organização: na mesma política, `responsavel_id = auth.uid() or public.tenho_papel(org_id, 'gestor')`.
- **Entre organizações** (parcerias): o acesso passa por `matches` e `parcerias` (os dois lados). Os dados de contato só aparecem depois do aceite mútuo, regra já implementada em `solicitacaoSigilosa` e `imovelSigiloso`.
- **Service role** só em rotas de servidor que **antes** validam o usuário (`usuarioDaRequisicao`) e a permissão. Nunca em componente de cliente.
- **Políticas por organização (0006)** somam-se às antigas: comercial — ler dono/gestor/assistente, gravar dono/gestor, apagar dono (gestor só o que não é do dono); ERP — ler dono/gestor/financeiro, gravar dono/financeiro, apagar dono. Dados pessoais (notificações, assinaturas, pagamentos, strikes etc.) só o próprio usuário. Tabela nova de negócio: acrescentar `org_id` + gatilho `privado.tg_org_responsavel` + políticas `org_*` com `privado.tenho_papel`.
- **`org_id`** é preenchido pelo banco (gatilho `privado.tg_org_responsavel`): código novo pode omitir. Usuário logado não troca `org_id`; responsável tem de ser membro ativo da organização; só a plataforma (service role) move registro entre organizações, trocando o responsável.
- **Funções de gatilho** não podem ser chamadas por `anon`/`authenticated` (migração 0002). Função nova: `set search_path = ''` + `revoke execute ... from public, anon, authenticated`.
- **Admin da plataforma:** unificar em `corretores.role = 'admin_plataforma'` com Supabase Auth, mais 2FA. `admin_users` e o JWT próprio saem no fim da FASE 1. Todo acesso de admin a dados de uma organização é registrado em `audit_log`.
- **Teste de isolamento obrigatório** em cada migração de RLS: o script simula `auth.uid()` de dois usuários de organizações diferentes e confere que cada um vê 0 registros do outro. Rodado em 02/12 para corretores: aprovado. Em 04/12 (fim da Fase 3): 19 tabelas, incluindo convites, documentos, aceites e comissões, e todos os donos contra as outras organizações: 0 vazamentos. Em 05/12 (fim da Fase 4): 23 tabelas; o financeiro (7 tabelas) de todos os donos contra as outras organizações, sem exceção de parceria, e corretor/assistente da própria organização sem leitura do razão, contas, fechamento e conferência: 0 vazamentos. Em 10/12 (fim da Fase 5): 24 tabelas (+ `ia_uso`, 0 de 9 linhas de outras orgs); `ia_uso_mes` e `financeiro_previsao` de cada dono batem só com a própria organização; funções de mercado sem coluna `uuid` na saída: 0 vazamentos.

---

## 6. Eventos e notificações

### 6.1 Catálogo inicial

| Evento | Publicado por | Consumidores |
|---|---|---|
| `imovel.criado` / `imovel.autorizado` | imoveis | matching, intelligence (anúncio) |
| `demanda.criada` ✅ publicado (0020), sem consumidor | demandas | distribuicao (se orgânica), matching |
| `lead.atribuido` | distribuicao | notificacoes (corretor), crm |
| `match.criado` ✅ (0009, gatilho em `matches`) | matching | ✅ `notificar_corretores_match` (in-app); WhatsApp ao cliente ainda direto no Instant Match; crm |
| `parceria.aceita` | parcerias | crm (cria negócio nos dois lados), documentos (termo) |
| `visita.agendada` ✅ (0012) / `proposta.criada` ✅ (0013) | crm | ✅ notificacoes (in-app) |
| `demanda.reativada` ✅ (0014) | crm | ✅ notificacoes (avisa o responsável) |
| `negocio.fechado` ✅ publicado (0020, um por parceria) | crm | ✅ comissoes (`gerar_comissao`, 0028); imoveis (inativa), avaliacoes_cliente: feitos pela rota de fechamento |
| `contrato.vencendo` / `reajuste.devido` | locacoes (cron) | notificacoes |
| `cobranca.vencendo` / `cobranca.atrasada` ✅ (0031, job `bid-cobrancas`) | financeiro | ✅ notificacoes (`notificar_cobranca`) |
| `pagamento.recebido` ✅ (0031) / `repasse.realizado` ✅ (0032) | financeiro | ✅ notificacoes; o repasse nasce na própria função de recebimento (mesma transação), não pelo evento |
| `comissao.paga` ✅ (0033) | financeiro / comissoes | ✅ notificacoes (corretores da comissão) |
| `mes.fechado` ✅ (0035) | financeiro | ✅ notificacoes (os outros donos da organização) |
| `comissao.conferida` ✅ (0028) | comissoes | ✅ notificacoes (avisa os corretores da comissão) |
| `membro.entrou` ✅ (0025) | core/tenancy | ✅ notificacoes (dono e gestores) |
| `aceite.registrado` / `aceite.recusado` ✅ (0027) | core/aceites | ✅ notificacoes (a outra parte) |

### 6.2 Mecânica

- ✅ **`eventos_outbox`** (0009): `id`, `tipo`, `chave_idempotencia` (única), `org_id`, `agregado`/`agregado_id`, `payload jsonb`, `origem` (gatilho, reconciliacao, manual), `status` (`pendente`, `processando`, `processado`, `falhou`, `descartado`), `tentativas`, `proxima_tentativa_em`, `ultimo_erro`. Mais `eventos_entregas` (status por consumidor) e `eventos_erros_publicacao`. Tudo só service role.
- ✅ **Publicação:** gatilho AFTER na tabela de negócio, na mesma transação (`privado.publicar_evento`, idempotente). Falha ao publicar não derruba o registro; a reconciliação republica.
- ✅ **Processador:** `modules/eventos/processador.ts`, pelo cron `/api/cron/eventos` a cada 5 min (mínimo do GitHub Actions) e logo após o Instant Match. Backoff 1/5/15/60 min, no máximo 5 tentativas; falha definitiva gera alerta em `alertas_admin`. Monitor em Admin → Eventos.
- **Notificações:** um único serviço, `notificacoes.enviar(destinatario, tipo, dados, canais)`, que respeita preferências, opt-in e opt-out e registra tudo. Os gatilhos de banco não criam notificações; os duplicados foram removidos em 02/12.

---

## 7. Regras de negócio que não mudam sem aprovação

- **Matching:**
  - cidade é eliminatória;
  - preço -20% a +10% vale 25 pontos; quartos, banheiros e bairro valem 20 cada; extras valem 5 cada;
  - faixas: 80 forte, 51 a 79 médio;
  - venda × locação e categoria do imóvel diferente zeram o score.
- **Score do corretor:** A×0,5 + V×0,25 + Q×0,25, com strikes e a regra da segunda chance.
- **Distribuição:** cota 2x por inventário atualizado, trava por tipo de lead, proximidade antes do score.
- **Sigilo:** os dados de contato só são liberados com o aceite mútuo.
- **Autorização do proprietário:** obrigatória para ativar o imóvel.
- **Atribuição por slug:** o cookie `bid_ref` vale 90 dias.
- **Sem planos por enquanto** (usuário, 03/12, migrações 0023–0024): mensalidade única de **R$ 487,00** (linha `bid` em `planos`; Pro/Premium/Imobiliária desativados; valor no código em `modules/core/planos/regras/assinatura.ts`), acesso livre a todos os módulos e **sem limite de uso**. Os limites da tabela `planos` estão em -1 e as travas da 0017–0019 ficam inertes (a regra antiga — imóvel recebe no máximo N leads, lead tenta parceria com no máximo M imóveis — volta só se o usuário decidir ter planos).
- **Match da própria carteira não é parceria** (usuário, 11/12, N-15): mesmo corretor nos dois lados vai direto para a negociação dele, sem termo, sem divisão e sem "corretor receptor". A linha em `parcerias` continua (a negociação se liga ao match por ela, `is_partnership = false`); regra em `modules/crm/regras/parceria.ts`. Cálculo e linhas de comissão não mudam.
- **Visão de equipe só leitura** (usuário, 11/12, N-20): dono, gestor e assistente veem imóveis, solicitações e negociações da equipe (`?ver=equipe`); cada corretor move só os próprios cards.
- **Contraproposta de parceria:** no máximo 2 rodadas; depois só aceitar ou recusar. A divisão é o que os corretores combinam (sem cálculo).
- **ERP financeiro (Fase 4, D1–D8):** taxa de administração padrão 10% (botões 6/8/10/12); multa 2% + juros 1% a.m. pró-rata, que vão para o proprietário; repasse 5 dias após o recebimento; comissão paga entra no razão (entrada do lado da imobiliária e saída de cada corretor); lançamento realizado nunca é apagado nem editado — corrige-se por estorno; mês fechado não aceita lançamento (fecha dono ou financeiro, reabre só o dono, com motivo); conferência com o banco casa por mesmo valor e até 3 dias; tudo gravado pelas funções do banco.
- **Intelligence (Fase 5, D1–D8):** modelo `claude-opus-5-5`; 100 usos de IA por mês por imobiliária (contam `ok` e `recusado`); nada de telefone, e-mail, CPF/CNPJ ou endereço para a IA e nome do cliente trocado por "o cliente"; texto gerado não é guardado; preço e mercado só com 5+ parecidos e com o aviso "referência da base do BID, não é avaliação"; sem assistente de conversa livre; a IA nunca envia, assina, muda negócio nem move dinheiro sozinha.

## 8. Escolhas padronizadas (onde ficam gravadas)

Princípio em [DEVELOPMENT-STANDARDS §0](DEVELOPMENT-STANDARDS.md#0-princípio-de-produto-o-fluxo-do-corretor-é-simples). As opções são texto nas colunas que já existiam; registros antigos de texto livre continuam válidos.

| Tela | Lista (constante) | Coluna |
|---|---|---|
| Parceria / contraproposta | `COMBINADOS_PARCERIA` | `matches.obs_parceria` → `parcerias` (observações) |
| Proposta: condições | `CONDICOES_PROPOSTA` (+ `FORMAS_PAGAMENTO` em coluna própria) | `propostas.condicoes` |
| Proposta: recusa / retirada | `MOTIVOS_RECUSA_PROPOSTA` / `MOTIVOS_RETIRADA_PROPOSTA` | `propostas.motivo_resposta` |
| Agendar visita | `LOCAIS_ENCONTRO` (padrão "No imóvel"), `COMBINADOS_VISITA` | `visitas.local_encontro`, `visitas.observacoes` |
| Resultado / cancelamento da visita | `RESULTADOS_VISITA` / `MOTIVOS_CANCELAMENTO_VISITA` | `visitas.feedback_cliente` / `motivo_cancelamento` |
| Perda do lead / imóvel recusado | `MOTIVOS_PERDA` / `MOTIVOS_RECUSA` (chave com check) | `solicitacoes.motivo_perda` (+ detalhe opcional) / `interacoes.resultado` |
| ERP: categoria do lançamento | `CATEGORIAS` / `CATEGORIAS_MANUAIS` (`modules/financeiro/regras/razao.ts`; check por tipo no banco) | `lancamentos.categoria` |
| ERP: estorno / reabrir o mês | `MOTIVOS_ESTORNO` / `MOTIVOS_REABERTURA` | descrição do estorno / `fechamentos.motivo_reabertura` + `historico` |
| ERP: recebimento / isenção / parâmetros da locação | `FORMAS_RECEBIMENTO`, `MOTIVOS_ISENCAO`, `TAXAS_ADMINISTRACAO`, `REPASSE_OPCOES` (`cobrancas.ts`) | `contrato_parcelas` (forma, isenção) / `contratos` (taxa, dias do repasse) |
| ERP: despesa do proprietário / vencimento da conta | `CATEGORIAS_DESPESA` (`repasses.ts`) / `OPCOES_VENCIMENTO` (`contas.ts`) | `despesas_proprietario.categoria` / `lancamentos.vencimento` |
| ERP: conferir com o banco | origem da sugestão e categoria já marcada pela descrição (`ofx.ts`) | `conciliacoes.situacao`/`origem` |

## 9. Ecossistema ampliado — entidades planejadas (11/12/2026, planejamento aprovado; implementação na Fase 7)

Fonte: [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md). Todas com `org_id` e RLS por
organização e papel; nenhuma duplica `pessoas`, `imoveis`, `contratos` ou `organizacoes`.

| Domínio | Tabelas planejadas | Liga-se a |
|---|---|---|
| Núcleo (dados declaratórios) | `contrato_partes` (locador/locatário/comprador/vendedor/fiador), `pessoa_enderecos`, `imoveis.codigo_ibge`, `imoveis.zona`, `contratos.numero` | contratos, pessoas, imoveis |
| Cadastro fiscal | `org_perfil_fiscal`, `fiscal_servicos_config` | organizacoes, unidades |
| NFS-e | `fiscal_obrigacoes`, `fiscal_documentos`, `fiscal_eventos` | lancamentos, comissoes, comissoes_partes, pessoas (tomador), documentos |
| DIMOB | `dimob_declaracoes`, `dimob_registros`, `dimob_pendencias` | contratos, contrato_parcelas, lancamentos, repasses, comissoes |
| Seguros | `seguro_produtos`, `seguro_cotacoes`, `seguro_propostas`, `seguro_contratacoes`, `seguro_eventos`, `seguro_comissoes` | contratos, imoveis, pessoas, aceites, documentos, lancamentos |
| BI | `metricas_catalogo`, `bi_relatorios_salvos`, `bi_agendamentos`, `bi_resumo_mensal` (só se o volume exigir) | todas, via funções `security invoker` |

**Lacunas de dados hoje** (bloqueiam DIMOB): proprietário do contrato sem CPF/CNPJ (só nome/e-mail/telefone),
contrato de locação pode existir sem imóvel, `pessoas` sem endereço, município sem código IBGE, venda com um
único cliente. Detalhe: [DIMOB-DATA-REQUIREMENTS.md §4](DIMOB-DATA-REQUIREMENTS.md).

## 10. Sites — entidades planejadas (aprovado em 11/12/2026)

| Tabela | Papel | Liga-se a |
|---|---|---|
| `sites` | Um site por organização, unidade ou corretor (modelo, tema, SEO, status) | organizacoes, unidades, corretores |
| `site_versoes` | Conteúdo em seções; rascunho × publicado | sites |
| `site_imoveis_publicacao` | Autorização de exibir imóvel em um site (destaque, ordem, quem autorizou) | sites, imoveis |
| `site_dominios` | Domínio único global → site, com verificação | sites |
| `site_metricas_diarias` | Visitas, cliques no WhatsApp, leads, por dia/página/imóvel (agregado) | sites, imoveis |
| Ampliações | `solicitacoes`/`imoveis`: `origem_site_id`, `origem_pagina`, `origem_imovel_id`, `utm`; `imoveis`: `slug_publico`, `codigo`, `video_url`, `suites`, `endereco_publico` | — |

Os campos `corretores.site_*` continuam válidos até a migração para `sites`. Detalhe: [WEBSITE-BUILDER-ARCHITECTURE.md](WEBSITE-BUILDER-ARCHITECTURE.md).
