# BID — Inventário para a liberação final (release readiness)

> **Para que serve:** documento central e obrigatório da auditoria final e da homologação completa da BID. Nada que aparece aqui sai da lista só porque o build passou ou a API respondeu: um item só vai para **Resolvidos** com a evidência de como foi validado.
>
> **Regra de manutenção:** é atualizado ao fim de **cada etapa**, no mesmo commit da etapa. Cada item novo traz a origem (fase/etapa). Itens resolvidos passam para a §9 com data e evidência.
>
> Última atualização: **2026-12-03 — pendências antes da Etapa 6 (0015 vínculos visíveis; diagnóstico do cron e do limite do plano)**.

**Legenda**

| Tipo | Significado |
|---|---|
| ⚙️ Config | Depende de configuração externa (Vercel, Supabase, GitHub, domínio) |
| 👤 Usuário | Depende de decisão ou validação do usuário |
| 🌐 Navegador | Precisa de teste manual na tela (login real) |
| 🔍 Verificar | Verificação com dados reais depois do deploy |
| 🛠️ Implementar | Ainda precisa de código (etapa futura ou correção) |
| ⚠️ Risco | Limitação ou risco conhecido, aceito por ora |

---

## 1. Configuração externa pendente

| ID | Item | Tipo | Origem | Status / como validar |
|---|---|---|---|---|
| CFG-01 | **Cadastrar o valor real do `CRON_SECRET` no Vault do Supabase.** O segredo `cron_secret` existe desde 03/12 01:24, mas guarda o **texto do modelo** (`<CRON_SECRET da Vercel>`), não o valor da Vercel: as 86 chamadas feitas até 03/12 12:40 voltaram **401**. Corrigir no SQL Editor: `select vault.update_secret((select id from vault.secrets where name = 'cron_secret'), 'VALOR_REAL_DA_VERCEL');` | ⚙️ 👤 | F2 (agendador, 0011) | **Pendente.** Validar: `select status_code, count(*) from net._http_response group by 1` com `200` depois da troca; só então CFG-02 |
| CFG-02 | Desligar o `schedule:` de `.github/workflows/crons.yml` (manter `workflow_dispatch`) | 🛠️ | F2 (agendador) | **Só depois do CFG-01 validado**: com os dois ligados, follow-up de WhatsApp pode sair em dobro. Hoje o GitHub quase não roda (3 execuções em 02/12), então o risco de duplicar é baixo, mas existe |
| CFG-03 | `IDENTIDADE_HMAC_KEY` em Production na Vercel | ⚙️ | F1 E6 | Usuário informou que cadastrou (02/12). Validar junto com VER-01 |
| CFG-04 | Atualizar `privado.cron_base_url()` na virada do domínio | 🛠️ ⚙️ | F2 (agendador) | Hoje aponta para `https://v0-bid-plataforma-imobiliaria.vercel.app`. Trocar quando www.bid.app.br apontar para o BID novo |
| CFG-05 | Apagar `NEXT_PUBLIC_APP_URL` na Vercel | ⚙️ 👤 | F0/F1 | Lista de fim de projeto |
| CFG-06 | Ativar 2FA na Vercel | ⚙️ 👤 | F0/F1 | Lista de fim de projeto |
| CFG-07 | Ligar a proteção de senha vazada (Supabase Auth) | ⚙️ 👤 | F1 E2 | Advisor `auth_leaked_password_protection` segue aberto. Lista de fim de projeto |
| CFG-08 | Virada do domínio www.bid.app.br para o BID novo + migração guiada dos dados do site antigo | ⚙️ 👤 | Projeto | Não mexer no site antigo (`zdlbgciogphjsbmjudze`) até a virada autorizada |
| CFG-09 | **Conta de teste para o smoke test no navegador** | 👤 | F2 E5 | **Conta criada em 03/12** (corretor de teste, plano free, e-mail confirmado, 0 leads, 0 imóveis, sem parceria). A senha foi escrita no chat: **trocar ao fim do projeto** (§6). O login no site de produção é feito pelo usuário no navegador (o agente não digita senha fora de ambiente local/homologação); depois o agente conduz o teste. Sem leads nem parceria na conta, NAV-15/16 ficam parciais |

## 2. Verificações com dados reais (pós-deploy)

