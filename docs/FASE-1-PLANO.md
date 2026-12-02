# BID — Fase 1 (Fundação): plano técnico

> Status: **AGUARDANDO APROVAÇÃO**. Nada deste documento foi executado.
> Base: auditoria de 2026-12-02 ([ARCHITECTURE](ARCHITECTURE.md), [DATA-DOMAIN-MAP](DATA-DOMAIN-MAP.md), [DEVELOPMENT-STANDARDS](DEVELOPMENT-STANDARDS.md)) e as condições de aprovação do usuário (preservar o histórico, não consolidar pessoas sem segurança, não enfraquecer RLS, não fazer alterações destrutivas, trabalhar em etapas pequenas).

---

## 0. Resumo em uma página

| O que a Fase 1 entrega | O que ela **não** faz |
|---|---|
| Organizações e membros (o corretor de hoje vira uma organização individual, com comportamento idêntico ao atual) | Não muda telas nem fluxos do corretor |
| Pessoas (contatos) pertencentes à organização, ligadas aos pedidos, imóveis e contratos existentes | Não apaga as colunas `cliente_*` / `prop_*` (ficam como cópia legada) |
| `org_id` em todas as tabelas de negócio + RLS por organização **em paralelo** ao RLS atual | Não remove nenhuma política atual nesta fase |
| Sistema de eventos persistido (outbox) com monitor no admin | Não muda matching, score nem distribuição |
| Testes automatizados (regras de negócio e isolamento) + CI | Não unifica funis, chat nem notificações (só apresenta o plano, §9) |
| Ambiente de homologação e migrações versionadas | Não troca o login do admin (fica como decisão, §11) |

São 8 etapas pequenas. Cada uma é aplicada **primeiro em homologação**, validada e só depois aplicada em produção, com aprovação. Cada etapa tem reversão própria.

---

## 1. Modelo proposto

### 1.1 Quatro conceitos que ficam separados

| Conceito | Onde fica | Exemplo |
|---|---|---|
| **Usuário autenticado** (tem login) | `auth.users` + `corretores` (perfil profissional, já existe) | Sidinei faz login |
| **Membro de uma organização** (o que o usuário pode fazer **naquela** organização) | `membros` (novo) | Sidinei é "dono" da organização "Sidinei Sartori" |
| **Pessoa do domínio imobiliário** (pode não ter login) | `pessoas` (novo), sempre **de uma organização** | "Cláudio Ferreira", proprietário do terreno |
| **Relacionamento comercial** (o que a pessoa é **para aquela** organização e o que fez lá) | O próprio registro `pessoas` da organização + os pedidos, imóveis, contratos e interações ligados a ele | Cláudio é proprietário (imóvel X) e comprador (pedido Y) |

### 1.2 Decisão de modelagem: a pessoa pertence à organização

A mesma pessoa real que fala com duas imobiliárias vira **dois registros `pessoas`**, um em cada organização. Cada organização tem o próprio nome, observações, histórico e consentimentos dessa pessoa, e **nada é compartilhado automaticamente**.

Para a plataforma ainda saber que é o mesmo ser humano (antifraude, estatística, evitar lead duplicado entre organizações), há uma tabela técnica **`identidades`**. Ela só guarda o *hash* do documento ou do telefone, fica acessível **apenas pela service role** e nunca é exibida a uma organização.

Alternativa descartada: uma pessoa global com vínculos por organização. Ela obrigaria a decidir quem pode editar o nome e o telefone "oficiais" e vazaria a existência e os dados de contato entre organizações. Ver §11, decisão D1.

### 1.3 Tabelas novas

```sql
organizacoes (
  id uuid pk, tipo text check (tipo in ('autonomo','imobiliaria')),
  nome text not null, slug text unique, documento text,  -- CNPJ/CPF
  criada_por uuid -> corretores, created_at, updated_at
)

membros (
  id uuid pk, org_id uuid -> organizacoes, usuario_id uuid -> corretores,
  papel text check (papel in ('dono','gestor','corretor','financeiro','assistente')),
  status text check (status in ('ativo','convidado','suspenso')) default 'ativo',
  unidade_id uuid null,            -- reservado para filial/equipe (Fase 3), sem FK ainda
  created_at, unique (org_id, usuario_id)
)

pessoas (
  id uuid pk, org_id uuid -> organizacoes not null,
  responsavel_id uuid -> corretores,          -- quem atende essa pessoa na org
  tipo text check (tipo in ('PF','PJ')) default 'PF',
  nome text not null, documento text, telefone text, telefone_norm text,
  email text, observacoes text,                -- privado da org
  origem text,                                 -- organico, slug, manual, importado, migracao_legado...
  identidade_id uuid null,                     -- -> identidades (só service role)
  consentimento_whatsapp boolean default false,
  created_at, updated_at,
  legado jsonb                                 -- de onde veio (tabela/id/colunas originais)
)

identidades (              -- RLS sem política: só service role
  id uuid pk, chave_hash text unique,          -- sha256(documento) ou sha256(telefone_norm)
  tipo_chave text check (tipo_chave in ('documento','telefone')), created_at
)

pessoas_revisao (           -- fila de associações incertas (§4)
  id uuid pk, org_id, motivo text, candidatos jsonb, status text default 'pendente',
  resolvido_por uuid, resolvido_em timestamptz, created_at
)

eventos_outbox (            -- §7
  id uuid pk, tipo text, org_id uuid, payload jsonb, chave_idempotencia text unique,
  status text check (status in ('pendente','processando','processado','falhou')) default 'pendente',
  tentativas int default 0, proxima_tentativa timestamptz default now(),
  erro text, criado_em timestamptz default now(), processado_em timestamptz
)
```

