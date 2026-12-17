# BID — Arquitetura

> Documento vivo. Atualize sempre que um módulo, fluxo ou fronteira mudar.
> Última revisão: 2026-12-11 (homologação H9: §6.1). Antes: 2026-12-10 (fim da Fase 5 — Intelligence; ver [FASE-5-RELATORIO.md](FASE-5-RELATORIO.md), [FASE-4-RELATORIO.md](FASE-4-RELATORIO.md), [FASE-3-RELATORIO.md](FASE-3-RELATORIO.md), [FASE-2-RELATORIO.md](FASE-2-RELATORIO.md) e [FASE-1-RELATORIO.md](FASE-1-RELATORIO.md)). Riscos, pendências e itens a validar: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md).
> Documentos irmãos: [DATA-DOMAIN-MAP.md](DATA-DOMAIN-MAP.md), [DEVELOPMENT-STANDARDS.md](DEVELOPMENT-STANDARDS.md) e o plano técnico da Fase 1 [FASE-1-PLANO.md](FASE-1-PLANO.md).
> Direção aprovada pelo usuário em 2026-12-02. Fase 1 executada no mesmo dia (etapas 1–8, migrações 0001–0009).

**Legenda de status:** ✅ já implementado · 🟡 parcial · 🔴 necessário · 🔵 evolução futura

---

## 1. Decisão fundamental

**Um único aplicativo Next.js, organizado como monólito modular**, com um núcleo compartilhado de autenticação, dados, permissões e serviços.

Não criamos quatro aplicações separadas (Marketplace, CRM, ERP e Intelligence). Os quatro ambientes são **áreas de navegação e conjuntos de módulos** dentro do mesmo app, com o mesmo banco e o mesmo login.

Os motivos:

- Um imóvel, um cliente e um corretor precisam ser os mesmos registros no Marketplace, no CRM, no ERP e na IA. Com aplicações separadas, viriam a sincronização e a duplicação.
- Hoje a equipe é pequena e há um só ambiente. Microsserviços multiplicariam deploy, observabilidade e custo sem resolver nenhum problema real.
- As fronteiras entre módulos (pastas, serviços e eventos) permitem extrair um serviço no futuro, quando houver motivo de escala comprovado. O primeiro candidato seria o processamento de mensagens e IA.

---

## 2. Diagnóstico da arquitetura atual

### 2.1 Stack confirmada no repositório

| Camada | Tecnologia | Observação |
|---|---|---|
| Framework | **Next.js 16.2** (App Router) e React 19.2 | Não é a 15. Usa `proxy`/middleware, route handlers e Server Components |
| Linguagem | TypeScript 5.7 (`strict`) | `tsc` sem erros |
| Estilo | Tailwind CSS 4 + tokens `--bid-*` (`app/globals.css`) | Design system próprio em `components/bid/ui.tsx` |
| UI de base | shadcn/ui (Radix) | **61 componentes instalados, só `button` e `input` usados** |
| Banco | Supabase (Postgres 15) com RLS | 42 tabelas em `public` |
| Auth | Supabase Auth (corretores) + JWT próprio (admin master) | Duas identidades de admin (ver §2.4) |
| Hospedagem | Vercel (região gru1) | Crons pelo Supabase (`pg_cron` + `pg_net`, migração 0011); GitHub Actions só para execução manual |
| Pagamentos | Mercado Pago (assinaturas) | Webhook com assinatura verificada |
| E-mail | Resend (`lib/email.ts`) | |
| WhatsApp | Meta Cloud API (oficial) com Evolution como reserva | Meta ainda não configurada; o servidor Evolution está fora do ar |
| Validação | Ad hoc | `zod` e `react-hook-form` instalados, com 1 uso cada |
| Testes | **Nenhum** | ESLint (Next 16 flat config): 0 erros |

### 2.2 Tamanho e forma do código

| Pasta | Arquivos | Linhas | Papel |
|---|---|---|---|
| `app/` | 160 | 14,4 mil | Páginas, layouts e 74 rotas de API |
| `components/` | 113 | 23,0 mil | UI por funcionalidade (`imoveis/`, `crm/`, `erp/`...) |
| `lib/` | 34 | 2,7 mil | Regras de negócio puras e serviços (matching, score, distribuição, WhatsApp...) |
| `hooks/` | 3 | 354 | `useChat`, `use-toast`, `use-mobile` |
| `types/` | 1 | 285 | `types/bid.ts` (tipos manuais, não gerados do banco) |

**O que funciona bem e deve ser preservado:**

1. **Regras de negócio puras em `lib/`**, sem React e sem acesso direto ao banco quando possível. Exemplos:
   - `matching.ts`, `score.ts`, `distribuicao.ts`, `areas.ts` e `tipos-imovel.ts`;
   - `kanban.ts`, `vencimento.ts` e `autorizacao.ts`.

   São o embrião dos módulos.