| ID | Item | Tipo | Origem | Status / como validar |
|---|---|---|---|---|
| VER-01 | Identidades HMAC geradas | 🔍 | F1 E6 | **Pendente: 0 de 124 pessoas** (02/12). Depende de CFG-01 (o job `bid-identidades` roda no minuto 25). Validar: `select count(*) from pessoas_identidades` ≈ nº de pessoas com documento/telefone |
| VER-02 | Primeiro evento real processado | 🔍 | F1 E7 | **Pendente: fila vazia** (nenhum match, visita ou proposta desde 0009). Validar em Admin → Eventos: `match.criado`, `visita.agendada`, `proposta.criada` como "Processado"; aviso chega uma vez só a cada destinatário |
| VER-03 | Retentativa da fila de eventos | 🔍 | F1 E7 / F2 | O envio imediato acontece no Instant Match e no POST de visita/proposta; **retentativas dependem do cron** (CFG-01). Validar forçando uma falha ou conferindo `eventos_entregas` |
| VER-04 | Gravação dupla `interacoes` × tabelas antigas sem divergência | 🔍 | F2 E1 | Conferido em 02/12 (9/9 e 2/2). Repetir a contagem no fim da Fase 2 |
| VER-06 | Lead perdido encerra os follow-ups pendentes e não recebe mais WhatsApp automático | 🔍 | F2 E4 | Testado em transação desfeita (pendentes = 0). Validar no primeiro lead real marcado como perdido: `follow_ups` dele `encerrado` e nenhum envio depois |
| VER-07 | `demanda.reativada` avisa o responsável quando dono/gestor reativa | 🔍 | F2 E4 | Sem equipe com gestor hoje (cada corretor é org de 1), o caso real ainda não acontece. Quando quem reativa é o próprio responsável, não há aviso (por desenho) |
| VER-05 | Expiração diária de propostas (`bid-propostas-expirar`, 03:10 UTC) | 🔍 | F2 E3 | Testado em transação desfeita. Validar após a primeira proposta com validade vencida: status `expirada` + linha no histórico |

## 3. Teste no navegador pendente

O plano da Fase 2 (§5) prevê smoke test do CRM em produção a cada etapa com tela, com login de teste. **Ainda não foi feito em nenhuma etapa (inclusive a Etapa 5, que o exigia como critério)**: falta uma conta de teste utilizável por mim sem usar as senhas que foram expostas no chat (CFG-09).

| ID | Tela / fluxo | Origem | O que testar |
|---|---|---|---|
| NAV-01 | CRM → "Contatos para revisar" | F1 E6 | Abrir os 5 casos; "mesma pessoa" une e some da lista; "pessoas diferentes" resolve |
| NAV-02 | Admin → Eventos | F1 E7 | Lista, reprocessar, descartar, "processar agora" |
| NAV-03 | Linha do tempo de Solicitações (lê `interacoes`) | F2 E1 | Histórico igual ao de antes; eventos novos aparecem |
| NAV-04 | CRM → aba **Agenda** | F2 E2/E3 | Seções "Propostas vencendo", "Aguardando resultado", "Próximas", "Concluídas"; contador da aba |
| NAV-05 | **Agendar visita** no lead e na negociação | F2 E2 | Lista de imóveis (match + carteira); validações; visita aparece na Agenda e no histórico |
| NAV-06 | Concluir / não compareceu / cancelar visita | F2 E2 | Interesse 1–5, motivo obrigatório no cancelamento; parceiro vê "Visita do corretor parceiro" sem botões |
| NAV-07 | **Propostas** no lead e na negociação | F2 E3 | Nova proposta, contraproposta (lado alterna), aceitar (sugere Fechamento no seletor, não move), recusar com motivo, retirar; valor com vírgula ("500.000,50") |
| NAV-08 | Parceria: os dois lados | F2 E2/E3 | Com dois corretores reais: B vê visita/proposta de A só após dados liberados; B faz contraproposta e responde; avisos chegam ao outro lado |
| NAV-09 | Painéis do CRM em celular (375 px) | F2 E2/E3/E5 | Desde a Etapa 5 o detalhe do lead e da negociação é um **painel lateral** (tela cheia no celular): rolagem, botão × de 40 px, Esc fecha, fundo não rola |
| NAV-11 | CRM → Leads: filtros **Quadro / Para reativar / Perdidos** | F2 E4 | Perdido sai do quadro; contadores; lista "Para reativar" mostra o motivo (perdido há X / sem contato desde) |
| NAV-12 | Modal do lead: **Marcar como perdido** e **Reativar lead** | F2 E4 | Motivo obrigatório ("Outro" exige descrição); reativado volta para "Em Contato"; perdido esconde "Mover para" e "Agendar visita" |
| NAV-13 | Solicitações → aba **Compatíveis** | F2 E4 | "Enviei ao cliente", "Cliente recusou" (motivo), recusado some e volta com "Mostrar recusados", "Desfazer recusa"; **score igual antes e depois** |
| NAV-14 | Solicitações: filtro e selo de status **Perdida** | F2 E4 | Cor âmbar; filtro funciona |
| NAV-10 | Notificações novas (`visita_agendada`, `proposta`) | F2 E2/E3 | Aparecem no sino com texto e rota `/crm` corretos (tipos novos, sem check no banco) |
| NAV-15 | CRM → Leads → **painel do lead** | F2 E5 | Abre ao clicar no card (quadro, "Para reativar", "Perdidos"). Dados, WhatsApp, perder/reativar, "Mover para", Visitas (lista + agendar), Propostas, Imóveis (enviados/recusados com motivo), Histórico com **+ Contato** (canal) e **+ Nota**; contato aparece também na linha do tempo de Solicitações; agendar visita recarrega o histórico |
| NAV-16 | CRM → Negociações → **painel da negociação** | F2 E5 | Etapa (mover vale para os dois lados), checklist ao escolher "Proposta" e "Concluir", termo, Visitas da parceria (as duas pontas veem as mesmas), Propostas, Histórico (+ Contato/+ Nota). Card manual: "Remover card" pede confirmação. Erros aparecem no painel (antes eram `alert`) |
| NAV-17 | CRM → Agenda → **Follow-ups programados** | F2 E5 | Grupos Atrasados / Hoje / Próximos 7 dias (fuso de Brasília), "Falar agora no WhatsApp", contador da aba soma atrasados + hoje. Lead perdido some da lista |
| NAV-18 | Solicitações → editar pedido → aba **Compatíveis** (componente extraído) | F2 E5 | Mesmo comportamento do NAV-13; trocar para "Dados" e voltar não recarrega a lista |

