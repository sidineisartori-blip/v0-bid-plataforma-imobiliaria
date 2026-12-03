# BID — Plano técnico da Fase 2 (Marketplace + CRM)

> Status: **aprovado em 2026-12-02** com as recomendações D1–D5 (manter as 5 etapas do PRD; contraproposta de parceria incluída como etapa 8; recusados escondidos só na tela do pedido; abas separadas com detalhe comum; sem WhatsApp ao cliente na visita).
> Base: [ARCHITECTURE §7](ARCHITECTURE.md#7-roadmap), [FASE-1-PLANO §9](FASE-1-PLANO.md#9-consolidação-de-duplicidades-só-plano-executa-na-fase-2-com-aprovação) (consolidação de duplicidades), [FASE-1-RELATORIO §6](FASE-1-RELATORIO.md) e os requisitos v2 (módulos 07 e 08).
> Mesmo protocolo da Fase 1: cada etapa com backup lógico, migração aditiva testada em transação com rollback, script de reversão, relatório e **sua aprovação antes da próxima**.

---

## 0. Resumo em uma página

**Objetivo:** o corretor opera do lead ao fechamento numa tela só. Ele vê e registra tudo o que aconteceu com o cliente: contatos, imóveis enviados e recusados, visitas e propostas. Leads perdidos não somem: podem ser reativados.

**Situação de hoje (02/12):**
- O CRM tem duas abas independentes:
  - **Leads:** `solicitacoes.kanban_coluna`, com 85 pedidos, todos em "novo";
  - **Negociações:** `negociacoes.coluna`, com 3 registros em "Match", espelhadas nos dois lados da parceria.
- O histórico está espalhado:
  - `solicitacao_eventos`: 9 linhas (contato, mensagem automática);
  - `follow_ups`: 7, usada como agenda do cron;
  - `negociacao_historico`: 2.
- Não existem visitas, propostas nem motivo de perda.
- A contraproposta entre corretores (requisitos v2, módulo 07) não existe.
- O volume de dados é pequeno, então a migração é de baixo risco.

**O que muda:**

| # | Entrega | Tabelas novas | Telas |
|---|---|---|---|
| A | **Interações unificadas** (linha do tempo do cliente) | `interacoes` | Detalhe do lead e do negócio |
| B | **Visitas** (agendar, realizar, feedback) | `visitas` | Card, detalhe, aba Agenda |
| C | **Propostas e contrapropostas** do cliente | `propostas` | Detalhe do negócio e do lead |
| D | **Imóveis enviados e recusados**, com motivo | (em `interacoes`) | Detalhe do lead |
| E | **Perda e reativação** de leads | colunas em `solicitacoes` | Filtro "Perdidos" e "Para reativar" |
| F | **CRM unificado**: um detalhe comum para lead e negócio + aba **Agenda** do dia | — | CRM |
| G | **Sincronização pessoa ↔ pedido/imóvel** (limite da Fase 1) | — | — |
| H | **Mais eventos:** `visita.agendada`, `proposta.criada`, `negocio.fechado`, `demanda.criada` | — | Admin → Eventos |
| I | **Consolidações pequenas** (FASE-1-PLANO §9): chat por `parceria_id`, link da notificação só em `rota` | — | — |
| J | *(depende da decisão D2)* **Contraproposta de parceria** (máx. 2 rodadas) | colunas em `parcerias` | Matches |

**O que não muda:**
- o algoritmo de matching e o score;
- a distribuição de leads e as comissões;
- o login;
- as políticas RLS existentes;
- as 5 etapas do Kanban de negócio do PRD 7.1, salvo decisão D1.

**Não entra na Fase 2:**
- comissões e regras por organização (Fase 3);
- tela de membros e equipes (Fase 3);
- assinatura Certisign;
- ERP;
- IA;
- remoção das políticas antigas.

---

## 1. Modelo de dados (migrações 0010–0015, todas aditivas)

Regras gerais das tabelas novas:
- Todas têm `org_id` e `responsavel_id`. O `org_id` é preenchido pelo gatilho `privado.tg_org_responsavel`, que já existe.
- Todas têm `pessoa_id` opcional e `created_by`.
- Todas têm RLS no padrão `org_*` da Fase 1 (§13.1).
- **Compartilhamento com o parceiro:** quando o registro pertence a um negócio em parceria, carrega `parceria_id`. As duas partes da parceria podem **ler**; só o lado que criou pode alterar. O parceiro só vê os dados do cliente se `parcerias.dados_liberados` for verdadeiro, que já é a regra atual de sigilo.

### 1.1 `interacoes` (0010) — substitui `solicitacao_eventos` e o lado "histórico" de `follow_ups`

```
interacoes (
  id, org_id, responsavel_id, created_by,
  pessoa_id?, solicitacao_id?, negociacao_id?, parceria_id?, imovel_id?,
  tipo  -- contato | mensagem_auto | follow_up | imovel_enviado | imovel_recusado
        -- | visita | proposta | mudanca_etapa | nota | reativacao | perda
  canal?        -- whatsapp | telefone | email | presencial | sistema
  resultado?    -- ok | sem_resposta | recusado | ...
  detalhe?, metadata jsonb, ocorreu_em, created_at
)
```

**Dados antigos:**
- `solicitacao_eventos`: as 9 linhas são copiadas.
- `follow_ups`: as 3 com status "enviado" são copiadas.
- `negociacao_historico`: as 2 linhas viram `mudanca_etapa`.
- Todas guardam `metadata.legado = {tabela, id}`.

**Compatibilidade:**
- As tabelas antigas ficam intactas.
- As rotas `contato`, `enviar-imovel`, `eventos` e o cron de follow-up passam a gravar em `interacoes` **e** na tabela antiga até o fim da fase (gravação dupla).
- `follow_ups` continua sendo a **agenda** do cron: é uma fila de lembretes, não histórico.

### 1.2 `visitas` (0011)

```
visitas (
  id, org_id, responsavel_id, created_by, pessoa_id?,
  solicitacao_id?, negociacao_id?, parceria_id?, imovel_id,
  agendada_para timestamptz, duracao_min?, local_encontro?,
  status  -- agendada | realizada | cancelada | nao_compareceu
  feedback_cliente?, interesse (1-5)?, observacoes?, created_at, updated_at
)
```

- Agendar uma visita grava a `interacao` do tipo "visita" e publica `visita.agendada`, que avisa no app o corretor parceiro e o responsável.
- Ao mover o card para a etapa "Visita", o sistema oferece agendar. Não é obrigatório.

### 1.3 `propostas` (0012) — propostas do **cliente** pelo imóvel

```
propostas (
  id, org_id, responsavel_id, created_by, pessoa_id?,
  solicitacao_id?, negociacao_id?, parceria_id?, imovel_id,
  proposta_anterior_id?  -- forma a cadeia proposta -> contraproposta
  autor   -- cliente | proprietario
  valor numeric, forma_pagamento?, condicoes?, validade?,
  status  -- enviada | contraproposta | aceita | recusada | expirada | retirada
  created_at, updated_at
)
```

- Uma contraproposta é uma nova linha que aponta para a anterior. A anterior passa a "contraproposta".
- Uma proposta aceita sugere mover o card para "Fechamento". Não move sozinha.
- Publica `proposta.criada`, que avisa o parceiro.

### 1.4 Perda e reativação (0013)

- Colunas novas em `solicitacoes`: `perdida_em`, `motivo_perda` (preço, desistiu, comprou com outro, sem retorno, outro) e `reativada_em`.
- **"Perdido"** é um estado do lead, não uma coluna nova do Kanban. O card sai do quadro e vai para o filtro "Perdidos".
- **"Para reativar"** mostra os perdidos há 30 a 180 dias, mais os ativos sem interação há mais de 30 dias.
- Reativar:
  - volta o lead para "Em Contato";
  - registra a interação "reativacao";
  - publica `demanda.reativada`.
  - **Não** chama o matching de outro jeito: ele roda como hoje para pedidos ativos.

### 1.5 Imóveis enviados e recusados (em `interacoes`)

- "Enviar imóvel" continua como hoje e passa a gravar também `interacoes` com `tipo = imovel_enviado`.
- Botão "Cliente recusou", com motivo: grava `imovel_recusado`.
- Na lista de sugestões **daquele pedido**, os imóveis recusados ficam escondidos por padrão, com a opção "mostrar recusados". **O score e o algoritmo não mudam:** é só um filtro na tela (decisão D3).

### 1.6 Sincronização pessoa ↔ registros (0014)

Gatilho em `solicitacoes` e `imoveis`, disparado na mudança de `cliente_*` ou `prop_*`:

- **A pessoa só está ligada a este registro:** os dados da pessoa são atualizados (nome, telefone, e-mail, documento).
- **A pessoa está ligada a outros registros:** a pessoa não é alterada. Entra na fila "Contatos para revisar" com o motivo "dados divergentes", e o usuário decide.
- **O telefone ou o documento passou a coincidir com outra pessoa da organização:** o registro é religado pelo algoritmo de associação da Fase 1, níveis 1 e 2.

As colunas antigas continuam sendo a fonte do que a tela mostra. A pessoa nunca sobrescreve o pedido.

### 1.7 Consolidações pequenas (0015)

- **Chat:** `mensagens.parceria_id` passa a ser a chave oficial. Hoje há 0 mensagens: só se ajustam a política e o hook.
- **Notificações:**
  - 104 delas têm `metadata.redirect` e `rota` vazia: a migração copia para `rota`;
  - a tela lê `rota ?? metadata.redirect` até o fim da fase;
  - os pontos que gravam `redirect` passam a gravar `rota`.

### 1.8 Contraproposta de parceria (0016, só se D2 = sim)

- `parcerias` ganha `rodada` (0–2) e `termos_historico jsonb`, com cada proposta de divisão, responsável e prazo.
- O receptor pode aceitar, recusar ou contrapropor. Na 2ª rodada, só aceitar ou recusar.
- **A divisão de comissão continua sendo um valor que os corretores combinam.** Nenhum cálculo automático de comissão muda.

---

## 2. Eventos novos (outbox da Fase 1)

| Evento | Gatilho | Consumidor na Fase 2 |
|---|---|---|
| `visita.agendada` | INSERT em `visitas` | aviso no app ao parceiro e ao responsável |
| `proposta.criada` | INSERT em `propostas` | aviso no app ao parceiro |
| `negocio.fechado` | negociação movida para "Fechamento" | nenhum por enquanto. Fica registrado para comissões (Fase 3) e analytics |
| `demanda.criada` | INSERT em `solicitacoes` | nenhum por enquanto. Serve para medir e, depois, migrar o aviso de lead novo |
| `demanda.reativada` | reativação | aviso no app ao responsável |

Cada consumidor é idempotente, como o piloto `match.criado`, e todos aparecem em Admin → Eventos.

---

## 3. Telas

1. **CRM → detalhe comum (painel lateral)**, igual para lead e negócio:
   - dados do cliente (respeitando o sigilo da parceria);
   - linha do tempo (`interacoes`);
   - visitas;
   - propostas;
   - imóveis enviados e recusados;
   - ações rápidas: registrar contato, agendar visita, nova proposta, marcar perdido.
2. **CRM → abas** "Negócios", "Leads", **"Agenda"** e "Contatos para revisar":
   - **Agenda:** visitas e follow-ups de hoje e da semana, mais propostas vencendo;
   - **Leads** ganha os filtros "Perdidos" e "Para reativar".
3. **Matches:** contraproposta de parceria (só se D2 = sim).
4. **Quebra de componentes, só nos arquivos tocados** (regra dos escoteiros):
   - `ModalSolicitacao` (656 linhas), `SolicitacoesClient` (512), `LeadKanbanClient`, `CRMClient`, `ModalCard`;
   - viram partes em `modules/crm/componentes/`;
   - `ModalImovel` (1.352) e `SiteCorretorPublico` (1.686) **não** entram, porque esta fase não os altera.

---

## 4. Etapas de execução

| Etapa | Conteúdo | Migração | Validação para seguir |
|---|---|---|---|
| 1 ✅ | `interacoes` + cópia dos dados antigos + gravação dupla nas rotas + linha do tempo no detalhe | 0010 | 16 + 2 linhas copiadas; contagens iguais; rotas antigas gravando |
| 2 | Visitas + Agenda + `visita.agendada` | 0011 | Isolamento A×B, parceiro lê e não altera; aviso chega uma vez |
| 3 | Propostas e contrapropostas + `proposta.criada` | 0012 | Cadeia de contraproposta; isolamento; aviso |
| 4 | Imóveis recusados + perda e reativação | 0013 | Recusado some só daquele pedido; score igual (teste de regressão do matching) |
| 5 | CRM unificado (detalhe comum, Agenda, filtros) + quebra dos componentes do CRM | — | Telas atuais funcionando; smoke test no navegador |
| 6 | Sincronização pessoa ↔ registros + `negocio.fechado`, `demanda.criada` | 0014 | Editar pedido atualiza pessoa única; pessoa compartilhada vai para revisão |
| 7 | Consolidações (chat, `rota`) | 0015 | 104 notificações com `rota`; links iguais |
| 8 | *(se D2)* Contraproposta de parceria | 0016 | 2 rodadas; termo gerado com os termos finais |
| 9 ✅ | Documentos (ARCHITECTURE, DATA-DOMAIN-MAP, DEVELOPMENT-STANDARDS) + relatório da fase + escolhas padronizadas (pedido de 03/12) | — | Sua revisão |

Ao fim de cada etapa: arquivos modificados, migrações, testes, resultados e riscos, e só então a próxima, com a sua aprovação.

---

## 5. Testes

- **Vitest:**
  - regras novas puras: transições de status da visita e da proposta, cadeia de contraproposta, critérios de "para reativar", regra de sincronização da pessoa;
  - os testes do matching continuam iguais e **precisam continuar passando**.
- **Banco:**
  - `supabase/tests/isolamento_organizacoes.sql` ganha `interacoes`, `visitas` e `propostas`;
  - novo cenário: o parceiro lê o registro compartilhado, mas não altera, e não vê os dados do cliente antes de `dados_liberados`.
- **Navegador:** smoke test do CRM em produção depois de cada etapa com tela (login de teste).

---

## 6. Decisões (aprovadas em 2026-12-02: todas conforme a recomendação)

| # | Pergunta | Recomendação |
|---|---|---|
| D1 | Etapas do negócio: manter as **5 do PRD 7.1** (Match, Contato, Visita, Proposta, Fechamento) ou trocar pelas **6 dos requisitos v2** (Parceria Ativa, Visita Agendada, Proposta Enviada, Negociação Ativa, Doc & Jurídico, Concluído)? | **Manter as 5.** Já validadas (R13), espelhadas nos dois lados e gravadas em `matches.kanban_stage`. "Doc & Jurídico" pode virar um checklist dentro de "Proposta" |
| D2 | Incluir a **contraproposta de parceria** (máx. 2 rodadas, requisitos v2, módulo 07) nesta fase? | **Sim**, como última etapa. É pequena e fecha o fluxo de parceria |
| D3 | Esconder, na lista de sugestões do pedido, os imóveis que o cliente recusou? | **Sim.** Só na tela daquele pedido, sem mexer no score nem no algoritmo |
| D4 | CRM: manter **abas separadas** (Negócios / Leads) com detalhe comum + Agenda, ou **um quadro único** misturando os dois tipos de card? | **Abas separadas com detalhe comum.** Os dois funis têm etapas diferentes, e misturar confunde |
| D5 | Agendar visita **avisa o cliente por WhatsApp**? | **Não nesta fase.** Só aviso no app aos corretores; WhatsApp ao cliente exige modelo aprovado na Meta e opt-in |

---

## 7. Riscos

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| A gravação dupla divergir (`interacoes` × tabela antiga) | Média | Baixo | A cópia é idempotente (`metadata.legado`); conferência de contagem no fim de cada etapa |
| Vazamento de dados do cliente ao parceiro em visitas ou propostas | Baixa | Alto | Política por `parceria_id` + `dados_liberados`; cenário próprio no teste de isolamento |
| Sincronização sobrescrever pessoa compartilhada | Baixa | Médio | Pessoa compartilhada nunca é alterada sozinha: vai para revisão |
| Regressão no CRM ao quebrar componentes | Média | Médio | Quebrar só o que a fase toca; smoke test em produção a cada etapa |
| Mudança percebida no funil | Baixa | Médio | Etapas do PRD mantidas (D1); "perdido" é filtro, não coluna |

---

## 8. Registro de execução

| Etapa | Migração | Observações |
|---|---|---|
| 1 | 0010 | `interacoes` com RLS própria (responsável lê e registra; dono/gestor/assistente leem a org; histórico só de acréscimo, só notas editáveis). Cópia: 9 de `solicitacao_eventos` + 2 de `negociacao_historico` (0 pedidos divergentes). **Ajuste ao plano:** a gravação dupla é feita por gatilhos AFTER INSERT nas tabelas antigas (mesma transação; falha na cópia não derruba a gravação antiga), então as rotas não mudaram; `follow_ups` não é copiada porque cada envio já vira `mensagem_auto`. A linha do tempo de Solicitações passou a ler `interacoes` (`modules/crm/regras/interacoes.ts`). **Correção:** `follow_ups` aceita status `falhou` (o cron gravava esse valor, o check recusava e o follow-up seria reenviado a cada rodada). Responsável na coluna `corretor_id` (e não `responsavel_id`), para reaproveitar o gatilho de `org_id` da Fase 1 |
| — | 0011 (+0011b) | **Fora do plano, aprovado em 02/12:** agendador no próprio Supabase (`pg_cron` + `pg_net`, extensão no esquema `extensions`). 7 jobs `bid-*` chamam `/api/cron/<rota>` nos horários do `crons.yml` via `privado.chamar_rota_cron()`, com o `CRON_SECRET` lido do Vault (segredo `cron_secret`, cadastrado pelo usuário); sem o segredo, nada sai. Motivo: o agendamento do GitHub Actions rodou só 3 vezes em 02/12. O `schedule:` do GitHub sai depois que as chamadas pelo banco forem confirmadas (evita follow-up duplicado). As migrações seguintes andam um número (visitas = 0012) |
| 2 | 0012 | `visitas` (agendada → realizada / cancelada / não compareceu; interesse 1–5 e comentário do cliente). Responsável em `corretor_id`; o parceiro da parceria **lê** a visita só com `dados_liberados` e não altera (`privado.sou_parte_da_parceria`); apagar só o dono (o normal é cancelar). Gatilho grava a linha em `interacoes` (agendada, mudança de status, remarcação) e publica `visita.agendada` na mesma transação. Consumidor `notificar_visita_agendada`: aviso no app ao parceiro e ao responsável quando outra pessoa agendou; sem WhatsApp ao cliente (D5). API `/api/visitas` (GET agenda, POST), `/api/visitas/[id]` (PATCH), `/api/visitas/imoveis` (opções: matches do pedido + carteira ativa). Aba **Agenda** no CRM; botão “Agendar visita” no lead e na negociação (imóvel do match). Teste em transação desfeita: 13/13 (A agenda, histórico e evento gravados, parceiro lê e não altera, outra org não vê nem agenda pela parceria, sem dados liberados o parceiro deixa de ver, anon 0) |
| 3 | 0013 | `propostas` (cliente ↔ proprietário; contraproposta = nova linha com `proposta_anterior_id`, a anterior vira `contraproposta`; no máx. uma contraproposta por proposta; status enviada → aceita / recusada / expirada / retirada). **Ajuste ao plano:** responsável em `corretor_id`; na parceria **os dois corretores** registram contraproposta e respondem (o comprador fica de um lado, o proprietário do outro) — o gatilho `tg_proposta_validar` impede mudar valor, termos, autor, imóvel, responsável e vínculos (só a plataforma troca; zerar por exclusão é permitido) e só aceita contraproposta a proposta visível e em aberto, do lado oposto. Histórico em `interacoes` + `proposta.criada` (consumidor `notificar_proposta_criada`). Job `bid-propostas-expirar` (00:10 de Brasília). API `/api/propostas` (GET por lead/negociação/parceria, POST) e `/api/propostas/[id]` (PATCH). Telas: seção Propostas no lead e na negociação; aceitar pré-seleciona Fechamento sem mover; Agenda ganhou "Propostas vencendo". Regra comum de vínculos em `modules/crm/servicos/vinculos.ts` (visitas passou a usar). Teste em transação desfeita: 18/18. **Correções paralelas:** unir contatos passou a reapontar `interacoes`/`visitas`/`propostas`; teste do ERP que falhava das 21h à meia-noite. **Novo:** inventário central `docs/FINAL-RELEASE-READINESS.md` |
| 4 | 0014 | **Perda e reativação:** `solicitacoes` ganha `perdida_em`, `motivo_perda` (preço, desistiu, fechou com outro, sem retorno, outro), `motivo_perda_detalhe`, `reativada_em` e `ultima_interacao_em`. Perdido = `status = perdida` (só a partir de `ativa`; motivo obrigatório por check) — matching, engajamento e página pública já olham só `ativa`. Gatilhos: perder encerra follow-ups pendentes e grava `interacoes` (perda); reativar volta para `ativa`/"Em Contato", grava `reativacao` e publica `demanda.reativada` (consumidor `notificar_demanda_reativada`: avisa o responsável quando outra pessoa reativou). `ultima_interacao_em` é mantida por gatilho em `interacoes` (não conta mensagem automática nem follow-up do sistema) e alimenta "Para reativar" (perdidos há 30–180 dias + ativos sem interação há 30+). **Recusados (D3):** sem mudança no banco — `interacoes` `imovel_recusado` com motivo; `resultado = reconsiderado` desfaz. A aba Compatíveis do pedido marca enviado/recusado e esconde os recusados ("Mostrar recusados"); score e algoritmo intactos (testes do matching iguais). **Ajuste:** o botão "Enviei ao cliente" passou a usar a rota `enviar-imovel`, que existia sem tela. Telas: Leads com filtros Quadro / Para reativar / Perdidos; modal do lead com "Marcar como perdido"/"Reativar lead"; Solicitações com status Perdida. Cron de follow-up também encerra `perdida`. Teste em transação: 16/17 + 1 refeito isolado (o `now()` é o mesmo na transação) |
| 5 | — | **CRM unificado, sem migração.** Painel lateral de detalhe comum (`modules/crm/componentes/PainelDetalhe.tsx`) para lead e negociação: dados (só o que a consulta com RLS já traz; sigilo da parceria mantido), Visitas (as duas pontas da parceria veem as mesmas, por `parceria_id`), Propostas, Imóveis enviados/recusados, Histórico de `interacoes` com **+ Contato** e **+ Nota** (API nova `/api/interacoes`, GET por lead/negociação/parceria com id validado, POST com vínculo lido pela RLS). Ações: lead — mover coluna, WhatsApp, perder/reativar; negociação — etapa, checklist, termo, remover card manual. **Quebra:** `ModalLead` saiu do `LeadKanbanClient` (415 → 278 linhas) para `DetalheLead`; `ModalCard` virou `DetalheNegociacao` + `EtapaNegociacao` + `ChecklistDocumentacao`; a aba Compatíveis saiu do `ModalSolicitacao` (679 → 554) para `AbaCompativeis`. **Agenda:** follow-ups pendentes do corretor (atrasados / hoje / 7 dias, fuso de Brasília) com atalho de WhatsApp. **Smoke test no navegador não feito** (sem conta de teste — CFG-09). Isolamento em transação desfeita: ok |
| — | 0015 | **Fora do plano, pedido em 03/12 (pendências antes da Etapa 6):** gatilho `privado.tg_validar_vinculos` em `visitas`, `propostas` e `interacoes` — vínculo com lead, negociação ou parceria só se o usuário enxerga pela RLS (fecha RSK-06/RSK-20). Sem mudança de dados. Teste em transação 12/12 |
| — | 0016 | **Fora do plano, achado no smoke test de 03/12:** card manual do CRM (colunas `titulo`/`detalhe` + política de INSERT). A contraproposta de parceria prevista como "0016" (§1.8) passa a usar o próximo número livre |
| — | 0017 | **Fora do plano, regra do usuário de 03/12 (RSK-14):** limite do plano nos matches — leads por imóvel e tentativas de parceria por lead, na tabela `planos`, com gatilho no aceite. Teste em transação 15/15 |
| — | 0018 | **Fora do plano, pedido em 03/12 ("resolver antes"):** limite de cadastro do plano (imóveis e pedidos ativos) com gatilhos; quem já passou mantém o que tem. Teste em transação 16/16 |
| — | 0019 | **Correção da 0017 (achado no smoke test de 03/12):** EXECUTE para o service role nas funções da trava do plano; sem isso os avisos de match novo falhavam |
| 6 | 0020 | **Sincronização pessoa ↔ pedido/imóvel** (`privado.tg_sincronizar_pessoa`, BEFORE UPDATE só de `cliente_*`/`prop_*`, depois de `trg_*_pessoa`): documento ou telefone + nome completo de outra pessoa da org → religa; pessoa só deste registro → recebe os dados (campo vazio não apaga); pessoa compartilhada → não muda e entra em "Contatos para revisar" com motivo `dados_divergentes` (`dados_novos` + `registro`; um item por registro, atualizado a cada edição). **Ajuste ao plano:** o usuário decide entre *Atualizar o contato*, *É outra pessoa* (o registro ganha pessoa própria; histórico, visitas e propostas do pedido vão junto) e *Manter como está*. **Eventos:** `demanda.criada` (AFTER INSERT em `solicitacoes`) e `negocio.fechado` (coluna → Fechamento; chave por parceria, então as duas negociações espelhadas geram um só). Sem consumidor. **Numeração:** a migração prevista como 0014 é a 0020 (as anteriores andaram). Teste em transação 14/14; reversão testada |
| 7 | 0021 | **Notificações:** 104 com `metadata.redirect` receberam `rota`; as 4 funções do banco que gravavam `redirect` passam a gravar `rota` (no app nenhuma rota gravava mais `redirect`); a tela lê `rota ?? metadata.redirect` só com caminho interno (`modules/core/notificacoes/rota.ts`) até o fim da fase. **Chat:** `parceria_id` oficial — gatilho `privado.tg_mensagem_validar` (invoker) preenche pela negociação, recusa parceria incoerente e deixa só lida/fixada mudarem; políticas **RESTRICTIVE** novas (as antigas ficam): remetente = usuário, participante da parceria (`privado.participo_da_parceria`, sem exigir `dados_liberados`, para não mudar quem conversa hoje) ou negociação própria sem parceria; apagar bloqueado. O hook já usava `parceria_id` (só tipos/comentário). Teste em transação: 15 cenários; reversão testada |
| 8 | 0022 | **Contraproposta de parceria.** **Ajuste ao plano:** os termos vivem no **match** até o aceite mútuo (a parceria só nasce depois), então `matches` ganhou `termos_rodada` (0 = proposta inicial, 1 e 2 = contrapropostas), `termos_por` e `termos_historico`; `parcerias` ganhou `rodada` e `termos_historico` (cópia no aceite). Quem recebe os termos aceita, contrapropõe (`/api/matches/[id]/contrapropor`, conta como o aceite daquele lado) ou recusa; o autor espera; na rodada 2 só aceitar ou recusar. Termos validados contra as listas da tela (divisão, responsável Proponente/Receptor/Ambos, 30/60/90 dias, obs ≤ 500). Proponente da parceria = autor da rodada 0. Termo gerado com os termos finais e citando as contrapropostas. Divisão segue sendo valor combinado (sem cálculo). Teste em transação 8/8; ponta a ponta no navegador ok (lado do parceiro simulado no banco) |
| 9 | — | **Escolhas padronizadas** (princípio do usuário de 03/12: fluxo do corretor simples, opções prontas em vez de campos editáveis): combinados da parceria, condições e motivos de recusa/retirada da proposta, ponto de encontro e combinados da visita, resultado e cancelamento da visita, detalhe opcional na perda e na recusa de imóvel. Listas em `modules/crm/regras/opcoes.ts` (6 testes) e `COMBINADOS_PARCERIA`; botões em `components/ui/Escolhas.tsx`. Mesmas colunas, sem migração (commit `5f97d92`). **Documentos:** ARCHITECTURE, DATA-DOMAIN-MAP e DEVELOPMENT-STANDARDS atualizados (princípio na §0 dos padrões) e [FASE-2-RELATORIO.md](FASE-2-RELATORIO.md) |
