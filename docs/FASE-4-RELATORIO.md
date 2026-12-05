# BID — Relatório da Fase 4 (ERP financeiro)

> **Etapas 1 a 6 aprovadas pelo usuário (04/12 e 05/12); este relatório fecha a Etapa 7 e aguarda revisão.**
> Período: 2026-12-04 a 2026-12-05. Plano: [FASE-4-PLANO.md](FASE-4-PLANO.md) (decisões D1–D8 conforme a recomendação; registro de execução na §8).
> Ambiente: banco atual `glybcgawwsmztrkrnajx` (decisão do usuário), app em produção na Vercel.
> O site antigo (www.bid.app.br / `zdlbgciogphjsbmjudze`) **não foi tocado**.
> Riscos, pendências e itens a validar: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md).

---

## 1. Resumo

A imobiliária passou a ter um caixa de verdade: tudo o que entra e sai vira lançamento num livro-razão único, o aluguel é cobrado sozinho, o repasse ao proprietário nasce do recebimento, a comissão paga entra no caixa, o mês é fechado com trava e o caixa é conferido com o extrato do banco. Antes da fase, as telas de Cobranças e Repasses existiam, mas nada gerava a cobrança nem o repasse, e `lancamentos` nunca tinha sido usada (RSK-79).

Nada do que é protegido mudou:

- **Matching e distribuição de comissões:** intactos. A Fase 4 só **lê** a divisão já conferida da comissão para lançar o pagamento de cada lado e de cada corretor.
- **Login:** não mudou.
- **RLS:** nenhuma política foi enfraquecida nem removida. A gravação no razão foi fechada com políticas `restrictive` (`with check (false)`) e passou a acontecer só por funções do banco (D8).
- **Migrações:** todas aditivas, com backup, teste em transação desfeita e reversão.
- **Fluxo do corretor:** escolhas em botões em todas as telas novas (categoria, conta, forma de recebimento, motivo de estorno, isenção, reabertura, taxa de administração, dias do repasse, vencimento, "É este / Criar lançamento / Ignorar"). Campo livre só para valor e descrição.

O que passou a existir (ERP → abas):

1. **Extrato** (livro-razão): saldo por conta, lançamentos do mês, lançamento manual, estorno com motivo. Conta principal em toda imobiliária + outras contas (D7).
2. **Cobranças**: o contrato de locação gera as cobranças do mês; job diário `bid-cobrancas` (06:00 de SP) gera as próximas, marca atraso e avisa. Recebido / Isentar / Desfazer; multa 2% + juros 1% a.m. (D2); lembrete pelo WhatsApp; portal do inquilino.
3. **Repasses**: o recebimento separa aluguel do proprietário, taxa de administração (10%, D1) e encargos; o repasse fica previsto para 5 dias depois (D3), com as despesas do proprietário descontadas; portal e extrato do proprietário por link.
4. **A pagar e receber**: contas da imobiliária com recorrência mensal, parcelas de venda, comissões a pagar. Pagar a comissão lança a entrada do lado da imobiliária e a saída de cada corretor (D4).
5. **Conferir banco**: extrato OFX lido no servidor e descartado; cada movimento sugere o que paga ou recebe (mesmo valor, até 3 dias) (D6).
6. **Fechamento**: fecha o mês com os saldos de cada conta (dono ou financeiro), trava o razão daquele mês para todos, reabre só o dono com motivo (D5); relatório do mês, fluxo de 6 meses, inadimplência e CSV para o Excel.

---

## 2. Etapas e entregas