**Papéis de uma pessoa** (comprador, locatário, proprietário, vendedor, interessado): não ficam numa coluna que pode desatualizar. **Derivam dos vínculos**, por uma view `pessoas_papeis`:

| Papel | Vínculo |
|---|---|
| Comprador ou locatário | `solicitacoes.pessoa_id` |
| Proprietário | `imoveis.proprietario_pessoa_id` |
| Locatário ou comprador em contrato | `contratos.pessoa_id` |
| Interessado | `interacoes`, Fase 2 |

### 1.4 Papéis e permissões

As permissões ficam num mapa central em código (`lib/permissoes.ts`) e numa função SQL equivalente:

| Permissão | dono | gestor | corretor | financeiro | assistente |
|---|---|---|---|---|---|
| ver todos os registros da org | ✔ | ✔ | — (só os seus) | ✔ (financeiro) | ✔ (leitura) |
| editar registros de outro membro | ✔ | ✔ | — | — | — |
| financeiro / ERP | ✔ | ver | só os seus contratos | ✔ | — |
| gerenciar membros | ✔ | convidar corretor | — | — | — |

**No corretor autônomo** (organização com 1 membro, papel `dono`), o resultado é exatamente o de hoje: ele vê e edita tudo o que é dele.

---

## 2. Diagrama de entidades (Fase 1)

```mermaid
erDiagram
  auth_users ||--|| corretores : "perfil"
  organizacoes ||--o{ membros : ""
  corretores ||--o{ membros : "usuario"
  organizacoes ||--o{ pessoas : "dona"
  corretores ||--o{ pessoas : "responsavel"
  identidades ||--o{ pessoas : "mesma pessoa real (oculto)"
  organizacoes ||--o{ imoveis : "org_id"
  organizacoes ||--o{ solicitacoes : "org_id"
  organizacoes ||--o{ contratos : "org_id"
  pessoas ||--o{ imoveis : "proprietario_pessoa_id"
  pessoas ||--o{ solicitacoes : "pessoa_id"
  pessoas ||--o{ contratos : "pessoa_id"
  corretores ||--o{ imoveis : "corretor_id (responsavel, mantido)"
  corretores ||--o{ solicitacoes : "corretor_id (mantido)"
  organizacoes ||--o{ eventos_outbox : ""
  organizacoes ||--o{ pessoas_revisao : ""
```

---

## 3. Integração com as 42 tabelas existentes

**Regra:** `corretor_id` **continua existindo** e passa a significar "responsável". `org_id` é acrescentado ao lado dele.

| Grupo | Tabelas | O que muda |
|---|---|---|
| **A. Têm `corretor_id`, recebem `org_id`** (21) | imoveis, solicitacoes, contratos, contrato_parcelas, contrato_encargos, contrato_reajustes, venda_planos, repasses, lancamentos, chamados, vistorias, fichas_cadastrais, follow_ups, notificacoes, negociacoes, hub_canais, bid_opcoes, assinaturas, pagamentos, avaliacoes_cliente, corretor_strikes | `org_id` nullable → backfill pela organização do corretor → índice → `not null` (exceto `bid_opcoes`, onde a linha sem corretor é do sistema). Gatilho `preencher_org_id` em INSERT: se vier só `corretor_id`, preenche a organização principal dele, **então o código atual continua funcionando sem mudança** |
| **B. Herdam pelo pai** (sem `org_id`) | parcela_itens, chamado_historico, vistoria_itens, negociacao_historico, solicitacao_eventos | Nada. As políticas novas consultam o pai |
| **C. Entre organizações** | matches, parcerias, mensagens, avaliacoes | Recebem `org_imovel_id`/`org_solicitacao_id` (matches) e `org_proponente_id`/`org_receptor_id` (parcerias). O acesso continua "os dois lados" e o sigilo até o aceite mútuo não muda |
| **D. Ligação com pessoas** | solicitacoes (`pessoa_id`), imoveis (`proprietario_pessoa_id`), contratos (`pessoa_id`), fichas_cadastrais (`pessoa_id`) | Colunas novas e nullable. As colunas antigas (`cliente_*`, `prop_*`) **ficam** e continuam sendo gravadas pelo código atual até a Fase 2 |
| **E. Plataforma** | corretores, admin_users, planos, audit_log, terms_acceptance, blocked_users, user_reputation, alertas_admin, whatsapp_* | Sem `org_id` (são da plataforma ou do usuário). `audit_log` ganha `org_id` nullable |
| **F. Referência pública** | cities, neighborhoods, indices_economicos | Nada |

