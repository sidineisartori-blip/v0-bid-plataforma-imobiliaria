# BID — Relatório da Fase 2 (Marketplace + CRM)

> **Aprovada pelo usuário em 2026-12-03.**
> Período: 2026-12-02 a 2026-12-03. Plano: [FASE-2-PLANO.md](FASE-2-PLANO.md) (decisões D1–D5 conforme a recomendação; registro de execução na §8).
> Ambiente: banco atual `glybcgawwsmztrkrnajx` (decisão do usuário), app em produção na Vercel.
> O site antigo (www.bid.app.br / `zdlbgciogphjsbmjudze`) **não foi tocado**.
> Riscos, pendências e itens a validar: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md).

---

## 1. Resumo

O corretor passou a operar do lead ao fechamento no CRM, com histórico único, visitas, propostas e parceria negociada. Nada do que é protegido mudou:

- **Matching:** o algoritmo e o score não mudaram (testes de regressão de `lib/matching.test.ts` iguais). Recusados só somem da tela daquele pedido (D3).
- **Comissões:** nenhum cálculo mudou. A divisão da parceria continua sendo o valor que os corretores combinam.
- **Login:** não mudou.
- **RLS:** nenhuma política foi enfraquecida nem removida. Apertos foram feitos com gatilhos de validação e políticas `restrictive` novas.
- **Funil:** as 5 etapas do PRD foram mantidas (D1); "perdido" é filtro, não coluna.

O que passou a existir:

1. **Histórico único** (`interacoes`), alimentado pelas tabelas antigas por gatilho.
2. **Visitas e Agenda**, com aviso ao parceiro (`visita.agendada`).
3. **Propostas do cliente** com contraproposta e expiração automática (`proposta.criada`).
4. **Perda e reativação** de leads, com "Para reativar", e imóveis enviados e recusados.
5. **Painel de detalhe comum** para lead e negociação, com + Contato e + Nota.
6. **Sincronização pessoa ↔ pedido/imóvel**, com "dados divergentes" na revisão de contatos.
7. **Notificações com `rota`** e **chat por `parceria_id`**.
8. **Contraproposta de parceria** (até 2 rodadas) e termo com os termos finais.
9. **Limites do plano** no cadastro e nos matches (regra do usuário de 03/12). *Depois da aprovação da fase, o usuário decidiu não ter planos por enquanto: a 0023 deixou todos os limites em -1 (mensalidade única, acesso livre).*
10. **Escolhas padronizadas** nas telas do corretor (princípio do usuário de 03/12).
11. **Agendador no Supabase** (`pg_cron` + `pg_net`), no lugar do cron do GitHub que quase não rodava.

---

## 2. Etapas e entregas

| Etapa | Entrega | Migração | Commit |
|---|---|---|---|
| 1 | `interacoes` + cópia dos dados antigos + gravação dupla + linha do tempo | 0010 | `69840ec` |
| extra | Agendador `pg_cron` + `pg_net` com `CRON_SECRET` no Vault; `schedule:` do GitHub desligado | 0011 | `4a841f8` |
| 2 | Visitas + Agenda + `visita.agendada` | 0012 | `44a0563` |
| 3 | Propostas e contrapropostas + `proposta.criada` + expiração | 0013 | `0c19607` |
| 4 | Perda e reativação + imóveis recusados | 0014 | `a452222` |
| 5 | CRM unificado (painel comum, Agenda com follow-ups) e quebra dos componentes | — | `e80a787` |
| extra | Vínculos só com registro visível (0015) e card manual do CRM (0016) | 0015, 0016 | — |
| extra | Limites do plano nos matches e no cadastro (regra do usuário) | 0017–0019 | `7fb3bcb`, `b5186a4`, `09e09cb` |
| 6 | Sincronização pessoa ↔ pedido/imóvel + `demanda.criada` e `negocio.fechado` | 0020 | `71181fa`, `cf60e64` |
| 7 | `rota` nas notificações + chat por parceria | 0021 | `00b97ba`, `adb56a0` |
| 8 | Contraproposta de parceria | 0022 | `5cdfa78`, `ca11af3`, `fcbd1ac`, `837657d` |
| 9 | Escolhas padronizadas nas 6 telas + documentos + este relatório | — | `5f97d92` e este commit |

