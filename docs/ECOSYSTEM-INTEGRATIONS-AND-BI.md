# BID — Ecossistema ampliado: Seguros, NFS-e, DIMOB e Business Intelligence

> Status: **PLANEJAMENTO APROVADO pelo usuário em 2026-12-11** (X1: E1 logo depois do lançamento, como Fase 7). Nada disto foi implementado ainda; cada etapa E1–E10 terá plano próprio e aprovação antes de mexer no banco. Nenhuma tabela, migração,
> integração ou credencial foi criada. Data: 2026-12-11.
>
> Documentos de cada módulo: [INSURANCE-INTEGRATIONS.md](INSURANCE-INTEGRATIONS.md) ·
> [FISCAL-NFSE.md](FISCAL-NFSE.md) · [DIMOB-DATA-REQUIREMENTS.md](DIMOB-DATA-REQUIREMENTS.md) ·
> [BUSINESS-INTELLIGENCE.md](BUSINESS-INTELLIGENCE.md). Base: [ARCHITECTURE.md](ARCHITECTURE.md),
> [DATA-DOMAIN-MAP.md](DATA-DOMAIN-MAP.md), [DEVELOPMENT-STANDARDS.md](DEVELOPMENT-STANDARDS.md).
>
> **Legenda de confiança** usada em todos os documentos do ecossistema:
> ✅ confirmado em fonte oficial (URL citada) · 🟡 indício ou fonte secundária, confirmar antes de implementar ·
> ❓ não encontrado — depende de fornecedor, contador ou leitura de documento que não estava acessível.

---

## 1. Resumo executivo

1. **Os quatro módulos cabem no monólito modular atual.** O núcleo que eles precisam já existe na maior parte:
   organizações e equipes (Fase 3), pessoas com identidade única (Fase 1), imóveis, contratos, cobranças,
   repasses, razão financeiro com competência e estorno (Fase 4), comissões em partes (Fase 4), documentos com
   hash, eventos com fila e idempotência (Fase 5) e um gateway de IA (Fase 5). Nenhum módulo novo precisa de
   cadastro próprio de pessoas, imóveis, contratos ou organizações.
2. **O maior risco não é técnico, é de dados.** Hoje o contrato de locação guarda o **proprietário só por nome,
   e-mail e telefone (sem CPF/CNPJ)**, o contrato pode existir **sem imóvel ligado (sem endereço)**, `pessoas`
   **não tem endereço**, `organizacoes` **não tem dados fiscais** e a venda tem **um único "cliente"** (não modela
   vários compradores/vendedores). Sem corrigir isso, a DIMOB do ano-calendário 2027 sai incompleta. Por isso a
   **primeira entrega recomendada é a captura de dados (E1)**, antes de qualquer integração.
3. **Três dos quatro módulos dependem de terceiros fora do controle da BID:**
   - Seguros: a Loft exige **parceria e credenciais emitidas pela equipe técnica dela** ✅; seguro imóvel/residencial
     é emitido pela **180 Seguros**, com a Loft como facilitadora ✅; não há API pública documentada para esses
     seguros ❓.
   - NFS-e: emissão via API exige **credenciamento prévio no Painel do Contribuinte** ✅ e **certificado digital**
     (o endereço da API recusa conexão sem certificado — HTTP 403 observado em 11/12) ✅; o município de cada
     organização precisa estar conveniado ao padrão nacional ❓.
   - DIMOB: **não há API de transmissão** — entrega pelo Programa Gerador (PGD) + Receitanet ✅; o leiaute oficial
     do arquivo de importação não estava acessível e **precisa ser obtido antes da E3** ❓.
4. **BI começa agora pela definição das métricas, não pelos gráficos.** Já há números divergentes no produto
   (ex.: "Comissão pendente R$ 0" no ERP com 2 comissões previstas — N-18 da homologação). A E1 cria o
   **catálogo de métricas** (uma fórmula, uma fonte) que ERP, Relatórios e o futuro BI passam a usar.