---

## 4. Preservação e associação dos registros antigos

**Volume medido em 02/12:**
- 139 ocorrências de pessoa: 85 clientes em pedidos, 53 proprietários em imóveis e 1 em contrato;
- 117 telefones distintos;
- só 3 registros têm CPF/CNPJ;
- 8 nomes de uma palavra só.

**Algoritmo de associação**, sempre **dentro da mesma organização**, nunca entre organizações:

| Nível | Critério | Ação | Casos estimados |
|---|---|---|---|
| 1. Certo | Mesmo CPF/CNPJ | Associa à mesma pessoa | 0–3 |
| 2. Forte | Mesmo telefone **e** mesmo nome completo normalizado (sem acento e sem caixa) | Associa à mesma pessoa | ~9 grupos |
| 3. Ambíguo | Mesmo telefone com nomes diferentes (ex.: "Wereston" / "We"); ou nome de uma palavra que bate com outro | **Não associa.** Cria pessoas separadas + item em `pessoas_revisao` para o corretor decidir | ~5 grupos + 8 nomes curtos |
| 4. Único | Telefone que aparece uma vez | Cria uma pessoa | ~100 |

**O que garante a preservação:**
- **Nenhuma coluna antiga é apagada nem alterada.** `pessoas.legado` guarda de onde cada pessoa veio (tabela, id e valores originais). Cada pedido, imóvel e contrato ganha só o `pessoa_id`.
- **IDs preservados.** Pedidos, imóveis e contratos mantêm seus IDs. As pessoas recebem IDs novos, porque não existiam como entidade.
- **A associação pode ser desfeita.** Zerar `pessoa_id` e apagar as pessoas criadas pela migração (`origem = 'migracao_legado'`) devolve o estado anterior.
- **Revisão pelo corretor:** um item "Contatos para revisar" no CRM mostra os casos ambíguos com as opções "são a mesma pessoa" e "são pessoas diferentes". A decisão fica registrada.
- **Dados que vierem depois** (migração do site antigo e novos leads) passam pelo mesmo algoritmo, chamado pelo serviço `pessoas.encontrarOuCriar(org, dados)`.

---

## 5. Impactos nas políticas RLS

**Princípio:** nesta fase **só se acrescenta**. As políticas atuais (`corretor_id = auth.uid()`) **continuam valendo**. As políticas por organização entram em paralelo. Como o Postgres combina políticas permissivas com OU, o acesso total é **o atual mais o que a organização permite**. Para organizações de 1 membro (100% dos dados de hoje), o resultado é **idêntico**, e isso é verificado por teste (§8).

**Funções novas** (`security definer`, `stable`, `search_path` fixo):
- `minhas_orgs()` → organizações em que o usuário é membro ativo;
- `meu_papel(org)` → papel do usuário na organização;
- `pode_ver_tudo(org)` → `meu_papel in ('dono','gestor','financeiro','assistente')`.

**Política-padrão para o grupo A:**

```sql
create policy org_select on public.<tabela> for select to authenticated
  using (org_id in (select minhas_orgs())
         and (corretor_id = auth.uid() or pode_ver_tudo(org_id)));
create policy org_write  on public.<tabela> for all to authenticated
  using (org_id in (select minhas_orgs())
         and (corretor_id = auth.uid() or meu_papel(org_id) in ('dono','gestor')))
  with check (org_id in (select minhas_orgs()));
```

**Novas tabelas:**

| Tabela | Política |
|---|---|
| `pessoas` | Mesma regra do grupo A, usando `responsavel_id` |
| `membros` | Leitura: membros da mesma organização. Escrita: dono e gestor |
| `organizacoes` | Leitura: membros. Escrita: dono |
| `identidades`, `eventos_outbox`, `pessoas_revisao` (escrita) | Sem política, só service role. A leitura de `pessoas_revisao` segue a organização |

**O que não muda:** as políticas de `matches`, `parcerias` e `mensagens` (dois lados), o acesso por token (autorizar, portal, ficha) e as colunas visíveis ao anônimo em `corretores`.