---

## 3. Banco de dados

**Migrações aplicadas:** 0010 a 0022, todas aditivas, cada uma com:
- backup lógico local em `BD/backups/` antes de aplicar;
- teste em transação desfeita;
- script de reversão em `supabase/reversao/` (testado nas etapas 6–8);
- tipos regenerados em `shared/supabase/database.types.ts`.

**Tabelas novas:** `interacoes`, `visitas`, `propostas`.
**Colunas novas relevantes:** perda/reativação em `solicitacoes`; termos e rodadas em `matches` e `parcerias`; limites em `planos`; `dados_novos`/`registro` em `pessoas_revisao`.
**Eventos novos:** `visita.agendada`, `proposta.criada`, `demanda.reativada` (com consumidor); `demanda.criada`, `negocio.fechado` (sem consumidor, prontos para a Fase 3).
**Jobs:** 7 jobs `bid-*` no `pg_cron`, incluindo `bid-propostas-expirar`.

---

## 4. Testes

| Tipo | Resultado |
|---|---|
| Vitest | **118 testes** passando (eram 42 no fim da Fase 1); matching com os mesmos testes |
| Banco, em transação desfeita | 0010 ok · 0012 13/13 · 0013 18/18 · 0014 16/17 + 1 refeito isolado · 0015 12/12 · 0017 15/15 · 0018 16/16 · 0020 14/14 · 0021 15 cenários · 0022 8/8 |
| Isolamento entre organizações | `supabase/tests/isolamento_organizacoes.sql` cobre `interacoes`, `visitas` e `propostas` |
| Navegador (produção) | Conta de teste João × conta real do Sidinei (autorizado): limites do plano, cadastro, contraproposta de parceria ponta a ponta, notificação → rota, Contatos para revisar, escolhas padronizadas (parceria, agendar visita, nova proposta, perda) |
| Build, tipos e lint | Sem erros; avisos antigos registrados |

Dados de teste criados no banco real foram apagados com a confirmação do usuário (R-18 e R-23).

---

## 5. Desvios do plano (documentados)

- **Numeração:** as migrações andaram (agendador e pedidos fora do plano); o mapa está na §8 do plano.
- **Gravação dupla** por gatilho nas tabelas antigas, e não nas rotas (mesma transação, rotas intactas).
- **Propostas na parceria:** os dois corretores registram contraproposta e respondem.
- **Revisão de dados divergentes:** três decisões (atualizar, é outra pessoa, manter) em vez de duas.
- **Contraproposta de parceria:** os termos vivem no match até o aceite mútuo e são copiados para a parceria.
- **Fora do plano, a pedido do usuário:** limites do plano (0017–0019), card manual (0016), vínculos visíveis (0015), agendador no Supabase (0011) e escolhas padronizadas (Etapa 9).

---

## 6. Pendências e riscos

Tudo está no inventário [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md). Os principais:

- **Mensalidade única de R$ 487,00** (0024): checkout não testado (RSK-50) e sem regra para quem não paga (RSK-51).
- **Teste no navegador ainda pendente:** celular 375 px (NAV-09), chat entre parceiros (NAV-22), card de dados divergentes (NAV-21), lado do imóvel na contraproposta (NAV-23), resposta/recusa de proposta e resultado de visita com as novas escolhas (NAV-24).
- **Verificação com dado real:** primeiro `demanda.criada` / `negocio.fechado` em Admin → Eventos (RSK-38).
- **Limpeza ao fim da fase seguinte:** fallback `metadata.redirect` (RSK-39); políticas antigas do chat (RSK-41) e por `corretor_id` (decisão separada).
- **Fim do projeto:** trocar credenciais expostas e a senha da conta de teste, 2FA na Vercel, proteção de senha vazada, virada do domínio.

---

## 7. Próximo passo sugerido

**Fase 3 — Gestão empresarial:** comissões por regra da organização (consumindo `negocio.fechado` e lendo a divisão como proponente/receptor, RSK-45), documentos e anexos, equipes e papéis. Antes de começar: fechar NAV-09 (celular) e as decisões RSK-29/30.