2. **Escritas sensíveis passam por rotas de servidor** (`lib/supabase/rota.ts`: `usuarioDaRequisicao`, `matchComLados`; `clienteAdmin` em `shared/supabase/admin.ts`). Exemplos: aceite de match, mover o kanban, concluir negócio.
3. **RLS em todas as tabelas.** As tabelas sem política estão fechadas de propósito e são acessadas só pela service role.
4. **Design system com tokens** (`--bid-*`) e componentes em `components/bid/`.
5. **SQL versionado na raiz do repositório** (`prd-*.sql`, `seguranca-*.sql`, `migracao/`), com o cabeçalho "executado em". Hoje é a forma de migração do projeto.

**Os problemas estruturais:**

| # | Problema | Evidência | Efeito |
|---|---|---|---|
| P1 | Consultas ao banco espalhadas | 315 chamadas `.from()` em `app/` e 32 em componentes de cliente | A mesma consulta escrita várias vezes; RLS conferido "na mão" em cada lugar |
| P2 | ~~Cliente administrativo recriado à mão~~ **Resolvido (Fase 1, Etapa 2)** | Todos usam `clienteAdmin()` de `shared/supabase/admin.ts`; o ESLint impede leitura da chave em outro lugar | — |
| P3 | Pessoas duplicadas dentro de outras entidades | O cliente mora em `solicitacoes.cliente_*`, o proprietário em `imoveis.prop_*` e o locatário em `contratos.cliente_*` e `fichas_cadastrais` | A mesma pessoa vira 3 ou 4 registros, sem histórico unificado |
| P4 | Tenancy de um nível só (`corretor_id`) | Não existe organização, filial nem equipe. "Imobiliária" é só um plano e o texto `imobiliaria_nome` | Imobiliária com vários corretores não é suportada |
| P5 | Duas identidades de admin | `admin_users` + JWT próprio (`sessaoAdmin`, 17 arquivos) e `corretores.role = 'admin'` (6 arquivos) | Duas regras de permissão para manter |
| P6 | Componentes gigantes | `SiteCorretorPublico` (1.691 linhas), `ModalImovel` (1.352), `admin/painel` (1.101) e mais 10 acima de 450 | Difícil de manter e testar |
| P7 | Eventos implícitos | Efeitos colaterais chamados direto nas rotas, por exemplo `gerarMatchesAutomaticos` e `notificarWhatsApp`. Gatilhos de banco duplicavam avisos (removidos em 02/12) | Não há lugar único para saber "o que acontece quando X" |
| P8 | Tipos manuais | `types/bid.ts` escrito à mão; vários `as unknown as` | Divergência silenciosa entre tipos e banco |
| P9 | IA não integrada | O Hub monta um prompt e abre o claude.ai; `ANTHROPIC_API_KEY` existe mas não é usada | Nada de IA no produto ainda |
| P10 | Dependências mortas | 59 componentes shadcn e vários pacotes Radix sem uso | Bundle e manutenção |

### 2.3 Funcionalidades duplicadas ou sobrepostas

| Sobreposição | Situação | Proposta |
|---|---|---|
| `follow_ups` (2 usos) × `solicitacao_eventos` (4 usos) | Os dois registram contato com o cliente | Unificar no **histórico de atendimento** (`solicitacao_eventos`, a ser generalizado em `interacoes`) |
| `avaliacoes` (corretor avalia corretor) × `avaliacoes_cliente` | Propósitos diferentes, mas o nome confunde | Manter as duas e documentar; renomear a primeira para `avaliacoes_parceria` numa evolução |
| `contrato_parcelas` × `lancamentos` × `pagamentos` (mensalidade BID) | ✅ Fase 4: `lancamentos` é o livro-razão único (toda entrada e saída da imobiliária, gravada só por função); `contrato_parcelas` é a cobrança (aluguel ou parcela de venda) que gera lançamento ao ser recebida; `pagamentos` segue sendo a cobrança da plataforma, não do ERP | Renomear `pagamentos` para `cobrancas_plataforma` numa evolução |
| Kanban de leads (`solicitacoes.kanban_coluna`) × Kanban de negociações (`negociacoes.coluna`) | Dois funis em dois lugares | Um **pipeline comercial** com estágios configuráveis e dois tipos de cartão (lead e negócio) |
| `mensagens.negociacao_id` × `mensagens.parceria_id` | Chat com duas chaves | Canal de conversa único, `conversas` com participantes |
| `corretores.full_name/phone` × `nome/whatsapp` | Colunas legadas em paralelo | Ficam `full_name` e `phone`; as outras são marcadas como obsoletas e migradas |
| `notificacoes.metadata.redirect` (26) × `notificacoes.rota` (8) | Dois campos de destino | Padronizar `rota`; `redirect` fica só como leitura legada |
| WhatsApp Meta × Evolution | Dois provedores | Meta como único canal para clientes; Evolution sai (decisão do usuário: API oficial) |
| `lib/utils.ts#calcularScore` → `lib/matching.ts` | Wrapper antigo | Remover depois de migrar as chamadas |

### 2.4 Autenticação e autorização hoje