## 4. Riscos e limitações conhecidos

| ID | Risco / limitação | Origem | Situação |
|---|---|---|---|
| RSK-01 | Unir contatos faz várias gravações em sequência, sem transação única | F1 E6 | Se falhar no meio, o caso fica pendente e basta repetir. Aceito |
| RSK-02 | Políticas RLS antigas por `corretor_id` seguem ativas junto com as de organização | F1 E5 | Remover exige tela de membros + observação + autorização |
| RSK-03 | Sem ambiente de homologação separado nem Sentry | F1 | Cada migração tem backup JSON, teste em transação desfeita e reversão |
| RSK-04 | Tabelas "RLS sem política" (só service role) e `identidades` lida como "LEU 0" pelo usuário logado | F1 | Proposital; documentado |
| RSK-05 | Gatilho `confirmar_usuario_teste` confirma o e-mail de todo cadastro automaticamente | Achado F1 | **Decisão do usuário** (lista de fim de projeto) |
| RSK-07 | Visita: o parceiro também pode agendar visita própria ligada à parceria; não há trava de conflito de horário | F2 E2 | Aceito por ora; avaliar na Etapa 5 (detalhe comum) |
| RSK-08 | Proposta aceita não move o card sozinho (decisão do plano) — só pré-seleciona "Fechamento" | F2 E3 | Por desenho. O evento `negocio.fechado` vem na Etapa 6 |
| RSK-09 | Nenhuma regra impede duas cadeias de proposta abertas no mesmo imóvel/negócio | F2 E3 | Por desenho (clientes diferentes podem ofertar). Revisar com o usuário |
| RSK-10 | `calcVencimento` / `calcReajuste` (ERP) usam o fuso de quem roda o código. Em componente de servidor (Vercel em UTC), entre 21h e meia-noite de Brasília o vencimento aparece com 1 dia de diferença | Achado F2 E3 | Usado em `app/(dashboard)/layout.tsx` (servidor). **Corrigir na Fase 3 (ERP)** ou antes, se o usuário quiser. O teste que falhava nesse horário foi corrigido |
| RSK-11 | Avisos de visita/proposta são só no app (sem WhatsApp ao cliente — D5) | F2 | Por decisão |
| RSK-12 | Lint: 50+ avisos antigos (0 erros) | Pré-existente | Não bloqueia; reduzir quando os arquivos forem tocados |
| RSK-13 | Lead perdido não encerra sozinho matches, parcerias, visitas ou propostas abertas dele; o parceiro não é avisado da perda | F2 E4 | Por desenho nesta etapa (perda é do lado do comprador). Avaliar na Etapa 5/6 se perder deve cancelar visitas futuras e retirar propostas em aberto |
| RSK-14 | **Limite do plano não é aplicado em lugar nenhum** (achado de 03/12): nem ao criar pedido (`ModalSolicitacao` grava direto; `/api/public/lead` distribui sem olhar o plano) nem ao reativar. Há 2 fontes de limite (tabela `planos`: free 1 pedido / 2 imóveis, pro 5 / 20; e números fixos em `PlanoClient.tsx`). Hoje 5 corretores free têm 84 pedidos ativos (um deles 82). Não há coluna que separe lead orgânico (distribuído) de pedido cadastrado pelo corretor | Pré-existente; agravado pela reativação (F2 E4) | **Decisão do usuário (03/12): não pode furar o limite.** Antes de travar, falta decidir o que conta (só pedidos do próprio corretor ou também leads distribuídos) e o que fazer com quem já passou do limite — travar hoje bloqueia todos os corretores free |
| RSK-15 | Painel, relatórios e página pública tratam `perdida` como não ativa (somem dos números de ativos) | F2 E4 | Coerente com o estado, mas muda números já vistos pelo usuário quando houver perdidos. Conferir no navegador (NAV-11) |
| RSK-16 | "Enviei ao cliente" usa a rota antiga `enviar-imovel`: cada clique soma 1 em `qtd_imoveis_enviados`, mesmo repetido | Pré-existente (rota sem tela até a F2 E4) | A tela esconde o botão depois do envio, mas a rota aceita repetição. Tornar idempotente quando a rota for revista |
| RSK-17 | "Desfazer recusa" é gravado como `imovel_recusado` com `resultado = reconsiderado` (histórico só de acréscimo) | F2 E4 | Relatórios futuros de recusas precisam descontar esse caso (`situacaoImoveis` já desconta) |
| RSK-18 | "Para reativar" é calculado na tela a partir dos leads carregados (todos os do corretor) | F2 E4 | Ok no volume atual (85 pedidos). Mover para consulta no banco se a carteira crescer muito |
| RSK-19 | Histórico do painel numa parceria mostra **só o lado de quem olha** (RLS de `interacoes`: responsável + dono/gestor/assistente da org) | F2 E5 | Por desenho (sigilo da parceria). Mudança de etapa, contato e nota do parceiro não aparecem; visitas e propostas da parceria aparecem nas seções próprias. Teste em transação: o parceiro não lê a nota do outro lado |
| RSK-21 | Checklist de documentação da negociação **não é salvo** (some ao fechar o painel); a coluna `negociacoes.checklist` existe e não é usada | Pré-existente | Comportamento mantido na quebra do componente. Ver IMP-09 |
| RSK-22 | "+ Contato" no lead usa a rota antiga `solicitacoes/[id]/contato`, que só aceita o **responsável** (dono/gestor recebem "não encontrado"); a nota usa a rota nova e aceita quem enxerga o lead | Pré-existente | Aceito; unificar quando a rota antiga for aposentada |
| RSK-23 | Agenda mostra só os follow-ups **do próprio corretor** (dono/gestor não veem os da equipe, embora a RLS deixe) | F2 E5 | Por escolha (agenda pessoal). Visão de equipe fica para quando houver equipes reais |
| RSK-24 | "Atrasados" na Agenda dependem do cron de follow-up rodar (CFG-01/CFG-02) | F2 E5 | Enquanto o agendador não chamar as rotas, a lista de atrasados pode crescer |