5. **Nada disto entra no lançamento atual** (Fase 6 e posteriores estão fora do escopo — decisão D1 da homologação),
   **exceto se o usuário decidir antecipar a E1** (captura de dados da DIMOB), que é aditiva e de baixo risco.

---

## 2. Auditoria: o que já existe e pode ser reaproveitado

| Necessidade | Já existe (tabela/módulo) | Estado | Uso nos novos módulos |
|---|---|---|---|
| Multiempresa | `organizacoes`, `membros` (papéis dono/gestor/corretor/financeiro/assistente), `unidades` | ✅ Fase 3, RLS testada (H3) | Escopo de tudo; configuração fiscal e de parceiros por organização |
| Pessoas | `pessoas` (tipo, nome, documento, telefone, e-mail, consentimento_whatsapp), `identidades` (hash) | 🟡 sem endereço, sem papel por operação | Tomador da NFS-e, locador/locatário/comprador/vendedor na DIMOB, segurado |
| Imóveis | `imoveis` (cep, estado, cidade, bairro, logradouro, número, complemento, matrícula, cartório, `proprietario_pessoa_id`) | 🟡 sem código IBGE; tipo urbano/rural não explícito | Endereço do imóvel na DIMOB e no seguro |
| Contratos | `contratos` (tipo locação/venda, datas, valores, taxa de administração, `pessoa_id`) | 🔴 proprietário só nome/e-mail/telefone; imóvel opcional; um só cliente | Base da DIMOB, gatilho de seguro e de NFS-e |
| Cobranças | `contrato_parcelas` (competência, vencimento, valor pago, data de pagamento) | ✅ Fase 4 | Aluguel efetivamente pago por mês (DIMOB) |
| Repasses | `repasses` (valor aluguel, taxa, despesas, líquido, competência, data) | ✅ Fase 4 | Valor do proprietário x receita própria |
| Razão | `lancamentos` (tipo, categoria, competência, `realizado_em`, estorno, origem) | ✅ Fase 4 — já separa `aluguel_recebido`, `taxa_administracao`, `repasse_proprietario` | Receita tributável (NFS-e), consolidação DIMOB, BI financeiro |
| Comissões | `comissoes` + `comissoes_partes` (lado, valores, status prevista/conferida/paga) | ✅ Fase 4 | Base de NFS-e de intermediação; comissão na DIMOB |
| Fechamento | `fechamentos` (competência fechada, saldos, histórico) | ✅ Fase 4 | Trava de período para NFS-e e DIMOB |
| Documentos | `documentos` (caminho no Storage, hash SHA-256, ligação a contrato/negociação) | ✅ | Apólices, XML/PDF da NFS-e, arquivos DIMOB |
| Aceites/consentimento | `aceites` (termos com hash e IP) | ✅ | Consentimento para envio de dados a seguradoras |
| Eventos | `eventos_outbox` + `eventos_entregas` (idempotência, reprocesso, alerta após 5 falhas) | ✅ Fase 5, testado (H4 fluxo E) | Todas as integrações: emitir nota, cotar seguro, gerar DIMOB |
| Auditoria | `audit_log` | ✅ | Emissão, cancelamento, exportação, transmissão |
| Relatórios | `/relatorios` (corretor), `/admin/relatorios` (master), `/demanda` (mapa), `modules/intelligence` (preço de mercado, "o que fazer hoje") | 🟡 cálculos espalhados nas telas | Viram consumidores do catálogo de métricas |
| Integrações | `lib/` com Resend, WhatsApp (Meta/Evolution), Mercado Pago, BCB (índices) | 🟡 sem camada de adaptadores comum | Padrão de adaptador definido aqui passa a valer para todas |

Detalhe das lacunas de dados: [DIMOB-DATA-REQUIREMENTS.md §4](DIMOB-DATA-REQUIREMENTS.md).

---

## 3. Arquitetura proposta

### 3.1 Onde cada coisa mora (monólito modular, sem microserviços)

