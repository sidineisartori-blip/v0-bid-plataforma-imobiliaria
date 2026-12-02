# BID — Relatório da Fase 1 (Fundação)

> Período: 2026-12-02. Plano: [FASE-1-PLANO.md](FASE-1-PLANO.md) (com os ajustes da §13).
> Ambiente: banco atual `glybcgawwsmztrkrnajx` (decisão do usuário), app em produção na Vercel.
> O site antigo (www.bid.app.br / `zdlbgciogphjsbmjudze`) **não foi tocado**.

---

## 1. Resumo

A Fase 1 entregou a base multi-organização do BID sem mudar o que o corretor vê nem as regras protegidas:

- **Matching:** o algoritmo não mudou (testes de regressão em `lib/matching.test.ts`).
- **Comissões:** a distribuição não mudou.
- **Login:** não mudou.
- **Políticas RLS:** as antigas continuam ativas. As novas foram somadas em paralelo, sem enfraquecer nenhuma.

O que passou a existir:

1. **Organizações e membros.** Cada corretor é uma organização de 1. As cinco organizações atuais foram criadas, e todo cadastro novo cria a sua.
2. **`org_id` em 21 tabelas de negócio**, preenchido por gatilho e com 100% dos registros preenchidos.
3. **58 políticas por organização e papel**, com o isolamento testado.
4. **Núcleo de pessoas:**
   - 124 pessoas, ligadas aos 139 de 139 registros antigos.
   - Fila "Contatos para revisar" no CRM, com 5 casos.
   - Identidades HMAC.
5. **Outbox de eventos**, com monitor e o piloto `match.criado`.
6. **Engenharia:**
   - Cliente admin único, com trava no ESLint.
   - Migrações versionadas, cada uma com sua reversão.
   - Tipos do banco gerados.
   - Vitest no CI.
   - Teste de isolamento em SQL.

---

## 2. Etapas e entregas

| Etapa | Entrega | Commit |
|---|---|---|
| 1 | Baseline documental do esquema (0001), tipos gerados, Vitest + CI | `4f352e0` |
| 2 | `clienteAdmin()` único em `shared/supabase/admin.ts` (36 arquivos) + regra ESLint | `85455fc` |
| extra | 0002: funções de gatilho sem EXECUTE externo e `search_path` fixo | `291095f` |
| 3 | 0003 organizações/membros + 0004 funções no esquema `privado`; **correção** do cadastro (gatilho gravava colunas inexistentes) | `748ef32` |
| 4 | 0005 `org_id` + gatilho `privado.tg_org_responsavel` + orgs dos dois lados em matches/parcerias | `e3a52c0` |
| 5 | 0006 políticas `org_*` por papel, em paralelo às antigas | `4001d11` |
| 6 | 0007 pessoas/revisão/identidades + 0008 associação dos registros antigos; cron de identidades; aba "Contatos para revisar" | `1c2d37c` |
| 7 | 0009 outbox (`eventos_outbox`, `eventos_entregas`, `eventos_erros_publicacao`), processador, cron, Admin → Eventos, piloto `match.criado` | `89ead36` |
| 8 | Documentos atualizados, teste de isolamento reutilizável e este relatório | este commit |

Fora do plano, entraram duas mudanças:

- O merge da correção dos dropdowns do site público (`6fbd072`, branch do v0).
- O cron manual passou a incluir as identidades (`ded1dd2`).

---

## 3. Banco de dados

**Migrações aplicadas:** 0002 a 0009. A 0001 é só documental. Todas são aditivas.

**Reversões:** cada migração tem a sua em `supabase/reversao/`. Ordem para desfazer: 0009 → 0008 → 0007 → … → 0002.

**Backups lógicos locais** (fora do git, em `PROJETO BALCAO IMOBILIARIO/BD/backups/`):

- `antes-0003-…`
- `antes-0005-…`
- `antes-0006-…`
- `antes-0007-…`
- `antes-0009-…`

**Estado em 2026-12-02 22:38 UTC:**

| Item | Valor |
|---|---|
| Organizações / membros | 5 / 5 |
| Tabelas com `org_id` | 26 colunas (21 tabelas de negócio + orgs dos dois lados em matches/parcerias + notificações e afins) |
| Políticas `org_*` | 58 |
| Pessoas | 124 (139/139 registros antigos ligados; 0 ligações entre organizações) |
| Contatos para revisar (pendentes) | 5 |
| Identidades HMAC | 0. A chave já está na Vercel; o cron de hora em hora (minuto 20) gera as identidades. Ver §6 |
| Eventos | 0. O primeiro nasce no próximo match; o último match foi às 16:39 UTC, antes da 0009 |
| Advisors de segurança | Só os esperados: tabelas "RLS sem política" (só service role, de propósito) e proteção de senha vazada (ligar no fim do projeto) |

---

## 4. Testes

**Automatizados (CI):** 42 testes Vitest.