```
Visitante (anon) ─► páginas públicas, /corretor/[slug], links por token (autorizar, avaliar, portal, ficha)
Corretor (Supabase Auth) ─► painel (app/(dashboard)), RLS por corretor_id = auth.uid()
                            + (Fase 1) políticas por organização em paralelo: membro ativo da org, com papel
                              (dono, gestor, corretor, financeiro, assistente) — funções em privado.*
Admin master (admin_users + JWT próprio, cookie admin_token) ─► /admin/*, rotas usam service role
Cron (pg_cron + pg_net no Supabase, CRON_SECRET no Vault) ─► /api/cron/*
Webhooks (Mercado Pago / Meta, assinatura HMAC) ─► /api/webhooks/*
```

---

## 3. Arquitetura-alvo: módulos

### 3.1 Estrutura de diretórios recomendada

A migração é **gradual**: cada módulo nasce quando uma funcionalidade for mexida, e não se reescreve o projeto inteiro de uma vez. As rotas do App Router continuam em `app/` (exigência do Next); a lógica vai para `modules/`.

```
app/                          # SÓ rotas: page.tsx/route.ts finos que chamam o módulo
  (publico)/ (painel)/ admin/ api/
modules/
  core/                       # núcleo compartilhado (identidade, tenancy, pessoas)
    auth/        tenancy/     pessoas/     permissoes/
  imoveis/                    # cadastro, autorização do proprietário, fotos
  demandas/                   # solicitações / pedidos de compradores e locatários
  matching/                   # motor de match, oportunidades, radar
  distribuicao/               # lead orgânico, cota 2x, score do corretor
  crm/                        # pipeline, interações, visitas, propostas
  parcerias/                  # aceite mútuo, termo, chat entre corretores
  locacoes/                   # contratos, reajustes, vistorias, chamados, portal
  financeiro/                 # parcelas, repasses, lançamentos, conciliação
  comissoes/                  # cálculo e divisão (parceria/equipe)
  documentos/                 # fichas, termos, anexos, assinatura
  site/                       # site público do corretor, hub de publicação
  notificacoes/               # in-app, WhatsApp, e-mail (canal único)
  eventos/                    # barramento interno + outbox
  intelligence/               # gateway de IA e casos de uso
  integracoes/                # Mercado Pago, Meta, Resend, BCB, portais
  plataforma/                 # planos, assinaturas BID, admin master, auditoria
shared/
  ui/                         # = components/bid (design system) + primitivos usados
  lib/                        # formatação, datas, dinheiro, normalização de texto
  supabase/                   # clientes (browser, server, admin) — único lugar
```

Cada módulo segue o mesmo esqueleto, e só cria a pasta quando ela for necessária:

```
modules/<modulo>/
  index.ts          # API pública do módulo (o que os outros podem importar)
  regras/           # funções puras (sem banco, sem React) — testáveis
  servicos/         # acesso a dados + regras (rodam no servidor)
  componentes/      # UI do módulo
  hooks/            # hooks de cliente do módulo
  tipos.ts          # tipos do domínio
  eventos.ts        # eventos que publica / consome
```

**Regra de dependência:** um módulo só importa outro pelo `index.ts`. `core`, `shared` e `eventos` não importam nenhum módulo de negócio. Ver §3.3.

### 3.2 Responsabilidade de cada módulo