```
modules/
  core/                      # já existe: pessoas, equipe, aceites, notificações, planos
    fiscal-cadastro/         # NOVO: perfil fiscal da organização e do estabelecimento (usado por fiscal e DIMOB)
  financeiro/                # já existe: razão, cobranças, repasses, fechamento, conciliação
  comissoes/                 # já existe
  eventos/                   # já existe: fila, processador, consumidores
  integrations/              # NOVO: camada comum de integração
    nucleo/                  #   registro de parceiros, credenciais (cofre), chamadas, webhooks, retentativa
    insurance/               #   adaptadores de seguro (loft/, outros/)
    nfse/                    #   adaptadores fiscais (sefin-nacional/, provedor-x/)
  insurance/                 # NOVO: regras de seguro (produtos, cotações, apólices, vigência, comissões)
  fiscal/                    # NOVO: regras fiscais (natureza da operação, base tributável, documento fiscal)
  dimob/                     # NOVO: consolidação anual, validações, pendências, exportação
  analytics/                 # NOVO: catálogo de métricas, consultas e tabelas de resumo (camada de dados do BI)
  business-intelligence/     # NOVO: dashboards, relatórios salvos, exportações (camada de apresentação)
```

Regras (valem para os quatro módulos; detalhe em [DEVELOPMENT-STANDARDS.md §12](DEVELOPMENT-STANDARDS.md)):
- **Regra de negócio não conhece fornecedor.** `modules/insurance` fala com uma interface (`ProvedorSeguro`);
  `modules/integrations/insurance/loft` implementa essa interface. Trocar ou somar parceiro = novo adaptador.
- **Toda chamada externa passa pela fila de eventos** já existente (idempotência por `chave_idempotencia`,
  retentativa 1/5/15/60 min, alerta após 5 falhas). Nada de chamar seguradora ou SEFIN dentro da requisição do
  usuário (lição N-19 da homologação: matching dentro da requisição deixou o lead com ~15 s).
- **Credenciais e certificados nunca no frontend nem em arquivo versionado.** Ficam cifrados no banco
  (Supabase Vault ou esquema `privado` com acesso só por função `security definer`), com nome/escopo visível e
  valor nunca devolvido à tela.
- **Sem segundo cadastro.** Seguro, NFS-e e DIMOB referenciam `pessoas`, `imoveis`, `contratos`, `organizacoes`.

### 3.2 Camada comum de integração (`modules/integrations/nucleo`)

| Tabela (proposta) | Para quê | Campos principais |
|---|---|---|
| `integracao_parceiros` | Catálogo global de parceiros (Loft, SEFIN Nacional, provedor fiscal X) — mantido pelo admin | id, tipo (seguro/fiscal), nome, ambiente_suportado, ativo, metadados |
| `integracao_conexoes` | Ligação **organização ↔ parceiro** (ex.: imobiliária autorizou a BID na Loft) | org_id, parceiro_id, ambiente (homologacao/producao), status (pendente/ativa/revogada/erro), escopos_concedidos, referencia_externa (ex.: `grant_id` da Loft), conectado_por, conectado_em |
| `integracao_segredos` (esquema `privado`) | Segredo cifrado de cada conexão ou da plataforma | conexao_id ou parceiro_id, tipo (client_secret/certificado_a1/senha_certificado/token), valor_cifrado, expira_em, rotacionado_em |
| `integracao_chamadas` | Log de cada chamada (sem dados pessoais no corpo) | org_id, conexao_id, operacao, evento_id, status_http, duracao_ms, erro_resumo, correlacao_externa, criado_em |
| `integracao_webhooks` | Webhooks recebidos (assinatura conferida, guardados antes de processar) | parceiro_id, assinatura_ok, payload_hash, payload (cifrado se tiver dado pessoal), processado_em, evento_id |

