# BID — Relatório da Fase 3 (Gestão empresarial)

> **Aprovada pelo usuário em 2026-12-04**, depois dos testes com duas contas (NAV-25..33, §4).
> Período: 2026-12-03 a 2026-12-04. Plano: [FASE-3-PLANO.md](FASE-3-PLANO.md) (decisões D1–D6 conforme a recomendação; registro de execução na §8).
> Ambiente: banco atual `glybcgawwsmztrkrnajx` (decisão do usuário), app em produção na Vercel.
> O site antigo (www.bid.app.br / `zdlbgciogphjsbmjudze`) **não foi tocado**.
> Riscos, pendências e itens a validar: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md).

---

## 1. Resumo

A imobiliária passou a operar com equipe: convida pessoas, define papéis, passa carteira, guarda documentos do negócio, colhe aceite eletrônico, controla comissões e acompanha a equipe num painel. Nada do que é protegido mudou:

- **Matching:** algoritmo e score intactos (mesmos testes de `lib/matching.test.ts`).
- **Distribuição da parceria:** continua sendo o que os corretores combinam (`comissao_split`). A Fase 3 só **lê** essa divisão para montar a comissão de cada lado.
- **Login:** não mudou. Convite é aceito por quem já entrou com o e-mail convidado.
- **RLS:** nenhuma política foi enfraquecida nem removida. Os apertos foram feitos com políticas `restrictive` novas e funções de ação.
- **Fluxo do corretor:** escolhas em botões em todas as telas novas (papel, tipo de documento, modelo de comissão, percentual, valor, mês do painel). Campo livre só onde não há como padronizar (valor digitado, regra personalizada do dono).

O que passou a existir:

1. **Equipe e convites** (`/equipe`, `/convite/[token]`): convite por e-mail com link pelo WhatsApp, papéis (dono, gestor, corretor, financeiro, assistente), mudar papel, tirar e sair da equipe. Uma organização ativa por usuário (D3), sem filiais (D4), registros ficam com a imobiliária (D5).
2. **Passar carteira** e **"Minha carteira | Da equipe"** em Imóveis e Solicitações; menu por papel (assistente sem ERP).
3. **Documentos do negócio** em bucket privado, com checklist salvo; fotos de chamados e vistorias passaram a ser privadas.
4. **Aceite eletrônico próprio** (D1) do termo de parceria e do contrato do ERP, por link enviado pelo WhatsApp.
5. **Comissões**: geradas ao concluir o negócio, modelos prontos por imobiliária ("Corretor 100%" padrão, D2), valor da proposta aceita (D6), conferir → pagar, reabrir.
6. **Painel do gestor** em Relatórios → Equipe.

---

## 2. Etapas e entregas

| Etapa | Entrega | Migração | Commit |
|---|---|---|---|
| 1 | Equipe e convites | 0025 | `deea74b`, `e656df6` |
| 2 | Passar carteira, "Da equipe", menu por papel | 0025b | `4151e62`, `e7be97e` |
| 3 | Documentos do negócio, checklist salvo, buckets de chamados/vistorias privados | 0026 | `9715341` |
| 4 | Aceite eletrônico do termo e do contrato | 0027 | `e7a5454` |
| 5 | Comissões | 0028, 0028b | `1276633`, `68d9f2e` |
| 6 | Painel do gestor | 0029 | `80d5a16` |
| 7 | Isolamento com as tabelas novas, documentos e este relatório | — | este commit |

---

## 3. Banco de dados

**Migrações aplicadas:** 0025, 0025b, 0026, 0027, 0028, 0028b e 0029, todas aditivas, cada uma com:
- backup lógico local em `BD/backups/` antes de aplicar;
- teste em transação desfeita antes de aplicar;
- script de reversão em `supabase/reversao/` (a de comissões recusa reverter se já houver comissão);
- tipos regenerados em `shared/supabase/database.types.ts`.

**Tabelas novas:** `convites`, `documentos`, `aceites`, `regras_comissao`, `comissoes`, `comissoes_partes`. O checklist do negócio passou a ser gravado em `negociacoes.checklist` (coluna que já existia).
**Funções de ação** (`security definer`, papel conferido no banco): convites e membros, `equipe_transferir_carteira`, aceites, `comissao_informar/conferir/marcar_paga/cancelar/reabrir/definir_regra`; `comissao_gerar` só para o service role.
**Relatório:** `painel_equipe(mes)`, `security invoker` (RLS de quem chama), só dono e gestor.
**Storage:** bucket privado `documentos`; `chamados` e `vistorias` deixaram de ser públicos (URL assinada pelo servidor).
**Eventos novos:** `membro.entrou`, `aceite.registrado`, `aceite.recusado`, `comissao.conferida`, todos com consumidor; `negocio.fechado` ganhou o consumidor `gerar_comissao`.

