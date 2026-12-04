# BID — Inventário para a liberação final (release readiness)

> **Para que serve:** documento central e obrigatório da auditoria final e da homologação completa da BID. Nada que aparece aqui sai da lista só porque o build passou ou a API respondeu: um item só vai para **Resolvidos** com a evidência de como foi validado.
>
> **Regra de manutenção:** é atualizado ao fim de **cada etapa**, no mesmo commit da etapa. Cada item novo traz a origem (fase/etapa). Itens resolvidos passam para a §9 com data e evidência.
>
> Última atualização: **2026-12-03 — Etapa 8 (0022: contraproposta de parceria, validada ponta a ponta; limpeza do teste aguardando confirmação)**.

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
| CFG-03 | `IDENTIDADE_HMAC_KEY` em Production na Vercel | ⚙️ | F1 E6 | Usuário informou que cadastrou (02/12). Validar junto com VER-01 |
| CFG-04 | Atualizar `privado.cron_base_url()` na virada do domínio | 🛠️ ⚙️ | F2 (agendador) | Hoje aponta para `https://v0-bid-plataforma-imobiliaria.vercel.app`. Trocar quando www.bid.app.br apontar para o BID novo |
| CFG-05 | Apagar `NEXT_PUBLIC_APP_URL` na Vercel | ⚙️ 👤 | F0/F1 | Lista de fim de projeto |
| CFG-06 | Ativar 2FA na Vercel | ⚙️ 👤 | F0/F1 | Lista de fim de projeto |
| CFG-07 | Ligar a proteção de senha vazada (Supabase Auth) | ⚙️ 👤 | F1 E2 | Advisor `auth_leaked_password_protection` segue aberto. Lista de fim de projeto |
| CFG-08 | Virada do domínio www.bid.app.br para o BID novo + migração guiada dos dados do site antigo | ⚙️ 👤 | Projeto | Não mexer no site antigo (`zdlbgciogphjsbmjudze`) até a virada autorizada |
| CFG-09 | Conta de teste para o smoke test no navegador | 👤 | F2 E5 | **Conta criada e logada pelo usuário no Chrome (03/12).** Plano free, sem leads, imóveis nem parceria: por isso o teste de lead, Solicitações e parceria (NAV-05..08, 11..15, 18) ainda depende de dados — criar lead no banco real gera match e aviso a corretores reais. Proposta: uma segunda conta de teste + imóvel e lead de teste marcados, combinados com o usuário. A senha foi escrita no chat: trocar ao fim do projeto (§6) |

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

O plano da Fase 2 (§5) prevê smoke test do CRM em produção a cada etapa com tela, com login de teste. **Primeira rodada em 03/12** com a conta de teste (login feito pelo usuário; o agente conduziu no Chrome). Feito: card manual (criar, abrir painel, + Nota, + Contato, mudar etapa para Proposta com checklist, Esc fecha, histórico com a mudança de etapa), abas Leads e Agenda vazias. **Achado e corrigido:** o card manual nunca era salvo (R-10). Não feito: tudo que precisa de lead, imóvel ou parceria (CFG-09) e o teste em celular (a janela não redimensionou).