Fluxo padrão: tela → serviço do módulo grava a intenção + evento (`seguro.cotacao_solicitada`,
`nfse.emissao_solicitada`) → processador chama o adaptador → resultado gravado + evento de retorno
(`seguro.cotacao_recebida`, `nfse.autorizada`) → notificação ao usuário. Webhooks entram por
`/api/integracoes/[parceiro]/webhook`, são validados, gravados e viram evento.

### 3.3 Modelo de dados — visão geral

```mermaid
erDiagram
  organizacoes ||--o{ org_perfil_fiscal : "tem (1 por estabelecimento)"
  organizacoes ||--o{ integracao_conexoes : "autoriza"
  integracao_parceiros ||--o{ integracao_conexoes : ""
  pessoas ||--o{ pessoa_enderecos : "tem"
  contratos ||--o{ contrato_partes : "locador/locatário/comprador/vendedor"
  pessoas ||--o{ contrato_partes : ""
  imoveis ||--o{ contratos : ""
  contratos ||--o{ contrato_parcelas : ""
  contratos ||--o{ seguro_contratacoes : "pode gerar"
  imoveis ||--o{ seguro_contratacoes : ""
  seguro_cotacoes ||--o{ seguro_propostas : ""
  seguro_propostas ||--o| seguro_contratacoes : "vira"
  seguro_contratacoes ||--o{ documentos : "apólice"
  lancamentos ||--o{ fiscal_obrigacoes : "receita própria gera"
  comissoes ||--o{ fiscal_obrigacoes : ""
  fiscal_obrigacoes ||--o| fiscal_documentos : "vira NFS-e"
  fiscal_documentos ||--o{ documentos : "XML/PDF"
  dimob_declaracoes ||--o{ dimob_registros : ""
  contratos ||--o{ dimob_registros : "origem"
  metricas_catalogo ||--o{ bi_relatorios_salvos : ""
```

Tabelas detalhadas em cada documento de módulo. **Todas** com `org_id`, RLS por organização e papel
(mesmo padrão das Fases 3–5), `created_at/updated_at` e auditoria das operações sensíveis.

### 3.4 Integração entre os módulos (eventos)

| Origem | Evento | Consumidores |
|---|---|---|
| Contrato de locação ativado | `contrato.ativado` (já existe o fato; evento a publicar) | Seguros (sugere fiança/incêndio), DIMOB (abre registro do ano), BI |
| Aluguel recebido | `cobranca.recebida` | DIMOB (valor pago no mês), Fiscal (taxa de administração vira obrigação se a org configurou), BI |
| Repasse feito | `repasse.realizado` | DIMOB (conferência), BI |
| Negócio fechado / comissão paga | `negocio.fechado` (já existe), `comissao.paga` | Fiscal (obrigação de NFS-e de intermediação), DIMOB (venda), BI |
| Apólice contratada | `seguro.contratado` | Financeiro (comissão de seguro prevista), Documentos, BI, vigência |
| NFS-e autorizada/cancelada | `nfse.autorizada` / `nfse.cancelada` | Financeiro (vincula ao lançamento), BI, auditoria |
| Fechamento de mês | `fechamento.realizado` | BI (atualiza resumos), DIMOB (congela mês) |

---

## 4. Permissões

| Ação | Admin master | Dono | Gestor | Financeiro | Corretor | Assistente |
|---|---|---|---|---|---|---|
| Cadastrar parceiros globais (Loft, provedor fiscal) | ✅ | — | — | — | — | — |
| Conectar a organização a um parceiro / subir certificado | — | ✅ | — | ✅ (só fiscal) | — | — |
| Editar perfil fiscal da organização | — | ✅ | — | ✅ | — | — |
| Pedir cotação de seguro para contrato/imóvel | — | ✅ | ✅ | — | ✅ (os seus) | ✅ (preparar, sem enviar) |
| Enviar dados do cliente ao parceiro | — | ✅ | ✅ | — | ✅ (os seus) | — |
| Emitir / cancelar NFS-e | — | ✅ | — | ✅ | — | — |
| Ver notas emitidas | — | ✅ | ✅ | ✅ | ✅ (as dos seus negócios) | — |
| DIMOB: ver pendências | — | ✅ | ✅ | ✅ | ✅ (dos seus contratos) | ✅ (dos seus) |
| DIMOB: gerar arquivo / registrar recibo | — | ✅ | — | ✅ | — | — |
| BI: visão da organização | — | ✅ | ✅ (escopo autorizado) | ✅ (financeiro) | — | — |
| BI: indicadores próprios | — | ✅ | ✅ | ✅ | ✅ | ✅ (só autorizados) |
| BI: visão global da plataforma | ✅ (só agregados, sem dados pessoais de outras orgs) | — | — | — | — | — |
| Exportar (Excel/CSV/PDF) | ✅ | ✅ | ✅ | ✅ | ✅ (seus dados) | — |