---

## 4. Testes

| Tipo | Resultado |
|---|---|
| Vitest | **153 testes** passando (eram 118 no fim da Fase 2) |
| Banco, em transação desfeita | equipe/convites 23/23 · transferir carteira 10/10 · papéis 16/16 · documentos 16/16 · aceites 17/17 · comissões 21/21 + 4/4 · painel 11/11 |
| Isolamento entre organizações | `supabase/tests/isolamento_organizacoes.sql` agora cobre **19 tabelas** (+ convites, documentos, aceites, regras_comissao, comissoes, comissoes_partes). Rodado em 04/12: **0 vazamentos**; tabelas só da plataforma bloqueadas ou lidas como 0; cenário novo "todos os donos × outras organizações" nas tabelas da Fase 3: 0 de 8 linhas |
| Navegador (produção) | Conta do João: /equipe, documentos (enviar, abrir, remover, checklist), fotos privadas no ERP, aceite do contrato pelo link (link substituído, nome errado, resposta repetida, documento mudou), comissão de ponta a ponta (pendência de valor → digitar → conferir → reabrir → regra personalizada → paga), painel da equipe igual ao banco |
| Advisors do Supabase | Só os avisos esperados das funções `security definer` novas (mesmo padrão das funções de equipe) |
| Build, tipos e lint | Sem erros; avisos antigos registrados |

**Testes com duas contas (04/12, depois deste relatório):** conta nova "CORRETOR TESTE BID" criada pelo usuário. Equipe (convite, papéis, sair, painel por papel) e parceria de teste (documento do parceiro, aceite do termo pelos dois, comissão 60/40 com regras diferentes em cada imobiliária) testados no navegador: NAV-25/26/27/29/31/33 feitos, NAV-32 parcial. Três achados corrigidos: link do convite cancelado na tela (`8f3ed10`), regra de comissão repetida (`3777a61`), aviso "termo aceito pelos dois" duplicado (`448b150`). Dados de teste no banco: RSK-78.

---

## 5. Desvios do plano (documentados)

- **Organização ativa** (Etapa 1): sem a coluna `corretores.org_ativa_id`. A organização ativa é a membresia ativa, garantida por índice único (uma por usuário); `org_do_corretor` não mudou (RSK-57).
- **Aceite do termo pelo WhatsApp** (ajuste aprovado antes da Etapa 1), como a Autorização de Venda.
- **Painel do gestor** (Etapa 6): uma função `security invoker` em vez de views em `privado`, que o PostgREST não expõe.
- **Reabrir comissão** (0028b): acrescentado na Etapa 5, para corrigir valor depois de conferir sem cancelar.
- **Fotos de chamados e vistorias privadas** (Etapa 3): resolvido junto com os documentos (era o RSK-53).

---

## 6. Pendências e riscos

Tudo está no inventário [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) (RSK-52..77, NAV-25..33). Os principais:

- **Teste no navegador com duas contas:** convite e papéis (NAV-25/26), documentos e aceite com o parceiro (NAV-27/29), comissão em parceria e numa equipe (NAV-31/32), painel com equipe (NAV-33).
- **Aceite eletrônico simples** sem certificado ICP-Brasil (RSK-65); o contrato é aceito pelo resumo (RSK-66).
- **Ex-membro ainda lê** imóveis e pedidos no nome dele até passar a carteira (RSK-54).
- **Comissão é controle**, não pagamento: não gera repasse nem extrato (RSK-74).
- **Arquivos órfãos e retenção de documentos** (RSK-61/62).
- **Herdados:** celular 375 px (NAV-09), checkout da mensalidade (RSK-50/51), `demanda.criada` sem consumidor, remoção das políticas antigas por `corretor_id` (decisão separada).
- **Fim do projeto:** trocar credenciais expostas e as senhas das contas de teste, 2FA na Vercel, proteção de senha vazada, virada do domínio.

---

## 7. Próximo passo sugerido

1. Rodar os testes com as duas contas (NAV-25..33) usando a conta nova.
2. **Fase 4 — ERP financeiro:** `lancamentos` como livro-razão; comissão paga gerando lançamento e repasse (RSK-74).