| ID | Tela / fluxo | Origem | O que testar |
|---|---|---|---|
| NAV-01 | CRM → "Contatos para revisar" | F1 E6 | Abrir os 5 casos; "mesma pessoa" une e some da lista; "pessoas diferentes" resolve |
| NAV-02 | Admin → Eventos | F1 E7 | Lista, reprocessar, descartar, "processar agora" |
| NAV-03 | Linha do tempo de Solicitações (lê `interacoes`) | F2 E1 | Histórico igual ao de antes; eventos novos aparecem |
| NAV-04 | CRM → aba **Agenda** | F2 E2/E3 | Seções "Propostas vencendo", "Aguardando resultado", "Próximas", "Concluídas"; contador da aba |
| NAV-05 | **Agendar visita** no lead e na negociação | F2 E2 | Lista de imóveis (match + carteira); validações; visita aparece na Agenda e no histórico |
| NAV-06 | Concluir / não compareceu / cancelar visita | F2 E2 | Interesse 1–5, motivo do cancelamento escolhido nos botões (E9); parceiro vê "Visita do corretor parceiro" sem botões |
| NAV-07 | **Propostas** no lead e na negociação | F2 E3 | Nova proposta, contraproposta (lado alterna), aceitar (sugere Fechamento no seletor, não move), recusar com motivo, retirar; valor com vírgula ("500.000,50") |
| NAV-08 | Parceria: os dois lados | F2 E2/E3 | Com dois corretores reais: B vê visita/proposta de A só após dados liberados; B faz contraproposta e responde; avisos chegam ao outro lado |
| NAV-09 | Painéis do CRM em celular (375 px) | F2 E2/E3/E5 | **Pendente** (03/12: a janela do Chrome não redimensionou no teste). Painel lateral em tela cheia no celular: rolagem, botão × de 40 px, Esc fecha, fundo não rola |
| NAV-11 | CRM → Leads: filtros **Quadro / Para reativar / Perdidos** | F2 E4 | Perdido sai do quadro; contadores; lista "Para reativar" mostra o motivo (perdido há X / sem contato desde) |
| NAV-12 | Modal do lead: **Marcar como perdido** e **Reativar lead** | F2 E4 | Motivo obrigatório em botões; detalhe sempre opcional, inclusive em "Outro" (E9; formulário conferido em 03/12 sem confirmar); reativado volta para "Em Contato"; perdido esconde "Mover para" e "Agendar visita" |
| NAV-13 | Solicitações → aba **Compatíveis** | F2 E4 | "Enviei ao cliente", "Cliente recusou" (motivo), recusado some e volta com "Mostrar recusados", "Desfazer recusa"; **score igual antes e depois** |
| NAV-14 | Solicitações: filtro e selo de status **Perdida** | F2 E4 | Cor âmbar; filtro funciona |
| NAV-10 | Notificações novas (`visita_agendada`, `proposta`) | F2 E2/E3 | Aparecem no sino com texto e rota `/crm` corretos (tipos novos, sem check no banco) |
| NAV-15 | CRM → Leads → **painel do lead** | F2 E5 | Abre ao clicar no card (quadro, "Para reativar", "Perdidos"). Dados, WhatsApp, perder/reativar, "Mover para", Visitas (lista + agendar), Propostas, Imóveis (enviados/recusados com motivo), Histórico com **+ Contato** (canal) e **+ Nota**; contato aparece também na linha do tempo de Solicitações; agendar visita recarrega o histórico |
| NAV-16 | CRM → Negociações → **painel da negociação** | F2 E5 | **Parcial ok em 03/12 (card manual):** painel abre, + Nota e + Contato (canal Telefone) gravam e aparecem com hora de Brasília, etapa → Proposta mostra o checklist com "Concluir" travado, "Mover" leva o card para Proposta, a mudança aparece no histórico, Esc fecha. **Falta:** card de parceria (visitas da parceria, propostas, termo), "Concluir negociação", "Remover card" (o diálogo de confirmação do navegador não é acionável pela automação) |
| NAV-17 | CRM → Agenda → **Follow-ups programados** | F2 E5 | Grupos Atrasados / Hoje / Próximos 7 dias (fuso de Brasília), "Falar agora no WhatsApp", contador da aba soma atrasados + hoje. Lead perdido some da lista |
| NAV-18 | Solicitações → editar pedido → aba **Compatíveis** (componente extraído) | F2 E5 | Mesmo comportamento do NAV-13; trocar para "Dados" e voltar não recarrega a lista |
| NAV-19 | **Obsoleto desde a 0023 (sem limites).** **Limite do plano nos matches** (0017) | 0017 | **Ok em 03/12** (João free × conta do Sidinei, dados `[TESTE BID]` em "Cidade Teste BID", sem matching automático nem WhatsApp — apagados em 03/12, R-18). Aviso "Novo lead bloqueado pelo plano" (rota /plano) chegou ao sino do João depois da 0019: 3º lead do imóvel do João com cadeado, mensagem e "Evoluir plano"; banner "match(es) travado(s)"; João propôs parceria do lead dele com o 1º imóvel → o 2º imóvel do mesmo lead passou a mostrar o cadeado; aceitar os dois travados direto na rota devolveu **403** com a mensagem do plano. **Achado menor:** depois de "Enviar proposta" a lista só atualizou ao recarregar a página (ver RSK-32) |
| NAV-20 | **Obsoleto desde a 0023 (sem limites).** **Limite de cadastro** (0018) e página /plano | 0018 | **Ok em 03/12 com a conta de teste (1 pedido e 1 imóvel criados pelo usuário):** /plano mostra as linhas de limite vindas da tabela e as barras "Uso de solicitações 1 / 1" e "Uso de imóveis 1 / 2"; "Nova solicitação" foi barrada com "Você atingiu o número de pedidos ativos do seu plano…" e nada foi gravado (conferido no banco); editar o pedido existente salvou ("Solicitação atualizada"). **Falta:** 3º imóvel, reativar lead perdido, editar limites no Admin → Planos (login admin fora do escopo do agente) |
| NAV-21 | **Contatos para revisar → "Dados divergentes"** (0020): editar o nome/telefone de um pedido cujo cliente também está em outro registro; conferir o card (tabela "No contato" × "No pedido") e os 3 botões (Atualizar o contato / É outra pessoa / Manter como está) | F2 E6 | **Parcial em 03/12:** a aba carrega com a consulta nova, sem erro no console (conta de teste, 0 itens). O card divergente **não foi visto no navegador**: a conta de teste não tem cliente compartilhado. Lógica do banco coberta pelo teste em transação (14/14); as 3 decisões da tela/rota não foram exercitadas com dados reais |
| NAV-22 | **Chat entre parceiros** (0021): enviar, receber em tempo real, marcar lida, fixar, "Combinado"; parceiro de fora não vê | F2 E7 | **Parcial em 03/12:** /chat carrega sem erro (conta de teste sem parceria: "Nenhuma conversa ainda"); clicar numa notificação com `rota` levou a /matches. Envio real **não testado** no navegador (precisa de parceria entre duas contas). Banco coberto pelo teste em transação (14/14) |
| NAV-23 | **Matches → contraproposta de parceria** (0022) | F2 E8 | **Ok em 03/12 (João × conta do Sidinei, match d54d9559):** proposta inicial do Sidinei (60/40, 30 dias) **simulada no banco**; João viu "Proposta inicial" com Aceitar termos / Contrapropor / Recusar, contrapropôs pela tela (50/50, Ambos, 60 dias → rodada 1, "Aguardando o parceiro responder"); rodada 2 do Sidinei **simulada no banco** (70/30, 90 dias); João viu "Contraproposta 2 de 2" só com Aceitar/Recusar e a API recusou a 3ª (409); aceitou → parceria com 70/30, Proponente = Sidinei (autor da rodada 0), 90 dias, rodada 2, 4 entradas no histórico, termo com hash citando as 2 contrapropostas, 2 negociações no CRM. **Falta:** o lado do imóvel contrapropor/aceitar com a própria sessão (a rota é a mesma para os dois lados) e a recusa pela tela |
| NAV-24 | **Escolhas padronizadas** (E9) gravando de verdade | F2 E9 | **Parcial em 03/12:** formulários abertos em produção sem salvar (combinados da parceria, agendar visita com "No imóvel" marcado, condições da nova proposta, motivo da perda). Falta salvar e conferir no banco: recusa/retirada de proposta, resultado e cancelamento de visita, contraproposta com combinados (reabre marcada) |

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
| RSK-15 | Painel, relatórios e página pública tratam `perdida` como não ativa (somem dos números de ativos) | F2 E4 | Coerente com o estado, mas muda números já vistos pelo usuário quando houver perdidos. Conferir no navegador (NAV-11) |
| RSK-16 | "Enviei ao cliente" usa a rota antiga `enviar-imovel`: cada clique soma 1 em `qtd_imoveis_enviados`, mesmo repetido | Pré-existente (rota sem tela até a F2 E4) | A tela esconde o botão depois do envio, mas a rota aceita repetição. Tornar idempotente quando a rota for revista |
| RSK-17 | "Desfazer recusa" é gravado como `imovel_recusado` com `resultado = reconsiderado` (histórico só de acréscimo) | F2 E4 | Relatórios futuros de recusas precisam descontar esse caso (`situacaoImoveis` já desconta) |
| RSK-18 | "Para reativar" é calculado na tela a partir dos leads carregados (todos os do corretor) | F2 E4 | Ok no volume atual (85 pedidos). Mover para consulta no banco se a carteira crescer muito |
| RSK-19 | Histórico do painel numa parceria mostra **só o lado de quem olha** (RLS de `interacoes`: responsável + dono/gestor/assistente da org) | F2 E5 | Por desenho (sigilo da parceria). Mudança de etapa, contato e nota do parceiro não aparecem; visitas e propostas da parceria aparecem nas seções próprias. Teste em transação: o parceiro não lê a nota do outro lado |
| RSK-21 | Checklist de documentação da negociação **não é salvo** (some ao fechar o painel); a coluna `negociacoes.checklist` existe e não é usada | Pré-existente | Comportamento mantido na quebra do componente. Ver IMP-09 |
| RSK-22 | "+ Contato" no lead usa a rota antiga `solicitacoes/[id]/contato`, que só aceita o **responsável** (dono/gestor recebem "não encontrado"); a nota usa a rota nova e aceita quem enxerga o lead | Pré-existente | Aceito; unificar quando a rota antiga for aposentada |
| RSK-23 | Agenda mostra só os follow-ups **do próprio corretor** (dono/gestor não veem os da equipe, embora a RLS deixe) | F2 E5 | Por escolha (agenda pessoal). Visão de equipe fica para quando houver equipes reais |
| RSK-24 | "Atrasados" na Agenda dependem do cron de follow-up rodar (CFG-01/CFG-02) | F2 E5 | Enquanto o agendador não chamar as rotas, a lista de atrasados pode crescer |
| RSK-28 | O lead bloqueado conta "para sempre" e por ordem de chegada: um match recusado pelo outro lado continua ocupando a vaga do imóvel. A contagem começa em 03/12/2026 00:00 (Brasília); matches anteriores não contam | 0017, decisão do usuário ("perdeu a chance") | Comportamento pedido; registrar para o suporte. Ao evoluir o plano, os leads travados até o novo limite liberam na hora |
| RSK-31 | A trava de cadastro só vale para quem grava **logado** (`auth.uid()`); rotas que usam service role (plataforma) não são barradas — intencional (distribuição, autorização do proprietário, pausa por score) | 0018 | Qualquer rota nova de cadastro feita pelo corretor deve usar o cliente do usuário, não o admin |
| RSK-32 | Em Matches, depois de "Propor parceria" → "Enviar proposta", o card continua com o botão até recarregar a página (o aceite já foi gravado) | Pré-existente (ModalParceria + `router.refresh`) | Ajuste de tela pequeno; tentar de novo mostra "Match já está…"/aguardando, sem gravar duas vezes |
| RSK-34 | Sincronização (0020): campo **esvaziado** no pedido/imóvel não apaga o dado da pessoa (só sobrescreve com valor preenchido) | F2 E6 | Escolha conservadora (não perder contato). A tela continua lendo as colunas do pedido/imóvel |
| RSK-35 | Sincronização (0020): quando o registro é **religado** a outra pessoa (mesmo documento, ou telefone + nome completo), a pessoa antiga pode ficar sem registros; não é apagada nem vai para revisão | F2 E6 | Limpeza de pessoas órfãs fica para depois (não há tela que liste pessoas soltas) |
| RSK-36 | Sincronização vale só para **pedido e imóvel** (como no plano); contratos e fichas cadastrais continuam só com a ligação da Fase 1 | F2 E6 | Estender se o ERP passar a editar dados de cliente |
| RSK-37 | `negocio.fechado` sai **uma vez por parceria** (ou por card manual): voltar a negociação e fechar de novo não gera novo evento. Nenhum consumidor ainda (comissões/analytics na Fase 3) | F2 E6 | Intencional (idempotência). Rever quando a Fase 3 ligar comissões |
| RSK-38 | `demanda.criada` e `negocio.fechado` não têm consumidor: o processador marca como processado sem entregar a ninguém. Ainda não houve evento real desses tipos (0 no outbox às 19:20 de 03/12) | F2 E6 | Conferir em Admin → Eventos quando o 1º pedido novo entrar (VER) |
| RSK-39 | A tela de notificações ainda lê `metadata.redirect` como reserva quando `rota` está vazia (`modules/core/notificacoes/rota.ts`); só aceita caminho interno (`/…`) | F2 E7 | Remover a reserva no fim da Fase 2 (nenhuma função grava mais `redirect`; 0 notificações sem `rota` com `redirect`) |
| RSK-40 | Chat: o envio é otimista e o hook **não mostra erro** se o banco recusar a mensagem (ex.: parceria encerrada/sem vínculo) — a mensagem aparece e some ao recarregar | Pré-existente (`hooks/useChat.ts`) | Ajuste de tela pequeno: tratar o erro do insert e remover a mensagem temporária com aviso |
| RSK-41 | Chat: as 4 políticas antigas de `mensagens` continuam (regra da fase: não remover políticas antigas); o aperto vem de 2 políticas RESTRICTIVE + gatilho. Qualquer participante da parceria ainda pode marcar **lida/fixada** em qualquer mensagem da conversa | F2 E7 | Aceitável (são campos de estado da conversa). Limpar as políticas antigas junto com a remoção prevista para depois da Fase 2 |
| RSK-43 | Em Matches, quando a RLS esconde o imóvel ou o pedido do parceiro, o card mostra "Corretor parceiro" e "Solicitação de …" em vez do nome/título | Pré-existente | No modal e na caixa de termos o nome sai certo (vem de `corretores`). Ajuste de tela: buscar o corretor pelo `termos_por`/`property_corretor_id` |
| RSK-44 | **Inerte desde a 0023 (sem limites).** Contrapropor **conta como o aceite** do match por aquele lado (entra no limite de tentativas do plano, 0017) e libera os dados só quando o outro lado aceitar os termos | F2 E8 | Coerente com "propor parceria"; documentado na rota `/api/matches/[id]/contrapropor` |
| RSK-46 | Escolhas padronizadas (E9): com "Outro" sem detalhe, o motivo fica só "Outro" (menos informação para relatório); o banco não restringe os valores (texto livre antigo continua aceito pela API) | F2 E9 | Aceito pelo princípio do usuário. Se algum motivo virar filtro ou relatório, gravar a chave em coluna com `check`, como `motivo_perda` |
| RSK-47 | `components/ui/Escolhas.tsx` fica numa pasta que o ESLint ignora (`components/ui`, primitivos do shadcn) | F2 E9 | Baixo. Mover para `components/bid/` quando o design system for revisado |
| RSK-48 | **Sem planos (0023, decisão do usuário em 03/12):** mensalidade única, todos os módulos e sem limite de uso. Os limites estão em -1 e os gatilhos/funções da 0017–0019 continuam no banco, **inertes**; a coluna `corretores.plano` e a tabela `planos` continuam (o admin ainda edita limites: mudar um valor para ≥ 0 religa a trava) | 0023 | Não editar limites no admin enquanto não houver planos. Remover a estrutura só com decisão própria (seria migração destrutiva) |
| RSK-50 | **Checkout da mensalidade (R$ 487,00) não testado:** o botão "Assinar com Mercado Pago" não foi clicado (criaria cobrança real). Não foi conferido se `MERCADOPAGO_ACCESS_TOKEN` está na Vercel nem se o webhook `/api/webhooks/mercadopago` está cadastrado no Mercado Pago | 0024 | Teste pelo usuário com a própria conta (ou credencial de teste do Mercado Pago): assinar, ver "Assinatura ativa", cancelar |
| RSK-51 | **Sem bloqueio para quem não paga:** quem não assinou (plano `free`) continua usando tudo; a mensalidade hoje não libera nem tira acesso. Cancelar volta o corretor para `free`, sem efeito no acesso | 0024 | Decisão do usuário: quando cobrar de fato, definir o que acontece com quem não paga (carência, aviso, bloqueio) |
| RSK-52 | **Texto enganoso sobre a Certisign:** a tela de parceria diz que "a Certisign enviará o contrato para assinatura" e o checklist do negócio tem "Contrato assinado via Certisign", mas não há integração (e os dados são liberados no aceite mútuo, não após assinatura) | Pré-existente (achado no plano da F3) | Fase 3, Etapa 4 (FASE-3-PLANO G/D1) |
| RSK-53 | **Buckets `chamados` e `vistorias` são públicos:** fotos de chamados e vistorias (podem mostrar interior de imóveis ocupados) abrem por URL sem login | Pré-existente (achado no plano da F3) | Fase 3, Etapa 3: privados + URL assinada |
| RSK-45 | A divisão continua sendo texto combinado (`60/40` = Proponente/Receptor, proponente = autor da proposta inicial); nenhum cálculo de comissão usa esse valor | F2 E8 | Fase 3 (comissões) deve ler `parcerias.comissao_split` com esse sentido |