**Remoção das políticas antigas:** **não acontece na Fase 1.** Só depois que imobiliárias com vários membros existirem e os testes de §8 passarem nos dois regimes, com aprovação específica.

---

## 6. Compatibilidade com o sistema atual

| Ponto | Garantia |
|---|---|
| Código que grava só `corretor_id` | O gatilho `preencher_org_id` completa a organização: nenhuma rota quebra |
| Telas que leem `cliente_nome`, `prop_nome` | As colunas continuam preenchidas: nenhuma tela muda na Fase 1 |
| Cadastro de novo corretor | `handle_new_user` passa a criar também a organização individual e o membro dono (o gatilho existente é estendido, não substituído) |
| Matching, score, distribuição | Intocados. Continuam lendo `corretor_id` e as áreas de atuação |
| Login do corretor | Intocado |
| Login do admin master | Intocado na Fase 1 (decisão D2, §11) |
| Rotas com service role | Passam a usar `clienteAdmin()` (troca mecânica nos 37 arquivos) |

---

## 7. Sistema de eventos

Atende os requisitos de persistência, status, tentativas, idempotência, falhas, reprocessamento e monitor.

- **`publicar(tipo, payload, { orgId, chave })`** grava em `eventos_outbox`. **Ela nunca lança erro para quem chama**: qualquer falha vira `console.error` e um alerta no admin, então a operação principal (salvar o imóvel, criar o lead) **nunca falha por causa do evento**.
- **Idempotência:** `chave_idempotencia` única (por exemplo, `match.criado:<match_id>`). Publicar duas vezes não duplica nada.
- **Processamento:** `/api/cron/eventos`, protegido por `CRON_SECRET` e executado a cada minuto pelo GitHub Actions.
  - Pega até 50 eventos pendentes com `for update skip locked`, marca como `processando` e chama os consumidores registrados.
  - Sucesso vira `processado`. Erro faz `tentativas += 1` e agenda nova tentativa com backoff de 1, 5, 15 e 60 minutos.
  - Na 5ª falha o status vira `falhou` e gera um alerta.
- **Consumidores:** cada um também é idempotente. Ex.: "notificar corretor do match" confere se a notificação já existe.
- **Monitor:** tela **Admin → Eventos** com contagem por status, falhas recentes com o erro e os botões "Reprocessar" e "Descartar".
- **Adoção gradual:** a Fase 1 só cria a infraestrutura e migra **um** fluxo piloto, o **`match.criado` → notificações**. Os efeitos diretos atuais continuam até cada um ser migrado e validado.

---

## 8. Testes e validação

### 8.1 Automatizados (novos)

| Tipo | O que testa | Como |
|---|---|---|
| Unidade (Vitest) | `matching`, `score`, `distribuicao`, `areas`, `tipos-imovel`, `vencimento`, `autorizacao`; associação de pessoas (níveis 1–4); `publicar` e backoff | `npm test`; fixam o comportamento **atual** antes de mexer |
| Banco (SQL) | Os 5 cenários de isolamento (abaixo) + equivalência antes/depois | `supabase/tests/*.sql`: transação com `set role authenticated` e `request.jwt.claims` simulando cada usuário, terminando em `rollback` |
| CI | lint + tsc + Vitest | GitHub Actions em todo push |

### 8.2 Cenários de isolamento (obrigatórios)

1. **Organização A × organização B:** o membro de A vê 0 registros privados de B, em todas as tabelas dos grupos A e D e em `pessoas`.
2. **Membro sem autorização:** um corretor da organização não vê os pedidos e pessoas de outro corretor da mesma organização, nem o financeiro.
3. **Gestor:** vê os registros da sua organização e **nada** de outra.
4. **Corretor autônomo:** para cada corretor existente, `count(*)` visível em cada tabela **antes** = **depois** da migração.
5. **Administradores:** o admin master (service role pelas rotas `/admin`) continua acessando o que acessa hoje, e cada acesso dele a dados de organização é auditado.

Também se verifica que um usuário só autenticado, sem `membros` (por exemplo, recém-cadastrado antes do gatilho), **não** vê nada de organização nenhuma.

### 8.3 Validação de dados da migração

- Contagens: as ocorrências de pessoa ligadas a `pessoas` mais as que estão em revisão somam 139.
- Nenhum pedido, imóvel ou contrato perdeu dados (comparação das colunas legadas antes/depois).
- 100% dos registros dos grupos A e D com `org_id` preenchido.

---

## 9. Consolidação de duplicidades (só plano; executa na Fase 2, com aprovação)