| Etapa | Entrega | Migração | Commits |
|---|---|---|---|
| 1 | Livro-razão, contas, Extrato lendo o razão | 0030, 0030b | `9c2a39a`, `2658585`, `aecb457` |
| 2 | Cobrança automática de aluguel, encargos, portal do inquilino | 0031 | `99bc714`, `99beec1`, `48431e7`, `390b2f6` |
| 3 | Repasse ao proprietário, despesas, portal do proprietário | 0032 | `2e5a632`, `210e814` |
| 4 | A pagar e receber, comissão paga no razão, parcelas de venda | 0033 | `c600084`, `e0587c9`, `35e7bb3`, `42fa4ab`, `cd0ca91` |
| 5 | Fechamento do mês com trava, relatórios e CSV | 0034, 0034b | `a8bb573`, `74018d6`, `ec0c664` |
| 6 | Conferência com o extrato do banco (OFX) + evento `mes.fechado` | 0035 | `ad1314a`, `d9d9d66` |
| 7 | Isolamento com as tabelas financeiras, documentos e este relatório | — | este commit |

---

## 3. Banco de dados

**Migrações aplicadas:** 0030, 0030b, 0031, 0032, 0033, 0034, 0034b e 0035, todas aditivas, cada uma com backup lógico local em `BD/backups/antes-00xx-*.json`, teste em transação desfeita antes de aplicar (e repetido depois) e script de reversão em `supabase/reversao/` (as que já movem dinheiro recusam reverter se houver registro financeiro ligado).

**Tabelas novas:** `contas_financeiras`, `despesas_proprietario`, `fechamentos`, `conciliacoes`. **Reaproveitadas** com colunas novas: `lancamentos` (status, conta, vencimento, realização, competência, estorno, origem), `contrato_parcelas` (encargos, forma, isenção, parcela de venda), `repasses`, `contratos` (taxa de administração, dias do repasse, parâmetros da cobrança).

**Funções de ação** (`security definer`, papel conferido por `privado.org_financeira`): `lancamento_criar/realizar/cancelar/estornar/cancelar_proximos`, `conta_salvar`, `cobranca_receber/isentar/desfazer`, `repasse_realizar/desfazer`, `despesa_proprietario_lancar/cancelar`, `comissao_pagar/desfazer_pagamento`, `parcela_venda_receber/desfazer`, `mes_fechar/reabrir`, `conciliacao_sugestoes/resolver/desfazer`. **Relatórios:** `financeiro_contas`, `financeiro_resumo`, `financeiro_fluxo`, `financeiro_inadimplencia`.

**Travas no banco:** lançamento realizado nunca é apagado nem editado (estorno por lançamento inverso); mês fechado trava o razão e o saldo inicial das contas por gatilho, para todos (inclusive jobs); cada origem lança uma vez só; linha do extrato do banco é conferida uma vez só (conta + FITID).

**Agendador:** job `bid-cobrancas` (pg_cron, 09:00 UTC).

**Eventos novos, todos com consumidor:** `cobranca.vencendo`, `cobranca.atrasada`, `pagamento.recebido`, `repasse.realizado` → `notificar_cobranca`; `comissao.paga` → `notificar_comissao_paga`; `mes.fechado` → `notificar_mes_fechado`.

---

## 4. Testes

| Tipo | Resultado |
|---|---|
| Vitest | **200 testes** passando (eram 153 no fim da Fase 3): razão, cobranças/encargos, repasses, a pagar e receber, fechamento/CSV, leitor OFX |
| Banco, em transação desfeita | razão 33/33 · cobrança 33/33 · repasse 33/33 · contas, comissão paga e venda 28/28 · fechamento e relatórios 31/31 · conciliação 28/28 |
| Isolamento entre organizações | `supabase/tests/isolamento_organizacoes.sql` agora cobre **23 tabelas** (+ `contas_financeiras`, `despesas_proprietario`, `fechamentos`, `conciliacoes`) e dois cenários novos. Rodado em 05/12: **0 vazamentos**. Cenário (6), financeiro de todos os donos × outras organizações **sem exceção de parceria**: lançamentos 0 de 36, contas 0 de 8, cobranças 0 de 4, repasses 0 de 1, despesas 0 de 1, fechamentos 0 de 1, conciliações 0 de 4. Cenário (7), corretor e assistente da **própria** organização: 0 lançamentos de 36, 0 contas de 2, 0 fechamentos de 1, 0 conciliações de 4 (controle: a dona lê 36/2/1/4). Tabelas só da plataforma bloqueadas ou lidas como 0 |
| Navegador (produção, conta nova "CORRETOR TESTE BID" como dona) | Extrato (lançar, estornar, contas, saldo inicial); cobrança de ponta a ponta (gerar, receber com encargos, desfazer, isentar, WhatsApp, portal do inquilino); repasse (separação, despesa descontada, repassado, portal do proprietário); comissão paga no razão e desfeita; parcela de venda recebida; fechamento (fechar, recusas, reabrir com motivo, relatório = Extrato = CSV); conferência com OFX de exemplo (conta prevista, já no caixa, criar, ignorar/desfazer, reenvio) |
| Build, tipos e lint | Sem erros |