## 5. Pendências de implementação (planejadas)

| ID | Item | Onde entra |
|---|---|---|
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
| 0016 card manual | `antes-0016-2026-12-03.json` | `supabase/reversao/0016_card_manual.sql` (testada em transação desfeita) |
| 0017 limite do plano nos matches | `antes-0017-2026-12-03.json` (planos + resumo de matches) | `supabase/reversao/0017_limite_plano_matches.sql` (testada em transação desfeita: volta a 3 gatilhos em matches, colunas novas somem, 12 matches intactos) |
| 0018 limite de cadastro | `antes-0018-2026-12-03.json` | `supabase/reversao/0018_limite_plano_cadastro.sql` (testada em transação desfeita: gatilhos voltam a 3 em imóveis e 4 em pedidos; `limite_plano` volta ao texto da 0017) |
| 0019 permissão do service role | — (só permissões; nenhum dado) | `supabase/reversao/0019_limite_plano_service_role.sql` (volta a quebrar os avisos; só junto com a reversão da 0017) |
| 0020 sincronizar pessoa + eventos | `antes-0020-2026-12-03.json` (+ pessoas completo em `antes-0014-*`) | `supabase/reversao/0020_sincronizar_pessoa_eventos.sql` (testada em transação desfeita; itens "dados divergentes" pendentes são fechados na reversão) |
| 0021 consolidações chat/rota | `antes-0021-2026-12-03.json` (ids das 104 notificações; definições originais das 4 funções no script de reversão) | `supabase/reversao/0021_consolidacoes_chat_rota.sql` (testada em transação desfeita: 104 voltam a `rota` vazia, só as 4 políticas antigas ficam) |
| 0022 contraproposta | `antes-0022-2026-12-03.json` (só colunas novas; 0 matches com aceite antes) | `supabase/reversao/0022_contraproposta_parceria.sql` (testada em transação desfeita) — reverter junto com o código |
| 0023 acesso livre sem limites | `antes-0023-2026-12-03.json` (limites dos 4 planos; 0 matches travados) | `supabase/reversao/0023_acesso_livre_sem_limites.sql` (testada em transação desfeita: volta free 2/1/2/1 e pro 20/5/5/3) |
| 0024 assinatura única | `antes-0024-2026-12-03.json` (4 planos ativos; sem linha `bid`; 0 assinaturas) | `supabase/reversao/0024_assinatura_unica.sql` (testada em transação desfeita: reativa os 4 planos e tira `bid` se ninguém usar) |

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
| R-10 | "Criar card manual" no CRM nunca salvava (colunas `titulo`/`detalhe` inexistentes, sem política de INSERT; a tela ignorava o erro) | 03/12, 0016 | Achado no smoke test. Colunas opcionais + política (só card próprio, sem parceria, membro ativo); a tela mostra o erro. Transação desfeita 8/8 (outro corretor, com parceria, título > 200 e anon bloqueados). **Validado no navegador:** card criado, painel e histórico ok |
| R-11 | CFG-01: `CRON_SECRET` no Vault | 03/12 | O 1º cadastro guardou o texto do modelo (86 × 401); trocado pelo usuário. 4/4 chamadas com 200 entre 14:10 e 14:20 UTC (`net._http_response`) |
| R-12 | CFG-02: `schedule:` do GitHub Actions desligado | 03/12 | Os 9 jobs `bid-*` do Supabase cobrem todas as rotas do `crons.yml` (índices, follow-ups, score, matching, identidades, eventos, engajamento) + expirar propostas e limpeza. Fica só o disparo manual |
| R-13 | RSK-14 (parte de matches): regra do usuário de 03/12 — (a) cada imóvel recebe no máximo N leads de parceria (Free 2, Pro 5, Premium/Imobiliária sem limite); (b) cada lead tenta parceria com no máximo M imóveis (Free 1, Pro 3). **Números do Pro confirmados pelo usuário em 03/12 (5 e 3)** | 03/12, 0017 | Limites na tabela `planos`; gatilho `trg_matches_limite_plano` recusa o aceite (vale para rota, service role e PostgREST); campos calculados `lead_bloqueado_plano` / `tentativas_esgotadas_plano`; o algoritmo de matching e o score não mudaram (o match além do limite é gravado e fica travado). Tela de Matches com cadeado e "Evoluir plano"; rota de aceite devolve 403 com a mensagem; aviso ao dono do imóvel vira "Novo lead bloqueado pelo plano" (rota /plano) e o WhatsApp ao proprietário não sai para lead travado. Transação desfeita 15/15 (3º lead travado, match interno e antigo livres, aceite travado recusado, upgrade para Pro libera, 2ª tentativa do lead free recusada, lead premium livre, recusar continua possível, campo calculado como usuário logado, anon sem acesso). 84 testes Vitest, build ok. Advisor sem item novo |
| R-14 | RSK-14 (parte de cadastro): imóveis ativos (aguardando assinatura, ativo, disponível) e pedidos ativos próprios limitados pelo plano (Free 2 / 1, Pro 20 / 5, Premium/Imobiliária sem limite) ao cadastrar ou reativar | 03/12, 0018 | Gatilhos `trg_imoveis_limite_plano` e `trg_solicitacoes_limite_plano` (só usuário logado; upsert de edição liberado; trava por corretor contra cliques simultâneos). Telas de imóvel e pedido mostram a mensagem do plano; reativar lead devolve 403 com a mensagem. Transação desfeita 16/16 (1º pedido ok, 2º barrado, edição por upsert e update ok, 2 imóveis ok e 3º barrado, plataforma distribui e pausa sem trava, lead orgânico não conta, imóvel pausado libera vaga e reativar estoura, perder pedido libera vaga e reativar estoura, corretor acima do limite edita mas não cria, premium livre, conta de teste já no limite barrada) |
| R-15 | RSK-26: admin não editava os limites novos; /plano tinha números fixos | 03/12 | Admin → Planos edita os 4 limites (validação inteiro ≥ -1); /plano lê os limites da tabela (linhas do cartão e barras de uso de pedidos e imóveis, contadas igual ao banco). 87 testes Vitest, build ok |
| R-16 | Matches gravados em lote (Instant Match de imóvel novo) liam a trava do plano no RETURNING do próprio insert, onde as linhas do lote não se enxergam: o 3º lead saía "liberado" e o WhatsApp ao proprietário não era cortado | 03/12 (commit 09e09cb) | Achado no smoke test; agora lê a trava numa consulta separada depois do insert (Instant Match e matching por pedido). A trava do aceite e da tela já estava certa |
| R-17 | **Bug da 0017:** o service role (plataforma) não tinha permissão nas funções `privado.*` que os campos calculados da trava chamam. Efeito entre a 0017 (~16h UTC de 03/12) e a correção (~17h25 UTC): avisos de match novo no sino falharam (12 eventos `match.criado` parados, reprocessados sozinhos pela fila) e as rotas de servidor que leem o campo (`/api/matching` "Tenho interesse" e matching por pedido) podiam devolver erro | 03/12, 0019 | Achado no smoke test. Só `grant execute … to service_role` em 4 funções; testado como service role (3º lead = travado). **Lição:** testar campo calculado também como service role, não só como usuário |
| R-18 | RSK-33: dados de teste do smoke test de matches | 03/12 | Apagados com a confirmação do usuário: 3 imóveis, 4 pedidos, 5 matches, avisos, 5 eventos e 4 pessoas `[TESTE BID]`. Conferido: 0 restantes; os 7 matches gerados com os dados do próprio usuário às 17:20 UTC ficaram intactos |
| R-19 | **Formulários fechavam sozinhos** (relatado pelo usuário em 03/12, cadastro de imóvel e de solicitação): o fechamento pelo fundo escuro usava `onClick` + `target === currentTarget`; pressionar o mouse dentro de um campo (ex.: selecionando texto) e soltar fora do painel fechava o formulário e perdia o que foi digitado | 03/12 (commit b0d34e3) | Reproduzido em produção antes da correção. `components/ui/clique-fora.ts`: só fecha se o botão foi pressionado **e** solto no fundo. Aplicado nas 12 janelas com o mesmo padrão (imóvel, solicitação, parceria, card manual, painel do CRM, chamado/contrato/vistoria do ERP, avaliação, admin, 2 confirmações). **Validado no navegador:** arrastar a seleção para fora não fecha (solicitação e imóvel); clique real no fundo fecha. Se o usuário vir o formulário fechar em outra situação, descrever o passo exato |
| R-20 | IMP-04 e IMP-05: editar o contato do pedido/imóvel não atualizava a pessoa; eventos `negocio.fechado` e `demanda.criada` inexistentes | 03/12, 0020 (commit 71181fa) | Gatilho `privado.tg_sincronizar_pessoa` (BEFORE UPDATE só nos campos de contato; nunca derruba a gravação). Fila de revisão ganhou `dados_novos`/`registro` e as decisões atualizado/mantido/separado. Transação desfeita 14/14: pessoa única atualizada, imóvel ligado à mesma pessoa, pessoa compartilhada não muda e gera 1 revisão (atualizada, não duplicada, visível ao corretor), religação por telefone+nome, outro campo não mexe, documento do imóvel atualiza tipo, card manual fechado 3× = 1 evento, parceria espelhada = 1 evento (`parcerias`, com match), 0 erros de publicação, anon sem acesso. Reversão testada. 10 testes Vitest novos (97 no total). Aba no navegador ok (NAV-21 parcial) |
| R-21 | IMP-06: 104 notificações antigas sem `rota` (link só em `metadata.redirect`, que a tela ignorava — clique não levava a lugar nenhum) e chat sem chave oficial | 03/12, 0021 (commit 00b97ba) | `rota` copiada; as 4 funções do banco que gravavam `redirect` (CRECI, nova parceria, lead da página pública, novo match) gravam `rota`. Chat: gatilho preenche `parceria_id` pela negociação e recusa parceria incoerente; RESTRICTIVE: remetente = o próprio usuário e participante da parceria (ou negociação própria sem parceria); ninguém apaga pelo app; conteúdo/remetente/vínculos imutáveis (só lida/fixada). **Achado no teste:** a 1ª versão do gatilho era `security definer`, e aí `current_user` é o dono — não barrava a alteração; virou invoker e passou. Transação desfeita: notificações 3/3 + chat 12/12 + anon 0. 3 testes Vitest novos (100). Navegador: notificação com `rota` → /matches; /chat ok |
| R-22 | IMP-07: contraproposta de parceria (D2) e o segundo lado aceitando "às cegas" (não via os termos propostos) | 03/12, 0022 (commits 5cdfa78, ca11af3) | Negociação no match (`termos_rodada` 0–2, `termos_por`, `termos_historico`), copiada para a parceria (`rodada`, `termos_historico`); guarda no banco impede voltar ou pular rodada e mudar rodada fora de match pendente. Regras puras em `modules/core/parcerias/regras/contraproposta.ts` (10 testes) + termo (2 testes); 112 no total. **Correção paralela:** com os dois aceites gravados antes do fim, o código antigo faria o corretor do imóvel ser sempre o proponente; agora é o autor da rodada 0. O termo passou a escrever o responsável com o nome ("Proponente (eu)" saía literal). Transação desfeita 8/8; reversão testada; ponta a ponta no navegador (NAV-23) |
| R-23 | RSK-42: dados do teste da Etapa 8 no banco (parceria `ef128cae…`, 2 negociações, 3 notificações; match `d54d9559…` aceito e os outros 3 matches do lead de teste do João travados pelo limite) | 03/12, limpeza confirmada pelo usuário | Apagados as 3 notificações, as 2 negociações e a parceria; match devolvido a pendente (rodada 0, sem aceites, histórico vazio) com `session_replication_role = replica` só nessa transação. Conferido: 0 parcerias, 0 negociações, 0 notificações, 0 parcerias no lead de teste |
| R-24 | RSK-29 e RSK-30 (quem passou do limite mantém tudo; leads distribuídos não contam) | 03/12, 0023 | Perderam o objeto: o usuário decidiu não ter planos por enquanto (mensalidade única, acesso livre, sem limite). Limites em -1; corretor free cadastrou 2 pedidos além do antigo limite no teste em transação desfeita |
| R-25 | Página /plano mostrava 4 planos antigos (RSK-49) | 03/12, 0024 (commit `3de0c9f`) | Tela "Assinatura" com um cartão só: R$ 487,00/mês, módulos incluídos, um botão do Mercado Pago; rota de assinatura só cria a mensalidade única; Pro/Premium/Imobiliária desativados em `planos`; selo de plano dos canais do Hub retirado. Conferido em produção com a conta do João |