| Estrutura | Função atual | Oficial | Preservar | Compatibilidade | Impacto |
|---|---|---|---|---|---|
| **Funil de leads** (`solicitacoes.kanban_coluna`, aba Leads) × **funil de negociações** (`negociacoes.coluna`) | Leads: atendimento do pedido do cliente (novo → atendido). Negociações: parceria e venda (match → fechamento) | Um **pipeline** com dois tipos de cartão: "atendimento" (pedido) e "negócio" (parceria/venda). Etapas por tipo | Coluna atual de cada lead e negociação; `negociacao_historico` | `kanban_coluna` e `coluna` continuam gravadas em paralelo até a troca das telas | CRM (2 abas viram 1 com filtro), `api/solicitacoes/[id]/kanban`, `api/negociacoes/[id]/mover`. RLS sem mudança |
| **`follow_ups`** (7) × **`solicitacao_eventos`** (9) | Os dois registram contato com o cliente: follow_ups pelo cron de follow-up; eventos pelo botão "registrar contato" | **`interacoes`** (generalização de `solicitacao_eventos`, com `pessoa_id` e `negociacao_id` opcionais) | As 16 linhas, com data e canal | View `follow_ups_v` para quem ainda lê `follow_ups` | Cron de follow-up, Solicitações, linha do tempo do CRM |
| **Chat** `mensagens.negociacao_id` × `mensagens.parceria_id` | negociacao_id: o chat antigo; parceria_id: o chat entre os dois corretores | **`parceria_id`** (a conversa é da parceria, que tem os dois lados) | Mensagens antigas: backfill de `parceria_id` a partir da negociação | `useChat` já aceita as duas chaves; a política antiga fica até o backfill | `hooks/useChat`, contador de não lidas (já usa RLS). Hoje há 0 mensagens: risco baixo |
| **Destino da notificação** `rota` × `metadata.redirect` | Dois campos para o link da notificação | **`rota`** | `redirect` dos registros antigos copiado para `rota` | A tela lê `rota ?? metadata.redirect` até o backfill | NotificacoesClient e os pontos que gravam `redirect` (26) |

---

## 10. Arquivos e tabelas que serão modificados

**Banco** (migrações numeradas em `supabase/migrations/`, todas aditivas):

| # | Migração | Tabelas |
|---|---|---|
| 0001 | baseline (esquema atual, só documental) | — |
| 0002 | organizações e membros + funções `minhas_orgs`, `meu_papel`, `pode_ver_tudo` + backfill (1 org por corretor) + extensão de `handle_new_user` | `organizacoes`, `membros` |
| 0003 | `org_id` nos 21 do grupo A e colunas de org nos 4 do grupo C + gatilho `preencher_org_id` + backfill + índices | 25 tabelas existentes (só colunas novas) |
| 0004 | políticas por organização em paralelo | 21 + novas |
| 0005 | pessoas, identidades, pessoas_revisao + view `pessoas_papeis` + colunas `pessoa_id`/`proprietario_pessoa_id` | `pessoas`, `identidades`, `pessoas_revisao`; colunas em solicitacoes, imoveis, contratos, fichas_cadastrais |
| 0006 | associação dos registros antigos (algoritmo §4) | `pessoas`, `pessoas_revisao`; preenche `pessoa_id` |
| 0007 | `eventos_outbox` | `eventos_outbox` |
| — | `audit_log.org_id` (nullable) | audit_log |

**Código:**

| Arquivo | Mudança |
|---|---|
| `lib/supabase/rota.ts` → `shared/supabase/` | Único ponto de cliente; os 37 arquivos com cliente inline passam a usar `clienteAdmin()` |
| `shared/supabase/database.types.ts` | Novo (gerado) |
| `lib/permissoes.ts` | Novo: mapa papel → permissões |
| `modules/core/tenancy/` | Novo: `organizacaoAtual()`, `membroAtual()` |
| `modules/core/pessoas/` | Novo: `encontrarOuCriar`, associação, normalização |
| `modules/eventos/` | Novo: `publicar`, processador, registro de consumidores |
| `app/api/cron/eventos/route.ts` | Novo |
| `app/admin/eventos/` | Novo: monitor |
| `app/(dashboard)/crm/` | Novo item "Contatos para revisar" (só a fila de revisão) |
| `lib/match-auto.ts` | Piloto: publica `match.criado` em vez de notificar direto (o comportamento visível é igual) |
| `.github/workflows/ci.yml`, `.github/workflows/crons.yml` | CI novo; cron de eventos |
| `vitest.config.ts`, `**/*.test.ts`, `supabase/tests/*.sql` | Testes |
| `docs/*.md` | Atualizados ao fim de cada etapa |

**Não serão modificados:** `lib/matching.ts`, `lib/score.ts`, `lib/distribuicao.ts` (regras), o login, as telas atuais do corretor e o site público.

---

## 11. Riscos e decisões pendentes

### Decisões (precisam da sua resposta)