Status e local atual entre parênteses. A tabela completa (funcionalidades, telas, regras, tabelas, permissões, eventos) está no [DATA-DOMAIN-MAP](DATA-DOMAIN-MAP.md#4-módulos-em-detalhe).

| Ambiente | Módulo | Responsabilidade | Hoje |
|---|---|---|---|
| **Marketplace** | imoveis | Cadastro do imóvel, fotos, autorização do proprietário, regras por tipo | 🟡 `components/imoveis`, `lib/autorizacao`, `lib/tipos-imovel` |
| | demandas | Pedidos de compra e locação, origem do lead | 🟡 `components/solicitacoes`, `api/public/lead` |
| | matching | Score imóvel × pedido, oportunidades, radar, mapa de demanda | ✅ `lib/matching`, `lib/match-auto`, `lib/oportunidades` |
| | site | Site público do corretor, link curto, hub de publicação, arte do post | 🟡 `components/site`, `app/corretor`, `components/hub`, `lib/site`; ✅ `modules/site` (arte do post automática, 17/12) |
| | distribuicao | Distribuição de lead orgânico, cota 2x, score e strikes | ✅ `lib/distribuicao`, `lib/score`, `lib/areas` |
| **CRM** | crm | Pipeline, interações, visitas, propostas, reativação | 🟡 `modules/crm/{regras,servicos,componentes}` (painel de detalhe comum, linha do tempo, Agenda — Fase 2) + telas antigas em `components/crm` |
| | parcerias | Aceite mútuo, termo de parceria, chat, avaliação entre corretores | ✅ `api/matches/*`, `lib/termo`, `lib/negociacao`, `hooks/useChat` |
| | comissoes | Divisão de honorários (parceria, equipe, captador) | ✅ `modules/comissoes` (0028: comissão gerada no fechamento, modelos prontos por organização, conferir/pagar) |
| **ERP** | locacoes | Contratos, reajustes, vistorias, chamados, portais de inquilino e proprietário | 🟡 `components/erp`, `api/erp/*` |
| | financeiro | Parcelas, repasses, extrato, contas a pagar e receber, conciliação | ✅ `modules/financeiro` (0030–0035: razão, cobrança de aluguel, repasse, a pagar e receber, comissão paga, fechamento com trava, relatórios/CSV, conciliação OFX) |
| | documentos | Ficha cadastral, termos, anexos, assinatura | ✅ `documentos` + bucket privado (0026), checklist salvo, aceite eletrônico próprio (0027, `modules/core/aceites`); `fichas_cadastrais`, `app/imprimir` |
| | equipe | Membros, papéis e permissões dentro da organização | ✅ `modules/core/equipe` (0025 convites e papéis, 0025b passar carteira, 0029 painel do gestor) |
| **Intelligence** | intelligence | Gateway de IA, descrição de anúncio, assistente, análise | ✅ `modules/intelligence` (0036 `ia_uso` + limite mensal; gateway no servidor com corte de dados pessoais; textos do anúncio, mensagem e resumo do lead com IA; "O que fazer hoje", preço e mercado e previsão de caixa por regra — 0037) |
| | analytics | Indicadores, relatórios, previsões | 🟡 `api/relatorios/*`, `ScoreBID`, painel da equipe (`painel_equipe`, 0029) |
| | integracoes | Meta WhatsApp, Mercado Pago, Resend, BCB, portais, API pública | 🟡 Meta pronta mas não configurada; sem API pública |
| **Núcleo** | core/pessoas | Pessoa por organização (cliente, proprietário, locatário) + identidade técnica entre organizações | ✅ `modules/core/pessoas` (0007–0008) |
| | core/tenancy | Organização, filial, equipe, membro | ✅ `organizacoes`, `membros`, `convites` (uma organização ativa por usuário, D3; sem filiais, D4) |
| | notificacoes | Notificação in-app, WhatsApp e e-mail, preferências, opt-in/opt-out | 🟡 `notificacoes`, `lib/whatsapp-*`, `lib/email` |
| | eventos | Publicação e consumo de eventos, outbox, retentativas | ✅ `modules/eventos` (0009, outbox + processador + 8 consumidores) |
| | plataforma | Planos, assinatura BID, admin master, auditoria | 🟡 `planos`, `assinaturas`, `admin_users`, `audit_log` |

### 3.3 Mapa de dependências (alvo)

```mermaid
flowchart TD
  subgraph Núcleo
    core[core: auth · tenancy · pessoas · permissoes]
    eventos[eventos]
    notif[notificacoes]
    shared[shared: ui · lib · supabase]
  end
  subgraph Marketplace
    imoveis --> core
    demandas --> core
    matching --> imoveis
    matching --> demandas
    distribuicao --> demandas
    site --> imoveis
  end
  subgraph CRM
    crm --> demandas
    crm --> imoveis
    parcerias --> matching
    comissoes --> parcerias
  end
  subgraph ERP
    locacoes --> imoveis
    locacoes --> core
    financeiro --> locacoes
    financeiro --> comissoes
    documentos --> core
  end
  subgraph Intelligence
    intelligence --> core
    analytics --> core
    integracoes
  end
  imoveis -. publica .-> eventos
  demandas -. publica .-> eventos
  matching -. publica .-> eventos
  eventos -. dispara .-> notif
  eventos -. dispara .-> crm
  eventos -. dispara .-> intelligence
  notif --> integracoes
  core --> shared
```

Para evitar ciclos: **as setas sólidas (importação) só descem**, e a comunicação "para cima" ou entre ambientes acontece **por evento** (setas pontilhadas). Exemplo: o matching publica `match.criado`, e o CRM e as notificações consomem. O matching nunca importa o CRM.

### 3.3.1 O que já existe em `modules/` (fim da Fase 5)

| Pasta | Conteúdo | Fase |
|---|---|---|
| `modules/core/pessoas/` | regras e serviços de pessoa, associação, revisão (inclui "dados divergentes") | 1, 2 |
| `modules/core/parcerias/` | regras da contraproposta (rodadas, proponente, termos, combinados) e montagem dos termos do match | 2 |
| `modules/core/planos/` | limites do plano (cadastro e matches) lidos da tabela `planos` | 2 |
| `modules/core/notificacoes/` | `rotaDaNotificacao` (só caminho interno) | 2 |
| `modules/crm/regras/` | interações, linha do tempo, visitas, propostas, leads (perda, reativação, recusados), agenda, avisos e **opções padronizadas** (`opcoes.ts`) | 2 |
| `modules/crm/servicos/` | vínculos (lead, negociação, parceria) lidos pela RLS | 2 |
| `modules/crm/componentes/` | painel de detalhe comum do lead e da negociação, follow-ups da Agenda | 2 |
| `modules/eventos/` | outbox, processador e consumidores | 1, 2, 3 |
| `modules/core/equipe/` | regras de papéis e convites (`podeGerirEquipe`, mensagens), serviço do servidor, **painel do gestor** (`regras/painel.ts`, `componentes/PainelEquipe.tsx`) | 3 |
| `modules/core/aceites/` | aceite eletrônico próprio (D1): regras do texto aceito, hash, serviço do servidor | 3 |
| `modules/crm/regras/documentos.ts` + `servicos/documentos-servidor.ts` + `componentes/DocumentosNegocio.tsx` | documentos do negócio e checklist salvo | 3 |
| `modules/comissoes/` | regras (modelos prontos, divisão, pendências, ações por papel), serviço que lê pela RLS e telas (cartão, ERP → Comissões, regra da imobiliária) | 3 |
| `modules/financeiro/regras/` | razão e extrato (`razao.ts`: categorias, sinal, extrato do mês), cobranças (encargos de multa e juros), repasses, a pagar e receber (`contas.ts`), fechamento e CSV (`fechamento.ts`), leitor OFX e sugestões da conferência (`ofx.ts`) — todas puras e com teste | 4 |
| `modules/financeiro/servicos/` | leitura pelo servidor com a sessão do usuário (RLS): razão e saldos, cobranças, repasses, a pagar e receber, fechamento, conciliação | 4 |
| `modules/intelligence/servicos/gateway.ts` | gateway único de IA: limite do mês (`ia_uso_mes`), corte de dados pessoais antes de enviar, chamada à Anthropic (`claude-opus-5-5`, saída em JSON validada por zod), registro em `ia_uso` (só metadados); cliente injetável para teste | 5 |
| `modules/intelligence/regras/` | corte de dados pessoais, custo, "O que fazer hoje" (`hoje.ts`), preço e mercado e previsão (`mercado.ts`) — todas puras e com teste | 5 |
| `modules/intelligence/prompts/` | textos fixos e montagem do contexto: anúncio (sem endereço nem proprietário) e atendimento (nome trocado por `{nome}` só depois da resposta) | 5 |
| `modules/intelligence/componentes/` | `TextosAnuncio`, `OQueFazerHoje`, `AssistenteLead`, `PrecoMercado` (botões dentro das telas existentes, D8) | 5 |
| `modules/site/` | **Arte do post** (feed e story) montada sozinha do cadastro do imóvel e da marca de quem está logado: `regras/arte.ts` (título, faixa, números, destaques, valor, selo, layout das fotos) e `regras/legenda.ts` (legenda e nome do arquivo) — puras e com teste, `servicos/arte-servidor.ts` (leitura pela RLS, colunas explícitas, sem proprietário nem rua; rota `GET /api/imoveis/[id]/arte`), `componentes/desenhar-arte.ts` (canvas), `ArteImovel` e `PainelArte`. Usada em Imóveis (botão de imagem e logo depois do cadastro novo) e no Hub. Fotos externas entram no canvas pelo otimizador do Next (`urlParaCanvas`), senão o navegador bloqueia a exportação | identidade visual (17/12) |

Componentes de tela da Fase 2 ainda em `components/crm/` e `components/matches/` (formato antigo); migram para `modules/crm/componentes/` quando forem tocados. Botões de escolha padronizada: `components/ui/Escolhas.tsx` (`Escolhas` e `DetalheOpcional`).

### 3.4 Diagrama de componentes (por camada)

```mermaid
flowchart LR
  UI[Página app/... — Server Component] -->|chama| SVC[Serviço do módulo — servidor]
  CLI[Componente cliente] -->|Server Action / fetch rota| SVC
  SVC --> REG[Regras puras do módulo]
  SVC --> DB[(Supabase — RLS)]
  SVC -->|publica| EVT[eventos.publicar]
  EVT --> OUT[(eventos_outbox)]
  OUT --> PROC[Processador — cron/route]
  PROC --> NOT[notificacoes]
  PROC --> IA[intelligence]
  PROC --> INT[integracoes: WhatsApp · e-mail · webhooks]
```

---

## 4. Fluxo de dados (exemplos reais)

**Lead orgânico pela home:**

`HomePublica` → `POST /api/public/lead` (service role)
→ `distribuicao.candidatosParaLead` (proximidade, score, cota 2x)
→ grava a demanda com `source = 'organico'` e `corretor_id`
→ *hoje:* chama `gerarMatchesAutomaticos` e `notificarWhatsApp` direto
→ *alvo:* publica `lead.criado`, e o processador cuida de matching, notificação e WhatsApp.

**Imóvel autorizado pelo proprietário:**

`/autorizar/[token]` → `POST /api/public/autorizar/[token]`
→ confere o nome, grava o hash e o IP
→ ativa o imóvel (o gatilho `imoveis_exige_autorizacao` garante que não há ativação sem autorização)
→ *hoje:* chama o matching direto
→ *alvo:* publica `imovel.autorizado`.

---

## 5. Eventos e automações

A estratégia completa está em [DATA-DOMAIN-MAP §6](DATA-DOMAIN-MAP.md#6-eventos-e-notificações). Em resumo:

✅ Implementado na Fase 1 (migração 0009, `modules/eventos/`):

- **Publicação na mesma transação:** gatilhos AFTER nas tabelas gravam em `eventos_outbox` (chave de idempotência única `<tipo>:<id>`). Se a publicação falhar, o registro de negócio é salvo mesmo assim e o erro vai para `eventos_erros_publicacao`; a reconciliação (`eventos_reconciliar()`) republica depois.
- **Processamento:** `/api/cron/eventos` a cada 5 min pelo `pg_cron` do Supabase (job `bid-eventos`), reservando com `for update skip locked` (`eventos_reservar()`), mais o processamento imediato após o Instant Match. Backoff 1/5/15/60 min; na 5ª falha `status = 'falhou'` + alerta em `alertas_admin`.
- **Sem efeito duplicado:** `eventos_entregas` guarda o status por consumidor; reprocessar só repete quem falhou. Notificações têm `evento_id` com índice único por corretor.
- **Monitor:** Admin → Eventos (contagens, falhas, erros de publicação, reprocessar/descartar).
- **Eventos ativos:**
  - `match.criado` → `notificar_corretores_match` (Fase 1);
  - `visita.agendada` → `notificar_visita_agendada` (0012);
  - `proposta.criada` → `notificar_proposta_criada` (0013);
  - `demanda.reativada` → `notificar_demanda_reativada` (0014);
  - `negocio.fechado` (0020) → `gerar_comissao` (Fase 3; idempotente, a rota de fechamento já gera na hora);
  - `membro.entrou` (0025) → `notificar_membro_entrou`; `aceite.registrado`/`aceite.recusado` (0027) → `notificar_aceite`; `comissao.conferida` (0028) → `notificar_comissao`;
  - Fase 4: `cobranca.vencendo`/`cobranca.atrasada`/`pagamento.recebido`/`repasse.realizado` (0031/0032) → `notificar_cobranca`; `comissao.paga` (0033) → `notificar_comissao_paga`; `mes.fechado` (0035) → `notificar_mes_fechado` (avisa os outros donos);
  - `demanda.criada` (0020) segue publicado **sem consumidor** (previsto: distribuição/matching).
- **Agendador:** desde a Fase 2, `pg_cron` + `pg_net` no próprio Supabase (0011): 7 jobs `bid-*` chamam `/api/cron/<rota>` com o `CRON_SECRET` lido do Vault; a Fase 4 somou `bid-cobrancas` (0031, 06:00 de SP), que roda direto no banco (`privado.job_cobrancas()`: gera as cobranças do mês, marca atrasos e publica os avisos). O `schedule:` do GitHub Actions foi desligado.
- **Novo consumidor:** criar em `modules/eventos/consumidores/`, idempotente, e registrar em `CONSUMIDORES` (`modules/eventos/processador.ts`). Novo tipo de evento: gatilho em migração nova, no padrão de `privado.tg_evento_match_criado`.
- **Sem fila externa** (Inngest, QStash, SQS) até o volume justificar. A troca futura é local: só o processador muda.

---

## 6. Escalabilidade e operação

| Tema | Hoje | Recomendação | Status |
|---|---|---|---|
| Ambientes | Banco atual (`glybcgawwsmztrkrnajx`) usado como ambiente de aplicação, por decisão do usuário; cada migração testada antes em transação com rollback, com backup lógico local | Branch do Supabase (ou projeto de homologação) + Preview da Vercel apontando para ele | 🟡 |
| Migrações | `supabase/migrations/` 0001 (baseline) a 0022, cada uma com reversão em `supabase/reversao/`; aplicadas pelo MCP do Supabase depois de teste em transação desfeita e backup lógico local | Supabase CLI no CI quando houver homologação | 🟡 |
| Backups | Plano gratuito sem backup automático | Plano Pro (PITR) antes da virada, ou dump diário agendado | 🔴 |
| Monitoramento de erros | Logs da Vercel | Sentry (gratuito no início) | 🔴 |
| Auditoria | `audit_log` usado só no admin de corretores | Auditar toda ação sensível (financeiro, permissões, exclusões) via serviço `auditar()` | 🟡 |
| API pública e webhooks | Não há | `/api/v1/*` com chave por organização + webhooks assinados (FASE 6) | 🔵 |
| Versionamento | Commits na `main` | Tags semânticas por release + CHANGELOG | 🔵 |
| Tipos do banco | Gerados pelo MCP em `shared/supabase/database.types.ts` (regenerar a cada migração) | Gerar no CI | ✅ |
| Testes | Vitest (153 testes de regras puras) no CI; testes de banco em transação desfeita em `supabase/tests/`; isolamento entre organizações em `supabase/tests/isolamento_organizacoes.sql` | Rodar o SQL de isolamento no CI contra homologação | 🟡 |

---

### 6.1 Operação depois da homologação (H6–H8, 11/12/2026)

- **Região:** funções da Vercel em `cle1` (Cleveland), perto do banco em AWS us-east-2 (`vercel.json`). A troca de domínio não mexe nisso.
- **Resposta rápida nas rotas públicas:** lead e autorização gravam o principal e respondem; e-mail, WhatsApp, matching e a fila de eventos rodam depois da resposta com `after()` (`next/server`). Lead em produção: 1,54 s (antes 15,3 s).
- **Índices:** migração 0038 cria 13 índices nas chaves estrangeiras mais usadas (avisos, matches, parcerias, negociações, lançamentos, follow-ups).
- **Testes de banco:** os 19 arquivos de `supabase/tests` rodam pelo próprio banco (download do commit pelo `pg_net` e execução em bloco desfeito) e contam só o que cada teste cria.
- **Ainda faltam:** monitoramento de erros (RSK-03), backup automático (plano Pro, não autorizado) e tipos do banco regenerados (RSK-116). Ver [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md).

## 7. Roadmap

A sequência foi ajustada em relação à proposta original. Os motivos:

- **A FASE 1 inclui o núcleo de pessoas e organizações**, porque o CRM, o ERP e as comissões dependem dele. Fazer o CRM antes obrigaria a refazê-lo depois.
- **A virada do domínio e a migração de dados do site antigo** (já planejadas em `migracao/`) acontecem **antes** da FASE 1: o núcleo de pessoas absorve os dados migrados de uma vez.

| Fase | Conteúdo | Depende de | Complexidade | Riscos | Pronto quando |
|---|---|---|---|---|---|
| **0. Lançamento** | Ajustes de configuração, backup, migração do site antigo, virada do domínio | — | Média | Perder fotos ou registros; tempo fora do ar | Domínio no BID novo; validação 07 com 100% |
| **1. Fundação** | `shared/supabase` único (acaba com os 37 clientes inline); tipos gerados; `supabase/migrations`; `core/pessoas`; `core/tenancy` (organização + membro, com cada corretor atual virando uma organização unipessoal); permissões por papel; `eventos` + outbox; homologação; Sentry; primeiros testes (regras puras) | 0 | Alta | Regressão em RLS ao introduzir `org_id` | Toda tabela com `org_id` e RLS por organização; 0 clientes admin inline; testes de isolamento passando |
| **2. Marketplace + CRM** | Pipeline único (lead + negócio); interações unificadas (`follow_ups` → histórico); visitas; propostas e contrapropostas; imóveis enviados e rejeitados; reativação; quebrar os componentes gigantes do Marketplace | 1 | Média | Mudar o funil que o corretor já usa | Corretor opera do lead ao fechamento numa tela só |
| **3. Gestão empresarial** | Equipes e filiais; papéis (gestor, corretor, financeiro); comissões (regras por organização); documentos e anexos; assinatura eletrônica | 1, 2 | Alta | Regras de comissão variam muito | Imobiliária com 5+ corretores operando com permissões corretas |
| **4. ERP financeiro** | Livro-razão (`lancamentos`); contas a pagar e receber; repasses automáticos; conciliação (OFX/API bancária); relatórios | 3 | Alta | Erro financeiro é crítico | Fechamento mensal conciliado sem planilha |
| **5. Intelligence** | Gateway de IA (`modules/intelligence`); geração de anúncio; assistente do corretor; sugestão de próximos passos; análise de mercado e preço | 1 (eventos e permissões) | Média | Custo, privacidade, alucinação | Cada uso de IA auditado, com limite por plano e só dados autorizados |
| **6. Ecossistema** | API pública v1; webhooks; portais (ZAP/VivaReal/OLX); módulos por plano; redes, representantes master | 3, 4 | Alta | Contratos de integração | Primeira rede com várias organizações integrada |
| **7. Ecossistema ampliado** (planejamento aprovado em 11/12; começa após o lançamento) | Captura de dados declaratórios (partes do contrato, endereços, IBGE); cadastro fiscal; DIMOB (conferência e arquivo); NFS-e (SEFIN Nacional ou provedor); seguros (registro de apólices; Loft fiança via `grant_id`); catálogo de métricas e BI | 3, 4, 5 | Alta | Credenciamento fiscal, parceria Loft, leiaute DIMOB, contador | 1ª DIMOB conferida sem digitação; 1ª NFS-e em produção restrita | Ver [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md) |

**Status da Fase 1 (2026-12-02):** concluída nas etapas 1–8 ([relatório](FASE-1-RELATORIO.md)). Feito: cliente admin único + trava no ESLint, migrações versionadas 0001–0009 com reversão, tipos gerados, Vitest no CI, organizações e membros, `org_id` em 21 tabelas, 58 políticas por organização (em paralelo às antigas), pessoas + associação dos registros antigos + fila de revisão, identidades HMAC, outbox de eventos com piloto `match.criado`. **Ficou para depois:** remover as políticas antigas por `corretor_id` (só após a tela de membros e um período de observação), homologação separada, Sentry, `organizacaoAtual()`/troca de organização na interface (hoje cada corretor tem uma organização só).

**Status da Fase 2 (2026-12-03):** concluída nas etapas 1–9 e aprovada pelo usuário ([relatório](FASE-2-RELATORIO.md)). Feito: `interacoes` (histórico único), visitas + Agenda, propostas e contrapropostas do cliente, perda e reativação, imóveis enviados e recusados, painel de detalhe comum no CRM, sincronização pessoa ↔ pedido/imóvel, `rota` nas notificações, chat por `parceria_id`, contraproposta de parceria (2 rodadas), limites do plano (cadastro e matches) e escolhas padronizadas nas telas do corretor. **Ficou para depois:** consumidores de `demanda.criada`/`negocio.fechado`, remoção das políticas antigas e do fallback `metadata.redirect`, checklist de documentação salvo no banco (IMP-09).

**Status da Fase 3 (2026-12-04):** concluída nas etapas 1–7 e **aprovada pelo usuário** ([relatório](FASE-3-RELATORIO.md); plano com D1–D6 em [FASE-3-PLANO.md](FASE-3-PLANO.md)). Feito: equipe com convites e papéis (uma organização ativa por usuário, registros ficam com a imobiliária), passar carteira, documentos do negócio em bucket privado + checklist salvo, aceite eletrônico próprio (termo de parceria e contrato), comissões geradas no fechamento com modelos prontos e conferência/pagamento, painel do gestor. **Ficou para depois:** captador ≠ vendedor numa equipe no navegador (NAV-32), apagar os dados de teste (RSK-78), filiais (D4), assinatura com certificado (ICP-Brasil) se o usuário quiser.

**Status da Fase 4 (2026-12-05):** concluída nas etapas 1–7 e **aprovada pelo usuário** ([relatório](FASE-4-RELATORIO.md); plano com D1–D8 em [FASE-4-PLANO.md](FASE-4-PLANO.md)). Feito: livro-razão único gravado só por funções do banco (D8), contas da imobiliária, cobrança de aluguel automática com multa e juros (D2) e taxa de administração (D1), repasse ao proprietário com despesas descontadas (D3), contas a pagar e receber com recorrência, comissão paga no razão (D4), parcelas de venda, fechamento do mês com trava e reabertura só pelo dono (D5), relatórios e CSV, conferência com o extrato do banco por OFX (D6). **Ficou para depois:** extratos OFX reais de cada banco (NAV-47), boleto/PIX gerado pelo BID (não contratado), integração bancária por API, apagar os dados de teste (RSK-78…115), índice legado `lancamentos_origem_uniq` (RSK-85, precisa de autorização).

**Status da Fase 5 (2026-12-10):** concluída nas etapas 1–6 e **aprovada pelo usuário** ([relatório](FASE-5-RELATORIO.md); plano com D1–D8 em [FASE-5-PLANO.md](FASE-5-PLANO.md)). Feito: gateway de IA no servidor com limite de 100 usos/mês por imobiliária (D3), sem telefone, e-mail, documento nem endereço e com o nome do cliente trocado (D4), sem guardar o texto (D5); textos do anúncio no Hub e no imóvel; mensagem de retorno e resumo no painel do lead; "O que fazer hoje" por regra na Visão geral e na Agenda; preço e mercado pela base do BID com 5+ parecidos (D6) e previsão de caixa de 30/60/90 dias. **Ficou de fora de propósito:** assistente de conversa livre (D7), IA na negociação em parceria (RSK-129), dados de mercado externos.

**Pode ser antecipado, por ser barato e de alto valor:** a FASE 5 "geração de descrição de anúncio" depende só do gateway de IA, e o Hub já monta o prompt.

---

## 8. Riscos técnicos e recomendações

| Risco | Prob. | Impacto | Recomendação |
|---|---|---|---|
| Introduzir `org_id` quebrar o isolamento | Média | Crítico | Fazer em migração aditiva: adicionar a coluna, popular, criar política nova em paralelo, testar isolamento (script de simulação de papel) e só depois remover a política antiga |
| Sem testes, regressão silenciosa | Alta | Alto | Testes unitários nas regras puras (matching, score, distribuição, comissão) **antes** de mexer nelas; teste de RLS por SQL |
| Sem backup automático | Alta | Crítico | Plano Pro do Supabase ou dump agendado antes da virada |
| Componentes gigantes | Alta | Médio | Quebrar só quando o módulo for tocado (regra dos escoteiros) |
| Custo de IA sem controle | Média | Médio | Gateway único com cota por organização e plano + registro de uso |
| Envio de WhatsApp indevido | Baixa | Alto | Só pelo canal oficial, com opt-in, opt-out e confirmação humana em mensagens de negociação |

## 9. Ecossistema ampliado (planejamento de 11/12/2026)

Seguros, NFS-e, DIMOB e BI entram como módulos do mesmo monólito — `modules/insurance`, `modules/fiscal`,
`modules/dimob`, `modules/analytics`, `modules/business-intelligence` — com uma camada comum
`modules/integrations/{nucleo,insurance,nfse}` (adaptador por fornecedor, credenciais cifradas no banco, log de
chamadas, webhooks, retentativa pela fila de eventos da Fase 5). Nenhum cria cadastro próprio de pessoas, imóveis,
contratos ou organizações. Chamadas externas **nunca** dentro da requisição do usuário. Detalhe, riscos, custos e
roadmap E1–E10: [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md). Status: planejamento aprovado em 11/12/2026; E1 logo depois do lançamento.

## 10. Sites personalizáveis (aprovado em 11/12/2026)

Sites de imobiliária, filial e corretor dentro da mesma aplicação: tabela `sites` (dono = organização, unidade ou
corretor), versões rascunho/publicado, biblioteca de seções com 3 modelos, rotas `/s/[site]/…`, domínio próprio
resolvido no `middleware` pelo host, leitura pública só por funções que devolvem colunas da vitrine, leads pela
rota existente com origem completa. Achado P1: o catálogo do site atual aparece vazio para visitantes (sem política
de leitura pública em `imoveis`). Detalhe e roadmap W0–W8: [WEBSITE-BUILDER-ARCHITECTURE.md](WEBSITE-BUILDER-ARCHITECTURE.md).