Aplicação: RLS no banco (base) + checagem no servidor (rota) + interface só esconde. Exportações registradas em
`audit_log`. Mesmo padrão já testado na H3 (políticas antigas mantidas; endurecimento só com políticas restritivas).

---

## 5. Dependências — o que é de quem

| Item | Desenvolvimento interno | Depende de credenciamento | Depende de contratação | Depende de decisão contábil/jurídica | Fornecedor externo |
|---|---|---|---|---|---|
| Captura de dados (partes do contrato, endereços, perfil fiscal) — E1/E2 | ✅ | — | — | Quais campos são obrigatórios para cada org (contador) | — |
| Catálogo de métricas e resumos do BI — E1/E7 | ✅ | — | — | Definição de "receita própria" x "valor de terceiros" (contador) | — |
| Consolidação e pendências da DIMOB — E3 | ✅ | — | — | Quem da base é obrigado; tratamento de casos (vários locadores, sublocação) | — |
| Arquivo no leiaute oficial da DIMOB | ✅ (depois de obter o leiaute) | — | — | Conferência do contador antes da 1ª entrega | Leiaute da Receita (IN RFB 1.115/2010 e ajuda do PGD) |
| Transmissão da DIMOB | — | Certificado digital do declarante ✅ | — | — | PGD + Receitanet (feito pelo usuário/contador) |
| Emissão de NFS-e | ✅ (adaptador) | Credenciamento de **cada organização** no Painel do Contribuinte ✅ + certificado A1 de cada uma | Provedor fiscal, se escolhido (ex.: municípios fora do padrão nacional) | Código de tributação, NBS, alíquota, retenções por organização | SEFIN Nacional ou provedor |
| Fiança locatícia (Loft) | ✅ (adaptador) | Parceria + `client_id/secret` emitidos pela Loft; consentimento de cada imobiliária (`grant_id`) ✅ | Contrato comercial com a Loft | Papel da BID (plataforma x corretora de seguros) | Loft |
| Seguro incêndio/residencial/comercial | ✅ (registro manual de apólice desde já) | A confirmar com a Loft/180 Seguros — sem API pública encontrada ❓ | Acordo comercial | Comissão de seguro: quem recebe e como é tributada; BID não pode atuar como corretora sem registro SUSEP | Loft / 180 Seguros / outras |
| Dashboards e relatórios | ✅ | — | — | — | — (sem ferramenta de BI externa) |

---

## 6. Custos conhecidos (só com fonte)

| Item | Custo | Fonte |
|---|---|---|
| Emissor/API NFS-e Nacional | "Este serviço é gratuito para o cidadão" — sem custo citado para API | ✅ https://www.gov.br/pt-br/servicos/emitir-nota-fiscal-de-servico-eletronica |
| PGD DIMOB + Receitanet | Programas gratuitos da Receita | ✅ https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/download/pgd/dimob |
| Provedor fiscal Focus NFe | 30 dias de teste; "taxa fixa de R$199,00" para integrar município novo; planos em /precos (não lidos) | 🟡 https://focusnfe.com.br/ |
| Provedor fiscal NFE.io | Sem preço público na página inicial | ❓ https://nfe.io/ |
| Certificado digital A1 (por organização emissora) | Não pesquisado — custo é da organização cliente | ❓ |
| Loft (fiança/seguro) | Sem tabela pública; comissão "de até 30%" para a imobiliária no seguro residencial | 🟡 https://loft.com.br/para-imobiliarias/seguro-residencial/ |
| Banco (resumos do BI) | Cabe no plano atual do Supabase com o volume de hoje (maior tabela: 196 linhas — medição H6) | ✅ medição própria |