| # | Decisão | Recomendação |
|---|---|---|
| **D1** | Pessoa **por organização** (+ identidade técnica oculta) ou pessoa global com vínculos | **Por organização.** Isola dados privados por construção e evita conflito de edição |
| **D2** | Login do admin master: unificar no Supabase Auth (com 2FA) ou manter o JWT próprio | **Unificar na Fase 1b**, com plano de compatibilidade: as duas formas funcionam juntas por 30 dias e o admin antigo é desligado depois. Nada muda até você aprovar |
| **D3** | Homologação: projeto Supabase separado (grátis) ou branch (plano Pro) | **Plano Pro** (cerca de US$ 25/mês): branches + **backup diário com restauração (PITR)**, que também resolve o risco de não ter backup antes da virada |
| **D4** | Filial, equipe e departamento: criar a tabela `unidades` já ou só na Fase 3 | **Fase 3.** `membros.unidade_id` fica reservado para não bloquear a evolução |
| **D5** | Ordem em relação ao lançamento: Fase 1 antes ou depois da virada do domínio e da migração do site antigo | **Depois da virada**, para a migração entrar uma vez só no modelo novo de pessoas. Se a virada demorar, a Fase 1 pode ir antes, e a migração (`migracao/`) é ajustada para chamar `encontrarOuCriar` |

### Riscos

| Risco | Mitigação |
|---|---|
| Uma política nova abrir acesso indevido | Só política aditiva + teste de equivalência (§8.2, cenário 4) em homologação antes de produção |
| Desempenho das funções de RLS | `stable` + `security definer` + índice em `membros(usuario_id)` e em `org_id`. Medir com `explain` nas listas grandes |
| Associação errada de pessoas | Só níveis 1–2 automáticos; o resto vai para revisão; reversível pela origem `migracao_legado` |
| Gatilho `preencher_org_id` mascarar um bug | Ele só age quando `org_id` vem nulo e o corretor tem exatamente uma organização. Com mais de uma, rejeita e loga |
| Esforço maior que o previsto | Etapas independentes: dá para parar entre etapas sem deixar o sistema pela metade |

---

## 12. Sequência de execução (após aprovação)

| Etapa | Conteúdo | Validação para seguir |
|---|---|---|
| 1 ✅ | Homologação + migrações versionadas + baseline + tipos gerados + Vitest/CI + testes das regras atuais | CI verde; homologação igual à produção |
| 2 ✅ | Cliente Supabase único (troca nos 37 arquivos; `shared/supabase/admin.ts` + trava no ESLint) | lint/tsc/testes; smoke test das rotas |
| 3 ✅ | Organizações e membros (migrações 0003 + 0004; a 0002 foi a correção de segurança das funções) | Toda organização criada; cadastro novo cria organização |
| 4 ✅ | `org_id` + gatilho + backfill (0005) | 100% preenchido; rotas antigas gravando normalmente |
| 5 ✅ | Políticas por organização em paralelo (0006) | 5 cenários de isolamento + equivalência |
| 6 ✅ | Pessoas + associação + fila de revisão (0007–0008) | Contagem 139 = associadas + em revisão; telas iguais |
| 7 ✅ | Eventos + monitor + piloto `match.criado` (0009) | Notificações iguais às de hoje; falha simulada não quebra o lead |
| 8 ✅ | Atualização dos 3 documentos + relatório da fase ([FASE-1-RELATORIO.md](FASE-1-RELATORIO.md)) | Sua revisão |

Cada etapa vai para produção só depois da validação em homologação **e da sua autorização** para alterar produção.

---

## 13. Ajustes exigidos na aprovação (2026-12-02) — prevalecem sobre as seções anteriores

> Aprovação do usuário em 2026-12-02 com 5 ajustes. Decisão posterior do mesmo dia: **usar o banco atual (glybcgawwsmztrkrnajx) como ambiente de aplicação**, sem projeto de homologação separado. Para manter a segurança: (1) cada migração roda antes **no próprio banco dentro de `begin … rollback`** (DDL do Postgres é transacional), com todos os testes de isolamento — nada persiste até passar; o PGlite foi descartado porque exigiria uma cópia fiel do esquema que não dá para exportar com segurança pelo navegador; (2) **backup lógico** de todas as tabelas (JSON local, fora do git) antes de cada migração; (3) migrações só aditivas, com script de reversão; (4) relatório ao fim de cada etapa antes de seguir.

### 13.1 RLS de escrita por papel (substitui o exemplo de §5)

Regras gerais, garantidas **no banco** (não só em política):
- **`org_id` é imutável** depois de criado (gatilho `bloquear_troca_org`), e o **responsável (`corretor_id`) precisa ser membro ativo da mesma organização** (gatilho `validar_responsavel_org`, em INSERT e UPDATE). Isso impede inserir registros "em nome de" outra org ou de alguém de fora — mesmo pelas políticas antigas, que só conferem `corretor_id = auth.uid()`.
- Trocar o responsável de um registro (`corretor_id`) só é permitido a **dono** e **gestor**.

