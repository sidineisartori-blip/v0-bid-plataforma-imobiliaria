# BID — Plano técnico da Fase 4 (ERP financeiro)

> Status: **aprovado em 2026-12-04** com as recomendações D1–D8.
> Base: [ARCHITECTURE §7](ARCHITECTURE.md#7-roadmap) (Fase 4: livro-razão, contas a pagar e receber, repasses automáticos, conciliação, relatórios), [FASE-3-RELATORIO](FASE-3-RELATORIO.md) §6–7 e o inventário [FINAL-RELEASE-READINESS](FINAL-RELEASE-READINESS.md) (RSK-74).
> Mesmo protocolo das Fases 1 a 3: cada etapa com backup lógico, migração aditiva testada em transação desfeita, script de reversão, relatório e **sua aprovação antes da próxima**.
> Princípio de produto: fluxo simples, com **escolhas padronizadas** em vez de campos editáveis ([DEVELOPMENT-STANDARDS §0](DEVELOPMENT-STANDARDS.md)).

---

## 0. Resumo em uma página

**Objetivo:** a imobiliária controla o dinheiro no BID. O aluguel vira cobrança sozinho todo mês; quando o inquilino paga, o sistema calcula multa e juros, separa a taxa de administração e prepara o repasse ao proprietário. Comissões pagas, despesas do escritório e contas a receber entram no mesmo **livro-razão**. No fim do mês, o financeiro fecha o mês e vê o resultado.

**Situação de hoje (04/12):**
- **As telas existem, mas o motor não.**
  - ERP → Cobranças lista `contrato_parcelas`, mas **nada gera a cobrança do aluguel**. Só o plano de pagamento de venda (`/api/erp/contratos/[id]/plano-venda`) cria parcelas.
  - ERP → Repasses lista `repasses`, mas **nada cria o repasse**. A tela só marca "realizado".
  - ERP → Extrato é montado na página a partir de cobranças pagas e repasses realizados. Não é um livro-razão: não há despesas, saldo inicial nem trava.
- **Tabelas vazias:**
  - `lancamentos` (0 linhas, nunca usada);
  - `contrato_parcelas` (0);
  - `repasses` (0);
  - 2 contratos, sendo 1 ativo.

  O risco de migração é baixo.
- **Gravação direta pela tela:** "Confirmar recebimento" e "Repasse realizado" fazem `update` direto do navegador. Não há regra de papel, cálculo nem histórico.
- **Faltam dados no contrato:** a taxa de administração não existe em `contratos` (só em `repasses`). Também não há regra de multa e juros, nem dia de repasse.
- **Já existe e será reutilizado:**
  - `lib/financeiro/encargos.ts` (multa e juros, testado);
  - `lib/financeiro/amortizacao.ts` (plano de venda);
  - índices do BCB e job `bid-indices` (reajuste);
  - portal do inquilino e do proprietário (`portal_token`);
  - `lib/exportCsv.ts`.
- **Comissão paga** (Fase 3) só registra o status (RSK-74). Não vira entrada nem saída de dinheiro.

**O que muda:**
1. **Livro-razão único** (`lancamentos`): toda entrada e saída, prevista ou realizada, com categoria em lista fixa. Nada é apagado: corrige-se com estorno.
2. **Cobrança de aluguel automática:** um job diário gera a cobrança do mês seguinte de cada locação ativa e marca as atrasadas.
3. **Recebimento com encargos:** o botão "Recebido" calcula multa e juros pelo atraso, lança a entrada e cria o repasse previsto.
4. **Repasse automático ao proprietário:** valor = aluguel − taxa de administração − despesas do proprietário no mês. "Repassado" lança a saída.
5. **Contas a pagar e receber** do escritório, com categorias e recorrência em botões.
6. **Comissão paga no razão:** entra o honorário do lado da imobiliária e sai a parte de cada corretor.
7. **Fechamento do mês** com trava, e relatórios: resultado do mês, fluxo previsto × realizado, inadimplência, exportação CSV.
8. **Conciliação bancária por arquivo OFX** (opcional, D6).

**O que não muda:**
- matching;
- cálculo e distribuição das comissões (a Fase 4 só **lê** a comissão paga);
- login;
- políticas RLS existentes (apertos só com `restrictive` ou gatilhos);
- portal do inquilino (ganha a lista de cobranças, só leitura).

**Fora desta fase** (serviço pago ou contratação, cada um com decisão sua à parte):
- boleto e PIX automático (Mercado Pago, Asaas etc.);
- API bancária (Open Finance);
- emissão de nota fiscal.

O recebimento continua sendo marcado pelo financeiro. O lembrete ao inquilino sai pelo WhatsApp com a mensagem pronta (`wa.me`), como a Autorização de Venda.

---

## 1. Modelo de dados (migrações 0030–0034, todas aditivas)

### 1.1 Livro-razão (0030)

- **`contas_financeiras`** (nova): `org_id`, `nome`, `tipo` (`banco`, `caixa`), `saldo_inicial`, `saldo_inicial_em`, `ativa`.
  - Toda organização nasce com uma **"Conta principal"** (D7).
- **`lancamentos`** (existente, só colunas novas):
  - `conta_id`;
  - `status`: `previsto`, `realizado`, `cancelado`;
  - `vencimento` e `realizado_em`;
  - `categoria` em lista fixa (§3), com check;
  - `pessoa_id` (contraparte);
  - `negociacao_id`, `comissao_id`, `parcela_id`, `repasse_id`;
  - `estorno_de` (lançamento corrigido);
  - `criado_por`;
  - `competencia` (mês).

  Regras:
  - chave única `(origem_tabela, origem_id, papel)` para que gerar duas vezes não duplique;
  - check "realizado tem data".
- **Gravação só por função** (`security definer`, papel conferido no banco, padrão da Fase 3):
  - `public.lancamento_criar`, `public.lancamento_realizar`, `public.lancamento_estornar`;
  - quem grava: dono e financeiro; gestor lê; corretor não vê o razão da imobiliária.
- **Saldo por conta:** função `public.saldo_contas(ate date)` `security invoker`.

### 1.2 Cobrança de aluguel (0031)

- **`contratos`** ganha:
  - `taxa_administracao_pct` (D1);
  - `multa_pct` e `juros_mes_pct` (D2);
  - `repasse_dias` (D3);
  - `primeiro_vencimento`.
- **`privado.gerar_cobrancas(ate date)`:** para cada locação `ativo`, cria a cobrança (`contrato_parcelas`, tipo `aluguel`) de cada mês até `ate`.
  - Valor: o aluguel do contrato, já com o reajuste aplicado.
  - Vencimento: o `dia_vencimento` do contrato.
  - Cada cobrança cria o lançamento `previsto` de entrada.
  - Chave única `(contrato_id, competencia, tipo)`.
- **Job `bid-cobrancas`** (pg_cron, diário):
  - gera as cobranças até 35 dias à frente;
  - marca `atrasado` o que venceu e não foi pago.
- **`public.cobranca_receber(id, data, forma, valor_recebido)`:**
  - calcula multa e juros com as regras de `encargos.ts` (portadas para SQL, com teste dos dois lados);
  - realiza o lançamento (aluguel + encargos);
  - cria o **repasse previsto** (§1.3);
  - publica `pagamento.recebido`.
  - Se o valor recebido for menor que o devido, a diferença vira saldo em aberto, com aviso.
- **`public.cobranca_isentar(id, motivo)`:** motivos em botões (acordo, carência, erro).

### 1.3 Repasse ao proprietário (0032)

- **Ao receber o aluguel:** repasse previsto = aluguel − taxa de administração − despesas do proprietário do mês. Os encargos ficam com quem a regra disser (D2).
  - A **taxa de administração** vira uma receita da imobiliária no razão (`receita_administracao`).
  - O repasse gera um lançamento `previsto` de saída, com vencimento na data de recebimento + `repasse_dias`.
- **Despesas do proprietário:** `public.despesa_proprietario(contrato, categoria, valor, competencia)`. Exemplos: IPTU, condomínio, manutenção (com link opcional ao chamado).
  - Se o repasse do mês ainda não saiu, entra como desconto nele.
  - Se já saiu, entra como desconto no próximo.
- **`public.repasse_realizar(id, data)`:** realiza a saída e publica `repasse.realizado`. O proprietário vê no portal.
- A tela antiga deixa de gravar direto. Um gatilho `restrictive` impede mudar o status financeiro fora das funções (D8).

### 1.4 Contas a pagar e receber e comissões (0033)

- **Lançamento manual** (`lancamento_criar`):
  - categoria em botões;
  - valor;
  - vencimento em botões ("Hoje", "Dia 5", "Dia 10", "Escolher");
  - **recorrência** em botões ("Só esta vez", "Todo mês"; "Todo mês" gera os próximos 12 previstos).
- **Comissão paga → razão** (D4): ao "Marcar como paga" (agora com a data em botões, "Hoje" / "Escolher"):
  - entrada do **honorário do lado da imobiliária** (`valor_lado`), categoria `honorarios_venda`;
  - saída da parte de **cada corretor** (`comissoes_partes`), categoria `comissao_corretor`;
  - a parte "Imobiliária" fica como resultado.
  - Reabrir ou cancelar a comissão estorna os lançamentos.
- **Plano de venda** (parcelas existentes): ao receber, entra no razão como `honorarios_venda` ou `parcela_venda`, conforme o tipo do contrato.

### 1.5 Fechamento do mês e relatórios (0034)

- **`fechamentos`** (nova): `org_id`, `competencia`, `fechado_por`, `fechado_em`, `saldos` (jsonb por conta), `reaberto_em`, `reaberto_por`.
  - `public.mes_fechar(competencia)`: dono e financeiro.
  - `public.mes_reabrir(competencia, motivo)`: só o dono (D5).
  - Mês fechado: o gatilho recusa criar, alterar ou estornar lançamentos com aquela competência. A correção vai para o mês aberto, com estorno.
- **Relatórios** (`security invoker`, padrão de `painel_equipe`):
  - `public.financeiro_resumo(mes)`: receitas e despesas por categoria, resultado, saldo das contas;
  - `public.financeiro_fluxo(meses)`: previsto × realizado;
  - `public.financeiro_inadimplencia()`: cobranças atrasadas por contrato, com dias e encargos.

### 1.6 Conciliação OFX (sem migração nova ou 0035, se D6 = sim)

- Upload do arquivo OFX do banco, lido no servidor: só leitura do arquivo, sem guardar credencial bancária.
- Cada linha do extrato é casada com um lançamento previsto do mesmo valor e data próxima (±3 dias).
- O financeiro confirma em botões: "É este", "Criar lançamento", "Ignorar".

---

## 2. Eventos

| Evento | Publicado por | Consumidor |
|---|---|---|
| `cobranca.vencendo` (3 dias antes) / `cobranca.atrasada` | job `bid-cobrancas` | aviso ao corretor do contrato e ao financeiro, com botão "Lembrar inquilino pelo WhatsApp" |
| `pagamento.recebido` | `cobranca_receber` | aviso ao corretor; no portal do proprietário aparece "aluguel recebido, repasse previsto para DD/MM" |
| `repasse.realizado` | `repasse_realizar` | aviso ao corretor; portal do proprietário atualizado |
| `comissao.paga` (novo, na 0033) | comissões | lança no razão (consumidor idempotente; a função também lança na hora) |
| `mes.fechado` | `mes_fechar` | aviso ao dono |

---

## 3. Telas (todas com escolhas padronizadas)

- **ERP → Cobranças:**
  - mês em botões (já existe);
  - "Recebido" abre a confirmação com o cálculo pronto: aluguel + multa + juros = total, data em botões ("Hoje", "Ontem", "Escolher") e forma em botões (PIX, Boleto, Transferência, Dinheiro);
  - "Lembrar pelo WhatsApp" monta a mensagem com valor e vencimento;
  - "Isentar" com motivos em botões.
- **ERP → Repasses:** valor já calculado (aluguel − taxa − despesas, com o detalhe), "Repassado" com a data em botões, e "+ Despesa do proprietário" com a categoria em botões.
- **ERP → Contas (nova aba, no lugar de Extrato):**
  - "A pagar" e "A receber" do mês;
  - "+ Lançamento" com categoria, valor, vencimento e recorrência em botões;
  - "Pago/Recebido" em um toque.
- **ERP → Extrato:** passa a ler o razão. Mostra saldo por conta, entradas e saídas realizadas e estornos marcados.
- **ERP → Fechamento (nova aba):** resultado do mês (receitas e despesas por categoria), previsto × realizado, inadimplência, "Fechar mês" e "Exportar CSV".
- **Contrato (ModalContrato):**
  - taxa de administração em botões (6%, 8%, **10%**, 12%, Outro);
  - multa e juros: "Padrão (2% + 1% ao mês)" ou "Personalizar";
  - repasse: "No dia do recebimento", "**5 dias depois**", "10 dias depois".
- **Portal do inquilino:** cobranças do contrato (aberta, paga, atrasada) com o valor do dia. **Portal do proprietário:** repasses e despesas.
- **ERP → Comissões:** "Marcar como paga" pede a data em botões.

**Categorias (lista fixa, com "Outro"):**
- *Entradas:* aluguel recebido, taxa de administração, honorários de venda, honorários de locação, multa e juros, outra receita.
- *Saídas:* repasse ao proprietário, comissão de corretor, aluguel do escritório, marketing e portais, salários e pró-labore, impostos e taxas, mensalidade BID, tarifas bancárias, despesa do proprietário (descontada), outra despesa.

---

## 4. Etapas de execução

| Etapa | Conteúdo | Migração | Validação para seguir |
|---|---|---|---|
| 1 | Livro-razão + "Conta principal" + funções lançar/realizar/estornar + Extrato lendo o razão | 0030 | Em transação: lançar, realizar, estornar; financeiro grava, gestor lê, corretor não vê; outra org não vê; saldo confere |
| 2 | Cobrança de aluguel automática + recebimento com encargos + atraso + lembrete WhatsApp + portal do inquilino | 0031 | Contrato de teste gera os meses certos sem duplicar; multa e juros iguais a `encargos.ts`; atraso marcado pelo job |
| 3 | Repasse automático + despesas do proprietário + taxa de administração como receita + portal do proprietário | 0032 | Aluguel 2.000, taxa 10%, despesa 150 → repasse 1.650 e receita 200; despesa depois do repasse cai no mês seguinte |
| 4 | Contas a pagar e receber + recorrência + comissão paga no razão + parcelas de venda | 0033 | Comissão 60/40 da Fase 3 paga → entrada do lado e saídas das partes; reabrir estorna; "Todo mês" gera 12 previstos |
| 5 | Fechamento do mês + relatórios + CSV | 0034 | Mês fechado recusa lançamento; reabrir só o dono; relatório bate com o razão |
| 6 | Conciliação OFX (se D6 = sim) | 0035 | Arquivo OFX de exemplo casa os lançamentos previstos — **Aprovada em 05/12** |
| 7 | Documentos (ARCHITECTURE, DATA-DOMAIN-MAP, DEVELOPMENT-STANDARDS) + isolamento com as tabelas novas + relatório da fase | — | Sua revisão |

---

## 5. Testes

- **Vitest:**
  - geração dos meses (dia 31 em fevereiro, início no meio do mês, fim do contrato);
  - encargos (já testados; teste novo compara o SQL com o TS);
  - rateio do repasse em centavos;
  - recorrência;
  - montagem dos relatórios;
  - mensagem do lembrete.
- **Banco:**
  - um teste em transação desfeita por migração;
  - `isolamento_organizacoes.sql` ganha `lancamentos`, `contas_financeiras`, `fechamentos`, `contrato_parcelas` e `repasses` (os dois últimos já estão lá).
- **Navegador:**
  - contrato de locação **[TESTE BID]** do João: gerar cobrança, receber com atraso, repassar, lançar despesa, fechar o mês;
  - com a conta nova como **Financeiro** na equipe do João: grava, enquanto o corretor só lê o dele (NAV-32 junto).
  - Os dados de teste entram no RSK-78 para apagar no fim.

---

## 6. Decisões (preciso da sua escolha)

| # | Pergunta | Recomendação |
|---|---|---|
| D1 | **Taxa de administração** padrão do contrato de locação | **10%**, com botões 6/8/10/12% e "Outro" no contrato |
| D2 | **Multa e juros** de atraso: padrão de mercado **2% de multa + 1% ao mês pro rata**? E os encargos ficam com **quem** (imobiliária ou proprietário)? | **2% + 1% ao mês**, "Personalizar" no contrato; encargos **vão para o proprietário** no repasse (prática mais comum). Alternativa: ficam com a imobiliária |
| D3 | **Quando repassar** ao proprietário | **5 dias após o recebimento**, com botões no contrato. Nunca antes de o aluguel entrar |
| D4 | **Comissão paga entra no razão** (entrada do honorário + saída para cada corretor)? | **Sim**, com a data em botões ao marcar paga |
| D5 | **Fechamento do mês com trava** (mês fechado não muda; correção por estorno no mês aberto) | **Sim**; fecha dono ou financeiro, reabre só o dono, com motivo |
| D6 | **Conciliação por arquivo OFX** nesta fase? | **Sim, como etapa 6** (sem custo, sem credencial bancária). API bancária e boleto/PIX automáticos ficam para quando você decidir contratar |
| D7 | **Contas financeiras:** só "Conta principal" ou várias (banco, caixa)? | **"Conta principal" automática + "Adicionar conta"** para quem quiser separar |
| D8 | **Gravação direta** antiga ("Confirmar recebimento" e "Repasse realizado" pelo navegador): bloquear com gatilho e passar tudo pelas funções? | **Sim** (as tabelas estão vazias; nada antigo quebra) |

---

## 7. Riscos

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Erro de centavos ou de arredondamento | Média | Alto | Cálculo em centavos inteiros; check de soma no banco; testes TS × SQL |
| Cobrança duplicada pelo job | Baixa | Alto | Chave única por contrato, mês e tipo; função idempotente; teste rodando duas vezes |
| Repasse antes do recebimento | Baixa | Alto | Repasse só nasce do recebimento; função recusa realizar repasse de cobrança não recebida |
| Corrigir mês fechado | Média | Médio | Estorno no mês aberto; reabertura só pelo dono, com motivo e registro |
| Vazar finanças para outro papel ou outra organização | Baixa | Alto | Leitura do razão só dono, gestor e financeiro; cenário próprio no teste de isolamento |
| Expectativa de boleto e PIX automáticos | Média | Médio | Deixar claro na tela ("marque quando receber"); integração paga é decisão à parte |
| Reajuste anual muda o valor no meio do ano | Média | Médio | A cobrança usa o valor reajustado vigente na competência; cobrança já gerada não muda sozinha |
| OFX de bancos diferentes | Média | Baixo | Testar com arquivos de exemplo dos bancos mais comuns; linha não reconhecida fica para revisão |

---

## 8. Registro de execução

| Etapa | Migração | Observações |
|---|---|---|
| — | — | Plano escrito e **aprovado em 04/12** (D1–D8 conforme a recomendação) |
| 1 | 0030, 0030b | Livro-razão: `contas_financeiras` ("Conta principal" em todas as 7 orgs), `lancamentos` com status/conta/estorno/categoria fixa, gravação só por função (D8), leitura só dono/gestor/financeiro. 0030b: conta com saldo 0 conta desde 2000-01-01 e data anterior ao saldo inicial é recusada (achado na revisão: "Ontem" sumiria do saldo). Teste em transação 33/33. API `/api/financeiro/{extrato,lancamentos,contas}`, ERP → Extrato lendo o razão ("+ Lançamento", "Estornar" com motivo, "+ Adicionar conta"). Vitest 163/163. Navegador (dono): lançar, ontem, estornar, conta Caixa e filtro conferidos. **Aprovada em 04/12** |
| 2 | 0031 | Cobrança de aluguel: parâmetros da locação (taxa 10%, multa 2% + juros 1% a.m., repasse 5 dias, primeiro vencimento), geração do mês atual em diante com previsto no razão, gatilho no contrato (ativar gera, mudar aluguel atualiza, encerrar isenta), job `bid-cobrancas` (atraso e avisos), `cobranca_receber/isentar/desfazer`, aluguel só por função (D8), estorno pelo Extrato só para lançamento manual. Índice antigo `lancamentos_origem_uniq` exigiu contorno (RSK-85). Teste em transação 33/33. API `/api/financeiro/cobrancas`, ERP → Cobranças, contrato com opções em botões, portal do inquilino, avisos. Vitest 174/174. Navegador (dono): criar locação → 2 cobranças, receber com multa/juros, desfazer, receber com desconto, isentar, portal, Extrato. **Aprovada em 04/12** |
| 3 | 0032 | Repasse ao proprietário: o recebimento separa aluguel do proprietário, taxa de administração (receita) e multa/juros (do proprietário, D2) e cria o repasse pendente (recebimento + prazo do contrato, D3) com previsto no razão. Despesas do proprietário (IPTU, condomínio, manutenção, seguro, outra) pagas pela imobiliária e descontadas sozinhas no repasse pendente ou no próximo (nunca deixam repasse negativo). `repasse_realizar` (nunca antes do recebimento nem no futuro), `repasse_desfazer`, `despesa_proprietario_lancar/cancelar`; desfazer recebimento recusa se o repasse já saiu. Repasses e despesas só por função (D8); realizar/cancelar do Extrato só para manual (achado da Etapa 2). `valor_liquido` é coluna calculada antiga: encargos somados ao `valor_aluguel` (RSK-95). Teste em transação 33/33 (exemplo do plano 2.000 − 200 − 150 = 1.650). API `/api/financeiro/{repasses,despesas}`, ERP → Repasses reescrito, portal do proprietário `/portal/proprietario/extrato/[token]`, aviso `repasse.realizado`. Vitest 181/181. Navegador (dono): despesa esperando, receber 2.042 → repasse 1.732, repassar, bloqueio do desfazer, portal, Extrato, sino. **Aprovada em 04/12** |
| 4 | 0033 | Comissão paga no razão (D4): `comissao_pagar(id, data)` lança a entrada do lado da imobiliária (honorários de venda ou locação pelo anúncio) e a saída de cada corretor com parte; a parte "Imobiliária" fica como resultado. `comissao_desfazer_pagamento` estorna e volta para Conferida; `comissao_marcar_paga` antiga chama a nova. Pagar/desfazer só dono e financeiro (RSK-100). Parcelas de venda: `parcela_venda_receber/desfazer` (entrada no razão), parcela paga só por função. Contas: "Todo mês" já gerava 12 previstos (0030); novo `lancamento_cancelar_proximos`. Corretor que saiu: lançamento com quem registrou (RSK-104). Teste em transação 28/28. Telas: comissão com data em botões e "Desfazer pagamento"; nova aba ERP → **A pagar e receber** (mês + atrasados, Pago/Recebido, "Só esta" / "Esta e as próximas", parcelas de venda, "+ Conta" com Dia 5 / Dia 10 / Todo mês). Avisos `comissao.paga` e "Parcela recebida". Vitest 186/186. Navegador (dono): conferir → pagar → desfazer → pagar, receber parcela, série mensal e cancelamento, Extrato e sino. Achados corrigidos: data do pagamento recusada (validação), ponto duplo na data, acento em "Honorários" e ordem do saldo no mesmo instante. **Aprovada em 05/12** |
| 5 | 0034, 0034b | Fechamento: tabela `fechamentos` (saldos das contas no fim do mês + histórico), `mes_fechar` (dono/financeiro, só mês terminado) e `mes_reabrir` (só dono, motivo em botões). Trava em gatilho no razão para todos (inclusive service role): lançamento realizado no mês fechado não nasce, não muda e não some; só a marca do estorno passa — **pelo mês do caixa** (`realizado_em`), não pela competência (RSK-106). Saldo inicial da conta também travado. Relatórios `financeiro_resumo/fluxo/inadimplencia` em `security definer` com a conferência de papel por dentro (RSK-109). 0034b: conta que começa depois do fim do mês fica fora dos saldos (RSK-108). Teste em transação 31/31. API `/api/financeiro/{fechamento,csv}`, nova aba ERP → **Fechamento** (receitas/despesas/resultado, categorias, fluxo de 6 meses, inadimplência com encargos, histórico, "Baixar CSV" para o Excel). Vitest 193/193. Navegador (dono): fechar, recusas, reabrir, relatório = Extrato = CSV. **Aprovada em 05/12** |
| 6 | 0035 | Conciliação OFX (D6): tabela `conciliacoes` (só a marca de cada linha conferida: conta, FITID, data, valor, situação casado/criado/ignorado, o que casou e o lançamento; o arquivo não é guardado), `conciliacao_sugestoes` (mesmo valor, ±3 dias: conta prevista, aluguel em aberto pelo valor puro ou com multa e juros na data, parcela de venda, repasse pendente, ou o que já está no caixa), `conciliacao_resolver` ("É este" dá a baixa pela função de cada origem; "Criar lançamento" com categoria em botões; "Ignorar") e `conciliacao_desfazer`. Mesma linha não é conferida duas vezes (único por conta + FITID). Também o evento `mes.fechado` que faltou na Etapa 5 (avisa os outros donos). Leitor OFX 1.x/2.x no servidor (`modules/financeiro/regras/ofx.ts`, 2 MB, 3000 linhas). Teste em transação 28/28; Vitest 200/200. Nova aba ERP → **Conferir banco**. Navegador (dona): arquivo de exemplo com 5 movimentos casou a conta prevista e os 2 já no caixa, criou a tarifa, ignorou e desfez; reenvio mostra tudo conferido. **Aprovada em 05/12** |
| 7 | — | Isolamento: `isolamento_organizacoes.sql` com 23 tabelas (+ `contas_financeiras`, `despesas_proprietario`, `fechamentos`, `conciliacoes`), cenário (6) financeiro de todos os donos × outras orgs sem exceção de parceria e cenário (7) corretor/assistente da própria org sem leitura do financeiro: 0 vazamentos. ARCHITECTURE, DATA-DOMAIN-MAP e DEVELOPMENT-STANDARDS atualizados; [FASE-4-RELATORIO.md](FASE-4-RELATORIO.md). Tipos do banco não regenerados (RSK-116). **Fase 4 aprovada em 05/12** |