Nenhum serviço pago será contratado sem autorização separada (regra permanente do projeto).

---

## 7. Riscos

| # | Risco | Impacto | Mitigação |
|---|---|---|---|
| E-R1 | Dados de contratos já cadastrados sem CPF/CNPJ do locador, sem imóvel, sem endereço | DIMOB incompleta; multa de 3% sobre transações informadas com erro/omissão (PJ) | E1 primeiro; painel de pendências por contrato; campos passam a ser exigidos ao ativar locação (escolhas padronizadas, não texto livre) |
| E-R2 | Leiaute DIMOB não obtido / muda por ano-calendário | Arquivo rejeitado no PGD | Gerador versionado por ano; validar com o PGD antes de liberar; contador confere a 1ª entrega |
| E-R3 | Município da organização fora da NFS-e Nacional | Não emite pela SEFIN | Interface de provedor permite adaptador de provedor fiscal; checar adesão no cadastro fiscal |
| E-R4 | Reforma tributária (IBS/CBS) muda o leiaute da NFS-e (v1.01 e v1.02 convivem em produção) | Reescrita | Campos fiscais versionados por leiaute em JSON validado; regras por vigência, não por constante |
| E-R5 | Certificado A1 vazado | Emissão fraudulenta em nome do cliente | Cofre cifrado, uso só no servidor, nunca exibido; rotação e expiração monitoradas; auditoria por emissão |
| E-R6 | BID atuar como corretora de seguros sem registro | Risco regulatório (SUSEP) | BID é plataforma de integração/gestão; oferta e emissão são do parceiro; decisão jurídica antes da E5 |
| E-R7 | Envio de dados pessoais a seguradoras sem consentimento | LGPD | Aceite específico por finalidade (`aceites`), registro do que foi enviado, minimização |
| E-R8 | BI pesado degradando CRM/ERP | Lentidão | Tabelas de resumo atualizadas por evento/cron; nada de agregação pesada em tela |
| E-R9 | Métricas divergentes entre telas (já ocorre: N-18) | Decisão errada do gestor | Catálogo único de métricas; testes que comparam ERP x BI |
| E-R10 | Integração simulada parecer funcional | Usuário acredita que emitiu nota/contratou seguro | Adaptador "manual" explícito ("registrar apólice/nota emitida fora"); selo "homologação" em ambiente de teste |

---

## 8. Roadmap proposto (ordem e justificativa)

