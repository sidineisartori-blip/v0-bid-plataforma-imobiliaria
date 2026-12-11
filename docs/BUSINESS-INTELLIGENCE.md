# BID — Business Intelligence (BI)

> Status: **PLANEJAMENTO APROVADO em 2026-12-11** (implementação a partir da Fase 7, após o lançamento). Parte de [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md).
> Sem ferramenta externa de BI: tudo dentro da BID, com os mesmos dados e permissões.

## 1. Ponto de partida

| Já existe | Onde | Problema |
|---|---|---|
| Relatórios do corretor (visão geral, portfólio, matches, desempenho, equipe) | `/relatorios` | Cálculo dentro da tela |
| Relatórios master (MRR, funil, oferta x demanda) | `/admin/relatorios` | Cálculo dentro da tela |
| Indicadores do ERP | `components/erp/ERPClient.tsx` | **Usa campos antigos** (N-18: "Comissão pendente" ignora `comissoes`; "Receita do mês" soma aluguel contratado, não recebido) |
| Mapa de demanda, preço de mercado | `/demanda`, `modules/intelligence` | Ok; metodologia a documentar |

Conclusão: o primeiro passo é **uma camada de métricas** (`modules/analytics`) que todas as telas usem.

## 2. Catálogo de métricas (fonte única)

Cada métrica tem: código, nome, definição em português, fórmula, tabela/categoria de origem, regra de data
(competência x realização), escopo de permissão e teste. Exemplos da v1:

| Código | Métrica | Fórmula (fonte) | Data |
|---|---|---|---|
| `fin.receita_propria` | Receita própria | soma `lancamentos` entrada, realizado, categorias marcadas como próprias (taxa, comissão…) | `realizado_em` |
| `fin.valores_terceiros` | Valores de terceiros recebidos | soma `aluguel_recebido` | `realizado_em` |
| `fin.repasses_realizados` | Repassado a proprietários | soma `repasse_proprietario` | `realizado_em` |
| `fin.repasses_pendentes` | A repassar | `repasses` com status pendente | `previsto_para` |
| `loc.aluguel_administrado` | Aluguel mensal administrado | soma `contratos.valor_aluguel` de locações ativas | data de referência |
| `loc.inadimplencia` | Inadimplência | parcelas vencidas não pagas / parcelas vencidas | `data_vencimento` |
| `com.comissao_prevista` | Comissão prevista | `comissoes` status prevista/conferida | data do negócio |
| `com.comissao_paga` | Comissão paga | `comissoes` paga | `paga_em` |
| `crm.leads` / `crm.conversao` | Leads e conversão | solicitações por origem → negociações fechadas | criação |
| `mkt.matches_80` | Matches ≥ 80% | `matches.score >= 80` | criação |
| `int.preco_m2_anunciado` | Preço médio anunciado por m² | imóveis ativos com área > 0; **rotulado "anunciado"** | data de referência |

Regra: **preço anunciado nunca é apresentado como preço negociado**; "valor negociado" só de propostas aceitas
ou contratos. Indicador só aparece com amostra mínima definida (ex.: ≥ 5 registros no recorte), senão mostra
"dados insuficientes".

## 3. Camada de dados

- Volume atual é pequeno (maior tabela: 196 linhas, medição de 11/12/2026): **começar com funções SQL
  `security invoker` + views**, respeitando a RLS existente — sem tabelas de resumo.
- Quando necessário (critério: consulta do painel > 300 ms ou tabela > 100 mil linhas), criar
  `bi_resumo_mensal` (org_id, competencia, metrica, dimensões, valor) atualizado **por evento**
  (`cobranca.recebida`, `fechamento.realizado`…) e por cron noturno; meses fechados ficam congelados.
- Views materializadas só para agregados **globais do admin** (não respeitam RLS por linha — nunca expor a
  usuários de organização).
- Auditoria: toda exportação registra quem, o quê, filtro e quantidade em `audit_log`.

## 4. Telas

1. **Painel executivo** (dono/gestor/financeiro): blocos Comercial, Locação, Financeiro, Equipe, Marketplace,
   Inteligência — cada número clicável abre os registros que o compõem (se o papel permitir).
2. **Relatórios personalizados**: período, comparação com período anterior, equipe/corretor, cidade/bairro, tipo,
   venda/locação, métricas, agrupamento; gráfico + tabela; exportar Excel/CSV/PDF; salvar favorito;
   programar envio (E9, por e-mail, só para membros da própria organização).
3. **Visão master** (admin): só agregados por organização, sem dados pessoais de clientes de outras orgs.

Escolhas padronizadas: períodos prontos ("este mês", "mês passado", "últimos 12 meses", "ano"), filtros em
listas — sem campos de fórmula livre para o corretor.

## 5. Permissões

Conforme a matriz de [ECOSYSTEM-INTEGRATIONS-AND-BI.md §4](ECOSYSTEM-INTEGRATIONS-AND-BI.md). A consulta roda com o
usuário logado (RLS), nunca com chave de serviço; o detalhamento reaproveita as mesmas políticas das telas de
origem. Admin master usa funções próprias que devolvem só agregados.

## 6. Modelo de dados

| Tabela | Campos |
|---|---|
| `metricas_catalogo` (código versionado no repositório; tabela só para exibição) | codigo, nome, descricao, formula_texto, origem, versao |
| `bi_relatorios_salvos` | org_id, usuario_id, nome, definicao (jsonb validado: métricas, filtros, agrupamentos), compartilhado_com_equipe |
| `bi_agendamentos` (E9) | relatorio_id, frequencia, destinatarios (membros), ultimo_envio |
| `bi_resumo_mensal` (só quando necessário) | org_id, competencia, metrica, dimensao, valor, atualizado_em |

## 7. Testes

- Cada fórmula com teste de unidade e caso de borda (estorno, isenção, adiantado, parcela parcial).
- **Teste de coerência**: total do BI = total da aba correspondente do ERP = prévia DIMOB (mesmo período).
- Isolamento: org B não vê número nenhum da org A, inclusive em exportação e detalhamento.
- Desempenho: painel executivo < 1,5 s com o volume da homologação; medir de novo a cada 10x de dados.
