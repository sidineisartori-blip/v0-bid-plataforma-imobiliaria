# BID — DIMOB: requisitos de dados e geração

> Status: **PLANEJAMENTO APROVADO em 2026-12-11** (implementação a partir da Fase 7, após o lançamento). Parte de [ECOSYSTEM-INTEGRATIONS-AND-BI.md](ECOSYSTEM-INTEGRATIONS-AND-BI.md).
> Legenda: ✅ confirmado em fonte oficial · 🟡 confirmar · ❓ não encontrado. Pesquisa feita em 2026-12-11.
> Este documento **não substitui** o leiaute oficial nem orientação contábil.

## 1. O que a pesquisa confirmou

Fontes: https://www.gov.br/pt-br/servicos/declarar-atividades-imobiliarias ·
https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/declaracoes-e-demonstrativos/dimob/informacoes-gerais ·
https://www.gov.br/receitafederal/pt-br/assuntos/orientacao-tributaria/declaracoes-e-demonstrativos/dimob/perguntas-e-respostas ·
https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/download/pgd/dimob

- ✅ **Obrigados**: pessoas jurídicas e equiparadas que comercializam imóveis construídos/loteados/incorporados,
  que **intermedeiam aquisição, alienação ou aluguel**, que fazem sublocação, ou constituídas para construção,
  administração, locação ou alienação de patrimônio próprio/de condôminos/sócios.
- ✅ Pessoa física só entrega se equiparada a PJ por incorporação ou loteamento (FAQ) — **corretor autônomo
  que só intermedeia, em princípio, não é obrigado** 🟡 (confirmar na IN vigente com o contador).
- ✅ Sem operação imobiliária no ano → sem obrigação. Declaração da matriz abrange todos os estabelecimentos.
- ✅ **Prazo**: último dia útil de fevereiro do ano seguinte (ano-calendário 2026 → fevereiro de 2027). Em
  extinção/fusão/incorporação/cisão: último dia útil do mês seguinte ao evento.
- ✅ **Multas** (MP 2.158-35/2001, art. 57): atraso R$ 1.500/mês (PJ em geral), R$ 500/mês (início de atividade,
  imunes/isentas, Simples, lucro presumido); erro/omissão: **3% do valor das transações** (PJ, mínimo R$ 100).
- ✅ Regras de conteúdo (FAQ): contrato identificado pelo número; data da venda = data de assinatura do contrato;
  valor da venda = contratado, bruto; **aluguel informado no mês em que o locatário pagou, sem deduções**;
  **comissão informada no mês do pagamento**; vários compradores = um registro por pessoa. 🟡 (parte veio de
  resumo da FAQ; reconferir o texto literal)
- ✅ **Transmissão**: Programa Gerador (PGD, versão 2.9 encontrada) + **Receitanet**; **não há API pública**.
  Assinatura com certificado digital obrigatória desde o ano-calendário 2010, exceto optantes do Simples.
- ✅ Retificadora só se houver incorreção/omissão; declaração enviada indevidamente se cancela com retificadora
  sem valores.
- ❓ **Leiaute do arquivo de importação** (tipos de registro e campos, posições) — não acessível nas páginas
  lidas. Fica no anexo da **IN RFB 1.115/2010** (e alterações) e na ajuda do PGD. **Obter antes da E3b.**

## 2. Princípio: capturar na origem

A DIMOB do ano é consequência dos dados do dia a dia. Nada deve ser digitado no fechamento anual que deveria
ter sido registrado ao criar o contrato, receber o aluguel, repassar ou pagar comissão. O fechamento anual só
**confere e gera**.

## 3. Dados necessários por operação (a confirmar campo a campo contra o leiaute)

| Operação | Dado | Onde fica na BID (proposta) |
|---|---|---|
| Declarante | CNPJ, razão social, endereço, responsável | `org_perfil_fiscal` (E2) |
| Locação | Locador(es): nome, CPF/CNPJ | `contrato_partes` (papel `locador`) → `pessoas` |
| Locação | Locatário(s): nome, CPF/CNPJ | `contrato_partes` (papel `locatario`) → `pessoas` |
| Locação | Imóvel: endereço, CEP, município (código IBGE), UF, tipo urbano/rural 🟡 | `imoveis` (+ `codigo_ibge`, `zona`) — **imóvel obrigatório na locação ativa** |
| Locação | Número e data do contrato | `contratos` (+ `numero` legível) |
| Locação | Aluguel **pago** por mês | `contrato_parcelas.valor_pago` + `data_pagamento` / `lancamentos` (`aluguel_recebido`, `realizado_em`) |
| Locação | Comissão/taxa de administração **paga** por mês | `lancamentos` (`taxa_administracao`, `realizado_em`) |
| Locação | Imposto retido, se houver 🟡 | `lancamentos`/encargos (a definir com o leiaute) |
| Venda/intermediação | Comprador(es) e vendedor(es): nome, CPF/CNPJ | `contrato_partes` (papéis `comprador`/`vendedor`) |
| Venda | Data do contrato, valor da operação, imóvel | `contratos` (tipo venda) + `imoveis` |
| Venda | Comissão de intermediação, mês do pagamento, beneficiário | `comissoes` + `comissoes_partes` + `lancamentos` |