## 5. Pendências de implementação (planejadas)

| ID | Item | Onde entra |
|---|---|---|
| IMP-04 | Editar nome/telefone do pedido ou imóvel não atualiza a pessoa (sincronização) | F2 E6 |
| IMP-05 | Eventos `negocio.fechado` e `demanda.criada` | F2 E6 |
| IMP-06 | Chat por `parceria_id`; 104 notificações antigas com `redirect` → `rota` | F2 E7 |
| IMP-07 | Contraproposta de parceria (máx. 2 rodadas) | F2 E8 |
| IMP-09 | Salvar o checklist de documentação em `negociacoes.checklist` (hoje é só da tela; RSK-21) | A decidir (fora do plano da Fase 2) |

## 6. Segurança e credenciais (fim de projeto)

| ID | Item | Tipo |
|---|---|---|
| SEG-01 | Trocar a senha do admin e a senha do banco (foram coladas no chat; não foram usadas) | 👤 ⚙️ |
| SEG-02 | Desativar os perfis públicos de admin e de corretor-teste | 👤 |
| SEG-03 | Apagar o lead de teste | 👤 |
| SEG-04 | Validar o CRECI do Sidinei | 👤 |
| SEG-05 | `SUPABASE_SERVICE_ROLE_KEY` só no servidor: trava ESLint (`clienteAdmin` único) ativa desde F1 E2 — reconferir na auditoria | 🔍 |