Matriz por operação (tabelas do grupo A; ERP = contratos, parcelas, encargos, reajustes, venda_planos, repasses, lancamentos):

| Papel | SELECT | INSERT (WITH CHECK) | UPDATE (USING / WITH CHECK) | DELETE |
|---|---|---|---|---|
| dono | toda a org | `org_id ∈ minhas_orgs` e responsável membro da org | toda a org / responsável membro da org | toda a org |
| gestor | toda a org | idem dono | toda a org / idem | registros dos corretores (não do dono) |
| corretor | só onde `corretor_id = auth.uid()` | **só com `corretor_id = auth.uid()`** | só os seus / continua `corretor_id = auth.uid()` | só os seus |
| financeiro | ERP da org (leitura do resto: não) | só tabelas ERP, com responsável membro da org | só tabelas ERP | não |
| assistente | toda a org (leitura) | só com `corretor_id = auth.uid()` | só os seus | não |

Para o corretor autônomo (org de 1, papel dono), as linhas "dono" e "corretor" coincidem: comportamento idêntico ao atual.

**Testes de isolamento apresentados ANTES de aplicar as políticas** (rodados no banco atual dentro de transação com `rollback`, antes de qualquer aplicação definitiva): org A × org B (ler/inserir/alterar/apagar: 0 linhas e erro de política), corretor da mesma org lendo/alterando registro de outro corretor (bloqueado), corretor inserindo com `corretor_id` de outro (bloqueado), gestor dentro da org (permitido) e fora (bloqueado), financeiro fora do ERP (bloqueado), assistente tentando alterar (bloqueado), troca de `org_id` (bloqueada para todos), responsável de fora da org (bloqueado), equivalência do autônomo (contagens antes = depois), anônimo (nada).

### 13.2 Identidades com HMAC (substitui §1.3/`identidades`)

- Chave = **HMAC-SHA256(valor normalizado, segredo do servidor)**, não hash simples: telefone e CPF têm espaço pequeno e um hash puro seria revertido por força bruta se o banco vazasse. O segredo (`IDENTIDADE_HMAC_KEY`) fica só em variável de ambiente do servidor — **nunca no banco**, nunca `NEXT_PUBLIC_`. O cálculo acontece no Node (serviço), não em SQL.
- Coluna `versao_chave` para permitir rotação (recalcular com a chave nova, manter as duas durante a troca).
- **Sem coluna `identidade_id` em `pessoas`.** O elo fica numa tabela à parte, `pessoas_identidades (pessoa_id, identidade_id)`, também só service role — assim nenhuma org enxerga um identificador comum que permitiria correlacionar registros de outra org.
- Uso restrito: antifraude e deduplicação de lead entre orgs pela plataforma. Nenhuma tela de organização lê isso.

### 13.3 Eventos: consistência transacional (substitui §7)

- **Publicação na mesma transação do negócio:** os eventos de domínio nascem de **gatilhos AFTER** nas tabelas (ex.: `matches` INSERT → `match.criado`; `imoveis` autorização → `imovel.autorizado`; `solicitacoes` INSERT → `demanda.criada`). O registro de negócio e o evento são gravados juntos ou nenhum dos dois. Para eventos que não correspondem a uma única escrita, a operação vira uma **função SQL (RPC)** que grava o negócio e o evento na mesma transação.
- **Falha de publicação não derruba o negócio:** o gatilho envolve a inserção no outbox em `begin … exception when others` — se falhar, grava em `eventos_erros_publicacao` (tabela mínima) e deixa a operação seguir. Um **job de reconciliação** (no mesmo cron) varre os registros recentes sem evento correspondente e republica; a chave de idempotência (`<tipo>:<id do registro>`) impede duplicata.
- **Sem duplicar efeitos:** cada consumidor tem sua linha em `eventos_entregas (evento_id, consumidor, status, tentativas, erro, unique(evento_id, consumidor))`. Reprocessar só repete os consumidores que falharam. Efeitos externos carregam a origem: notificações ganham `evento_id` com índice único `(evento_id, corretor_id)`; envios de WhatsApp usam o `evento_id` como referência e conferem antes de reenviar.
- **Rastreável e recuperável:** status por evento e por consumidor, número de tentativas, último erro, próxima tentativa; tela Admin → Eventos com reprocessar/descartar e contagem de erros de publicação e reconciliações.

### 13.4 Decisões que dependem de autorização específica

Apresentadas em documentos próprios, **não executadas**:
- [DECISAO-SUPABASE-PRO.md](DECISAO-SUPABASE-PRO.md) — custos e impactos.
- [DECISAO-LOGIN-ADMIN.md](DECISAO-LOGIN-ADMIN.md) — migração do login administrativo.