## 4. Lacunas atuais (auditoria do banco em 11/12/2026)

| Lacuna | Situação hoje | Correção proposta (aditiva) |
|---|---|---|
| Locador sem CPF/CNPJ | `contratos.proprietario_nome/email/phone` — **sem documento** | `contrato_partes` com `pessoa_id`; migrar dados existentes criando/ligando `pessoas` (com revisão) |
| Contrato sem imóvel | `contratos.imovel_id` opcional (o contrato [HML] da H4 foi criado sem imóvel) | Exigir imóvel para ativar locação; pendência para os existentes |
| Um único "cliente" | `contratos.pessoa_id`/`cliente_*` | `contrato_partes` aceita N locatários/compradores/vendedores com percentual |
| Pessoa sem endereço | `pessoas` não tem endereço | `pessoa_enderecos` (tipo, CEP, logradouro, número, município IBGE, UF) |
| Município sem código IBGE | `imoveis.cidade` texto | `imoveis.codigo_ibge` preenchido pelo CEP (serviço de CEP já usado no cadastro 🟡) |
| Urbano/rural | não explícito | `imoveis.zona` (lista fechada) |
| Número do contrato | só UUID | `contratos.numero` sequencial por organização |
| Organização sem dados de declarante | `organizacoes.documento` apenas | `org_perfil_fiscal` (E2) |

## 5. Modelo proposto

| Tabela | Campos |
|---|---|
| `contrato_partes` | contrato_id, org_id, pessoa_id, papel (`locador`/`locatario`/`comprador`/`vendedor`/`fiador`), percentual, principal (bool) |
| `pessoa_enderecos` | pessoa_id, org_id, tipo, cep, logradouro, numero, complemento, bairro, municipio, codigo_ibge, uf, pais |
| `dimob_declaracoes` | org_id, ano_calendario, versao_leiaute, tipo (`original`/`retificadora`), status (`em_conferencia`/`pronta`/`gerada`/`transmitida`/`retificada`), arquivo_documento_id, hash_arquivo, gerada_por/em, recibo_numero, recibo_documento_id, transmitida_em (informado pelo usuário) |
| `dimob_registros` | declaracao_id, tipo_registro (conforme leiaute), contrato_id, dados (jsonb validado pela versão), valores_mensais (jsonb jan–dez), origem_hash |
| `dimob_pendencias` | org_id, ano_calendario, contrato_id/pessoa_id/imovel_id, tipo (`cpf_ausente`/`cpf_invalido`/`imovel_ausente`/`ibge_ausente`/`divergencia_recebido_repassado`…), gravidade, resolvida_em |

## 6. Funcionalidades (E3 e E3b)

- Painel anual: escolhe o ano-calendário; mostra contratos considerados, totais mensais e **pendências**
  (com link para corrigir no cadastro de origem — sem digitar dado na DIMOB).
- Validações: dígito verificador de CPF/CNPJ, imóvel e endereço completos, contrato com partes, mês pago x mês de
  competência, **conciliação**: contratado x recebido x repassado x taxa x comissão por contrato e mês.
- Prévia por contrato e por pessoa; exportação da prévia (CSV) para o contador.
- E3b: arquivo no leiaute oficial **da versão do ano**, histórico de gerações, retificadora, registro do recibo
  (upload do recibo do Receitanet), arquivos em `documentos` com hash.
- Alertas (E9): pendências abertas a partir de outubro; prazo de fevereiro.

## 7. Dependências e decisões

- Leiaute oficial (IN RFB 1.115/2010 + alterações; ajuda do PGD) — **bloqueia só a E3b**.
- Contador: confirmar obrigatoriedade de cada organização, tratamento de sublocação, vários locadores,
  impostos retidos.
- Transmissão sempre pelo usuário/contador (PGD + Receitanet + certificado). A BID não transmite.

## 8. Testes

- Consolidação mensal com casos: pagamento atrasado (entra no mês do pagamento), pagamento adiantado (caso H4:
  aluguel de janeiro pago em dezembro → entra em **dezembro**), estorno, isenção, vários locatários.
- Arquivo gerado importado no PGD sem erro (teste manual do usuário/contador na homologação).
- Isolamento por organização e papel.