- Matching e regras de negócio, que fixam o comportamento atual.
- Identidades HMAC.
- Candidatos da revisão.
- Backoff do processador de eventos.

**Banco:**

- Cada migração foi testada antes numa transação com rollback.
- O isolamento entre organizações pode ser repetido a qualquer hora com `supabase/tests/isolamento_organizacoes.sql`.

Resultado do script de isolamento após a 0009:

- **10 tabelas privadas** (pedidos, contratos, parcelas, fichas, vistorias, chamados, pessoas, revisões, repasses, lançamentos): 0 vazamentos de A para B, 0 de B para A, 0 para visitante sem login.
- **Tabelas só da plataforma** (identidades, eventos): bloqueadas ou sem nenhuma linha visível para o usuário logado.

**Testes específicos por etapa:**

- **Etapas 4 e 5:**
  - Equivalência do que cada um dos 5 corretores vê, antes e depois: idêntica.
  - Redistribuição de lead entre organizações.
- **Etapa 6:**
  - Novo lead com telefone e nome equivalentes cai na mesma pessoa.
  - Nome diferente gera uma revisão.
  - Ligar um registro a uma pessoa de outra organização é bloqueado.
  - Unir contatos da revisão funciona.
- **Etapa 7:**
  - Idempotência.
  - Falha de publicação não derruba o match.
  - Reconciliação.
  - Reserva de fila sem duplicar.
  - Bloqueio de acesso para usuário logado.
  - Índice único de notificação por evento.

---

## 5. Desvios do plano (documentados)

1. **Banco atual em vez de homologação separada** (decisão do usuário). Cada migração foi compensada com backup, teste em rollback e reversão.
2. **Redistribuição de leads:** para a plataforma (service role), o `org_id` acompanha o novo responsável. Para o usuário logado, continua imutável, como pedia a §13.1.
3. **Dados pessoais** ficam fora das políticas de organização: notificações, canais, opções, assinaturas, pagamentos, avaliações, strikes. Pelo mesmo critério, o gestor só lê o ERP.
4. **Eventos a cada 5 minutos**, não a cada minuto: é o mínimo do GitHub Actions. O Instant Match processa a fila na hora, então o aviso não atrasa.
5. **Piloto de eventos:** só o aviso no app do Instant Match migrou. A parceria manual e o matching por pedido ainda avisam direto, e o consumidor não repete esses avisos.

---

## 6. Pendências e riscos

**Para verificar nos próximos dias:**

1. **Identidades HMAC.** Depois do cron das :20, `identidades` deve ter cerca de 124+ chaves. Se continuar em 0:
   - confira se `IDENTIDADE_HMAC_KEY` está em Production na Vercel e se houve deploy depois de cadastrá-la;
   - confira a resposta de `/api/cron/identidades` no log do GitHub Actions.
2. **Primeiro evento real.** Depois do próximo match, em Admin → Eventos:
   - o evento `match.criado` deve aparecer como "Processado";
   - os dois corretores devem receber o aviso, uma vez só.
3. **Aba "Contatos para revisar"** no CRM, com os 5 casos. Ainda não foi aberta no navegador.

**Limites conhecidos:**

- Editar o nome ou telefone de um pedido ou imóvel depois não atualiza a pessoa. A sincronização fica para a Fase 2.
- Unir contatos faz várias gravações em sequência, sem transação única. Se uma falhar, o caso continua pendente e basta repetir.
- As políticas antigas por `corretor_id` continuam ativas. Removê-las exige a tela de membros e um período de observação, e só com autorização.
- Ainda não há homologação nem Sentry.

**Lista de fim de projeto (adiada pelo usuário):**

- Ligar a proteção de senha vazada no Supabase Auth.
- Decidir sobre o gatilho `confirmar_usuario_teste`, que confirma o e-mail de todo cadastro automaticamente.
- Desativar os perfis públicos de admin e de corretor-teste.
- Apagar `NEXT_PUBLIC_APP_URL` na Vercel.
- Ativar 2FA na Vercel.
- Trocar as senhas do admin e do banco (foram expostas no chat).
- Validar o CRECI do Sidinei.
- Apagar o lead de teste.
- Fazer a migração guiada dos dados do site antigo e a **virada do domínio** www.bid.app.br.

**Não autorizados (exigem decisão própria):** Supabase Pro (`docs/DECISAO-SUPABASE-PRO.md`) e migração do login admin (`docs/DECISAO-LOGIN-ADMIN.md`).

---

## 7. Próximo passo sugerido

**Fase 2 — Marketplace + CRM** ([ARCHITECTURE §7](ARCHITECTURE.md#7-roadmap)):

- Pipeline único (lead + negócio).
- `interacoes` unificando `follow_ups` e `solicitacao_eventos`.
- Visitas e propostas.
- Sincronização pessoa ↔ pedido.
- Migrar mais eventos (`demanda.criada`, `imovel.autorizado`).

Antes de começar, convém fechar os itens de verificação da §6 e decidir se a virada do domínio vem primeiro (Fase 0).