| Etapa | Entrega | Por que nesta ordem | Depende de |
|---|---|---|---|
| **E1 — Fundação de dados** | Partes do contrato (`contrato_partes`), endereço de pessoas, imóvel obrigatório na locação ativa, código IBGE, tipo urbano/rural; catálogo de métricas v1 (fonte única para ERP/relatórios, corrige N-18); eventos `contrato.ativado`, `cobranca.recebida`, `comissao.paga` | DIMOB e NFS-e só funcionam com dados capturados na origem; quanto antes, menos retrabalho no fechamento anual | Aprovação; migrações aditivas |
| **E2 — Cadastro fiscal** | `org_perfil_fiscal` (por estabelecimento), escolhas padronizadas de regime, natureza da operação por tipo de receita | Pré-requisito de NFS-e e do declarante DIMOB | Contador do usuário valida campos |
| **E3 — DIMOB (dados e conferência)** | Painel anual, pendências, conciliação contrato × recebido × repassado × comissão, prévia | Prazo legal anual (último dia útil de fevereiro ✅); depende só de dados internos | Leiaute oficial para a exportação (E3b) |
| **E3b — Arquivo DIMOB** | Exportação no leiaute do ano + histórico + registro de recibo | Só depois de obter e validar o leiaute | Leiaute; teste no PGD |
| **E4 — NFS-e** | Obrigações fiscais a partir de receitas próprias, pré-visualização, emissão (homologação → produção), cancelamento, XML/PDF | Precisa de E2 e da camada de integração | Credenciamento da organização-piloto + certificado A1; escolha SEFIN direto x provedor |
| **E5 — Estrutura de seguros** | Produtos, cotações, propostas, apólices, vigência, renovação, comissões — com registro manual (sem API) | Gera valor mesmo sem parceiro integrado | Decisão jurídica sobre papel da BID |
| **E6 — Integração Loft (fiança)** | Adaptador Loft: consentimento (`grant_id`), simulação, proposta, status, webhooks | Só com parceria e credenciais | Contrato e credenciais Loft |
| **E7 — Camada de dados do BI** | Tabelas de resumo por competência, atualização incremental por evento, auditoria de exportação | Dados de E1–E6 já existem | — |
| **E8 — Dashboards e relatórios** | Painel executivo, relatórios personalizados, detalhamento com permissão, exportação, favoritos | Depois da camada de dados | — |
| **E9 — Automação** | Alertas de vencimento de apólice, certificado expirando, pendência DIMOB, nota rejeitada | Depende dos módulos | — |
| **E10 — Homologação** | Roteiro por módulo (mesmo modelo H1–H9) | — | — |

Alteração em relação à ordem sugerida no pedido: **o catálogo de métricas do BI sobe para a E1** (custa pouco e
corrige divergência que já existe) e a DIMOB foi dividida em E3 (dados, sem depender de ninguém) e E3b (arquivo,
depende do leiaute).

---

## 9. Critérios de teste e homologação (todas as etapas)

- Testes de regra (Vitest) para cada cálculo: base tributável, consolidação mensal DIMOB, vigência de apólice,
  fórmulas do catálogo de métricas.
- Testes SQL de isolamento (mesmo modelo de `supabase/tests/`): org A não lê/escreve nada fiscal, de seguro,
  DIMOB ou BI da org B; corretor não lê dados fiscais da organização; assistente não emite nem exporta.
- Teste de idempotência: o mesmo pedido de emissão/cotação duas vezes gera **uma** chamada externa.
- Ambientes: emissão de NFS-e e Loft **só em homologação/produção restrita** até aprovação explícita para produção.
- Conferência cruzada: total do BI = total do ERP = total da prévia DIMOB para o mesmo período (teste automático).
- Nenhuma nota real, declaração real ou dado real enviado a seguradora sem autorização do usuário no momento.

---

## 10. Decisões pendentes do usuário

| # | Decisão | Recomendação |
|---|---|---|
| X1 | Antecipar a E1 (captura de dados DIMOB + catálogo de métricas) para antes do lançamento, ou fazer logo depois? | **Logo depois do lançamento (H9)**, como Fase 7; exceto a correção N-18, que já está na H7 |
| X2 | NFS-e: integrar direto com a SEFIN Nacional ou via provedor fiscal? | **Interface única com os dois adaptadores previstos; começar pelo provedor** se a organização-piloto estiver em município fora do padrão nacional; senão, SEFIN direto (gratuito) |
| X3 | Papel da BID em seguros (plataforma de integração x corretora) | **Plataforma de integração**, sem receber prêmio; confirmar com jurídico antes da E5 |
| X4 | Quem é o contador/escritório que valida E2 e a 1ª DIMOB? | Indicar antes da E2 |
| X5 | Organização-piloto para NFS-e e Loft | Uma imobiliária real com CNPJ, certificado A1 e interesse em fiança |
| X6 | Abrir conversa comercial com a Loft (parceria de plataforma) | Usuário faz o contato (atendimento.fianca@loft.com.br, página "Quero ser parceiro") — o agente não contrata nada |