## 7. Não autorizados (exigem decisão própria)

- Supabase Pro — `docs/DECISAO-SUPABASE-PRO.md`.
- Migração do login admin — `docs/DECISAO-LOGIN-ADMIN.md`.
- Qualquer alteração no site antigo (`zdlbgciogphjsbmjudze`).

## 8. Migrações aplicadas e reversões

| Migração | Backup antes | Reversão |
|---|---|---|
| 0001–0009 | `BD/backups/` (fora do git) | `supabase/reversao/` |
| 0010 interacoes | `antes-0010-*.json` | `supabase/reversao/0010_interacoes.sql` |
| 0011 / 0011b agendador | — (sem dados) | `supabase/reversao/0011_agendador_supabase.sql` |
| 0012 visitas | `antes-0012-2026-12-02T23-41-19-389Z.json` | `supabase/reversao/0012_visitas.sql` |
| 0013 propostas | `antes-0013-2026-12-02T23-57-16-907Z.json` | `supabase/reversao/0013_propostas.sql` |
| 0014 perda e reativação | `antes-0014-2026-12-03T00-36-10-501Z.json` | `supabase/reversao/0014_perda_reativacao.sql` (reativa os perdidos antes de remover as colunas) |
| — (Etapa 5) | Sem migração: só código | — |
| 0015 vínculos visíveis | `antes-0015-2026-12-03.json` (+ completo em `antes-0014-*`) | `supabase/reversao/0015_vinculos_visiveis.sql` (testada em transação desfeita) |

## 9. Resolvidos (com evidência)

| ID | Item | Resolvido em | Evidência |
|---|---|---|---|
| R-01 | `follow_ups` recusava status `falhou` (reenvio infinito) | 02/12, F2 E1 (0010) | Check ampliado; teste em transação |
| R-02 | Agendamento do GitHub Actions quase não roda | 02/12, 0011 | 9 jobs `bid-*` no `pg_cron` rodando (`cron.job_run_details`). **Chamadas HTTP dependem do CFG-01** |
| R-03 | pg_net instalado no esquema `public` (advisor) | 02/12, 0011b | Reinstalado em `extensions`; advisor limpo |
| R-04 | Unir contatos não reapontava `interacoes`, `visitas` e `propostas` (a ligação com a pessoa seria zerada) | 02/12, F2 E3 | `modules/core/pessoas/servicos/revisao.ts` (LIGACOES). **Teste no navegador: NAV-01** |
| R-05 | Teste do ERP (`lib/regras-negocio.test.ts`) falhava das 21h à meia-noite (data em UTC) | 02/12, F2 E3 | Teste usa data local; 68/68 passando às 21:04. O risco no código de servidor segue em RSK-10 |
| R-07 | IMP-01/IMP-02: perda e reativação de leads; imóveis recusados escondidos só na tela do pedido | 02/12, F2 E4 (0014) | Transação desfeita: só o responsável perde/reativa, motivo obrigatório, cancelada não vira perdida, follow-ups encerrados, histórico + evento gravados, mensagem automática não conta como interação. Testes do matching iguais (73/73). **Falta navegador: NAV-11 a NAV-14** |
| R-06 | Isolamento entre organizações com `interacoes`, `visitas`, `propostas` | 02/12, F2 E3 | `supabase/tests/isolamento_organizacoes.sql`: 0 vazamentos em 13 tabelas; anon 0 |
| R-08 | IMP-03 e IMP-08: painel de detalhe comum (lead e negociação), quebra de `ModalCard`/`ModalLead`/aba Compatíveis, follow-ups na Agenda | 02/12, F2 E5 | tsc, 79 testes e build ok (o relatório da Etapa 5 dizia 81 por engano); isolamento em transação desfeita (parceiro não lê nota do outro lado; outra org e anon com 0 em `interacoes` e `follow_ups`). **Telas ainda não testadas no navegador (NAV-15..18)** |
| R-09 | RSK-06 e RSK-20: gravação direta (PostgREST) de visita, proposta ou interação ligada a lead, negociação ou parceria que o usuário não enxerga | 03/12, 0015 | Gatilho `privado.tg_validar_vinculos` (invoker: usa a RLS de quem grava; ignora plataforma e cópias feitas por gatilho; contraproposta herda vínculos já validados). Transação desfeita 12/12: próprio vínculo ok, vínculo alheio ou inexistente bloqueado (42501) para lead, negociação e parceria, plataforma grava, cópia para o histórico continua, update de nota/visita ok. Advisor de segurança sem item novo |