### 13.5 Compatibilidade (reafirmada)

Não mudam: comportamento do corretor autônomo, login de corretor e de admin, telas, matching, score, distribuição e demais regras de negócio. Cada etapa termina com verificação de equivalência (contagens visíveis por usuário antes = depois, rotas principais respondendo igual).

### 13.6 Registro de execução

| Etapa | Migrações | Observações |
|---|---|---|
| 1 | 0001 (documental) | Baseline e tipos gerados pelo MCP do Supabase |
| 2 | — | `clienteAdmin()` único em `shared/supabase/admin.ts` + trava no ESLint |
| extra | 0002 | Funções de gatilho sem EXECUTE externo e com `search_path` fixo (advisors) |
| 3 | 0003, 0004 | `organizacoes`/`membros` só com leitura via RLS (escrita só service role até existir a tela de membros); funções de tenancy no esquema `privado` (fora da API). **Correção:** `handle_new_user_onboarding` gravava colunas inexistentes e derrubava todo cadastro pela tela /cadastro |

| 4 | 0005 | `org_id` em 21 tabelas + orgs dos dois lados em matches/parcerias; gatilho `privado.tg_org_responsavel`. **Ajuste ao 13.1:** a redistribuição de leads (plataforma/service role) troca o responsável entre organizações, então para a plataforma o `org_id` acompanha o novo responsável (ou fica nulo se o lead volta sem corretor); para o usuário logado o `org_id` é imutável. Trocar só o `org_id` é bloqueado para todos |

| 5 | 0006 | 58 políticas `org_*` (TO authenticated) em 14 tabelas + 4 filhas; funções `privado.tenho_papel` e `privado.papel_de`. Testes de isolamento apresentados e aprovados antes de aplicar; equivalência dos 5 corretores idêntica antes/depois. **Ajustes:** dados pessoais (notificacoes, hub_canais, bid_opcoes, assinaturas, pagamentos, avaliacoes_cliente, corretor_strikes) ficam fora das políticas de organização; gestor só lê o ERP (matriz 1.4). Políticas antigas mantidas |
| 6 | 0007, 0008 | `pessoas`, `pessoas_revisao`, `identidades`, `pessoas_identidades`, view `pessoas_papeis`; colunas `pessoa_id`/`proprietario_pessoa_id` com gatilho `privado.tg_vincular_pessoa` (registros novos e os que mudam de organização). Associação dos antigos: 139/139 registros ligados (85 pedidos, 53 imóveis, 1 contrato) a 124 pessoas; 5 casos em revisão (mesmo telefone, outro nome); 0 ligações entre organizações; colunas antigas intactas. Identidades HMAC geradas pelo cron de hora em hora (`/api/cron/identidades`) com `IDENTIDADE_HMAC_KEY` só no servidor; sem a chave o cron só registra "ignorado". Tela "Contatos para revisar" no CRM (`POST /api/pessoas/revisao/[id]`). **Limite da Fase 1:** editar `cliente_*`/`prop_*` depois não atualiza a pessoa (a pessoa guarda o primeiro valor; sincronização fica para a Fase 2) |
| 7 | 0009 | `eventos_outbox` (chave de idempotência única), `eventos_entregas` (status por consumidor), `eventos_erros_publicacao`; `notificacoes.evento_id` com índice único (evento_id, corretor_id). Gatilho AFTER INSERT em `matches` publica `match.criado` na mesma transação; se a publicação falhar o match é salvo e o erro registrado. Funções `eventos_reservar` (for update skip locked, reserva de 10 min) e `eventos_reconciliar`, só service role. Código em `modules/eventos` (backoff 1/5/15/60 min, 5ª falha = "falhou" + alerta no admin); cron `/api/cron/eventos` a cada 5 min; monitor em Admin → Eventos (reprocessar/descartar). **Piloto:** o aviso no app do Instant Match (`lib/match-auto.ts`) passou a sair pelo consumidor `notificar_corretores_match`, processado logo após gravar os matches. As rotas de parceria manual e de matching por pedido continuam avisando direto; o consumidor não repete aviso de par já avisado. **Ajuste ao §7:** GitHub Actions não roda a cada minuto (mínimo 5 min) |
| 8 | — | ARCHITECTURE, DATA-DOMAIN-MAP e DEVELOPMENT-STANDARDS atualizados; teste de isolamento reutilizável em `supabase/tests/isolamento_organizacoes.sql` (0 vazamentos em 10 tabelas); relatório em [FASE-1-RELATORIO.md](FASE-1-RELATORIO.md) |

A numeração das migrações seguintes passa a ser: 0005 `org_id`, 0006 políticas, 0007–0008 pessoas, 0009 eventos.