---

## 5. Desvios do plano (documentados)

- **Índice antigo `lancamentos_origem_uniq`** (Etapa 2): anterior à reconstrução, não ignora estornados. Em vez de apagá-lo (precisa de autorização, RSK-85), estornos e cancelamentos marcam a origem com sufixo `:estornado:<id>` / `:cancelado:<id>`.
- **`repasses.valor_liquido` é coluna calculada antiga** (Etapa 3): os encargos entram somados em `valor_aluguel` para irem ao proprietário (RSK-95).
- **Relatórios em `security definer`** (Etapa 5; o plano dizia `security invoker`), com a conferência de papel por dentro (RSK-109).
- **Trava pelo mês do caixa** (`realizado_em`), não pela competência (RSK-106).
- **0034b** (Etapa 5): o saldo do fechamento somava conta que só começa depois do fim do mês (RSK-108).
- **Evento `mes.fechado`** previsto na Etapa 5 entrou na Etapa 6 (RSK-114).
- **Pagar comissão** passou a ser só do dono e do financeiro (antes o gestor também marcava como paga), porque agora lança no caixa (RSK-100).

---

## 6. Pendências e riscos

Tudo está no inventário [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) (RSK-79..116, NAV-34..48). Os principais:

- **Testes com equipe** (financeiro, gestor e corretor numa mesma imobiliária) no navegador: NAV-34/36/39/42/45. Testados só em transação.
- **Celular (375 px)** nas telas do ERP: NAV-35/37/41/44/46.
- **Extratos OFX reais** de cada banco (NAV-47) e "É este" em aluguel em aberto/repasse pendente no navegador (NAV-48).
- **Avisos do job das 06:00** ("vence em 3 dias", "em atraso") vistos no sino (NAV-38).
- **Sem retroativo:** recebimentos e comissões pagas antes da fase não estão no razão (RSK-94/101).
- **Contrato ainda grava direto do navegador** (formulário antigo, RSK-91); reajuste não é automático (RSK-88).
- **Tipos do banco** (`shared/supabase/database.types.ts`) não foram regenerados desde a Etapa 1 (RSK-116): nenhum código importa o arquivo hoje, mas o padrão pede regenerar.
- **Índice legado `lancamentos_origem_uniq`**: apagar precisa de autorização (RSK-85).
- **Dados de teste** RSK-78, 80, 93, 99, 105, 110 e 115: apagar com a confirmação do usuário.
- **Não contratados (precisam de decisão):** boleto/PIX gerado pelo BID, integração bancária por API, nota fiscal.
- **Fim do projeto:** trocar credenciais expostas e as senhas das contas de teste, 2FA na Vercel, proteção de senha vazada, virada do domínio.

---

## 7. Próximo passo sugerido

1. Rodar os testes com equipe e no celular (NAV-34..48) e conferir um extrato OFX real do banco da imobiliária.
2. Apagar os dados de teste (com a confirmação do usuário) e decidir sobre o índice `lancamentos_origem_uniq`.
3. **Fase 5 — Intelligence:** gateway único de IA (descrição de anúncio, que pode ser antecipada), relatórios de demanda e previsão de caixa usando o razão.
