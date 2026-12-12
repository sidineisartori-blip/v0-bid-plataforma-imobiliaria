# Benchmark: ERP Superlógica Imobiliárias × ERP do BID

> **Data:** 11/12/2026. **Como foi feito:** navegação apenas de leitura na conta Superlógica do dono, com a sessão dele no Chrome. Abri menus, listas, filtros e relatórios. Não salvei nada, não enviei nada, não emiti boleto e não mudei configuração.
> **Privacidade:** este documento descreve só como as telas funcionam. Não tem nome, valor nem dado de cliente da carteira.
> **Regra que guia as recomendações:** *fluxo simples para o corretor*. São escolhas padronizadas em vez de campos editáveis. Cada sugestão abaixo foi filtrada por esse princípio.

---

## 1. Visão geral da Superlógica

Menu lateral fixo, com 8 itens, e um submenu que abre ao passar o mouse:

| Menu | O que tem dentro |
|---|---|
| **Contratos** | Contratos, Imóveis, Clientes e colaboradores, Documentos eletrônicos, Vistorias, Manutenções, Vendas, Seguro Incêndio, Conta Garantia de Aluguel, HUB de Garantias |
| **Receitas** | Receber com Cartão, Gerar cobranças, A receber, Notas fiscais, Retorno bancário, Recebidas, Inadimplência, Acordos, Régua de cobrança, CRM de cobrança |
| **Despesas** | Repasses, Repasses realizados, A pagar, Pagas, Fornecedores, Cheques emitidos |
| **Financeiro** | Movimentações bancárias, Conciliação bancária, Previsão orçamentária, Previsão de saldo, Diagnósticos, Comparar mês anterior |
| **Assistente Digital** | Página de venda do WhatsApp com IA: pré-atendimento de leads, agendamento de visita, relatório para proprietário, extrato de repasse, 2ª via de boleto, abertura de manutenção pelo inquilino |
| **Apps** | Régua de cobrança, Imobiliária, Índices extras de reajuste |
| **Owli** | App do proprietário e do locatário: lista de usuários convidados, com perfil, status e botão "Enviar convite" |
| **Empresa** | Dados, Filiais, Contas bancárias, Formas de recebimento, Tributação, Plano de contas, Relatórios, Dimob, Serviços, Notificações |

Padrões de interface que se repetem em todas as telas:
- **Título que diz o filtro ativo.** Por exemplo: "Cobranças com Vencimento em Dez/2026" e logo abaixo "Status: Pendentes; Pessoa: Física e Jurídica".
- **Navegador de mês** (`< Nov/2026 | Jan/2027 >`) no centro de quase toda lista.
- **Cartão de resumo no topo** com 3 números (pagas / a receber / não visualizadas; financeiro / pendências).
- **Botão verde com a ação principal** e, ao lado, menus cinza para as ações secundárias e em lote.
- **Ícones de imprimir, configurar e buscar** no canto superior direito.
- **Histórico de tudo** no menu do usuário: alterações, e-mails, SMS, impressões, processamento em lote.

---

## 2. Telas que vale estudar em detalhe

### 2.1 Painel inicial ("o que precisa da sua atenção")
Busca global ("O que você procura?") e uma grade de cartões, cada um com números clicáveis:
- **Cobranças do mês:** barra % liquidadas / a vencer / atrasadas.
- **Garantias vencidas** (no mês / próximos 60 dias / sem garantia) e **Seguros vencidos** (vence no mês / vencidos / próximos 60 dias / sem seguro).
- **Taxa de administração** média e total do mês.
- **Checklist:** contratos com pendências.
- **Reajuste:** contratos a reajustar no mês. **Vencimentos:** contratos que terminam no mês.
- **Repasses:** hoje / na semana / atrasados. **Despesas:** a pagar hoje / atrasadas.

### 2.2 Ficha do contrato (a melhor tela do sistema)
- **Cabeçalho colorido pelo status** (ex.: vermelho "Vencido") com cartões "cobrança vencida" e "repasse a realizar".
- **Faixas de alerta que podem ser fechadas**, uma por pendência: sem taxa de locação, sem garantia, precisa reajustar, checklist pendente.
- **Blocos que abrem e fecham:** Contrato · Seguro · Garantia · Repasses realizados no ano · Despesas do mês (com navegador de mês) · Envelopes eletrônicos (assinatura) · Checklists · Cobranças do contrato por ano · Saldo / Partilha.
- **Menu "Ações":** gerar carnê, histórico, rescindir, pausar, alterar status financeiro, convidar as partes para o app, notificar as partes, excluir.
- **Menu "Imprimir":** contrato, etiqueta, termo de entrega de chaves, dados para seguro incêndio, checklist de entrada e de saída.

### 2.3 Checklist de entrada e de saída do contrato
Lista padrão de itens. **Cada item tem um responsável fixo** (locatário, proprietário ou imobiliária) e uma caixa de marcar. Também há um aviso "este checklist não está sendo notificado, clique para configurar". Itens padrão do checklist de entrada:
contrato assinado pelo locatário · contrato assinado pelo proprietário · contrato digitalizado · contrato visualizado pelo proprietário · documentos do locatário · entrega de chaves · garantia · lançar taxa de locação · lançar comissão dos corretores · lançar IPTU e condomínio · pausar divulgação do imóvel no site e portais · seguro · trocar titular da conta de água (e outros).

### 2.4 Régua de cobrança (automática)
- Boleto, por e-mail: 1ª notificação **N dias antes**, 2ª **no vencimento**, 3ª **N dias depois**, 4ª **N dias após**. Cada uma tem uma caixa para ligar ou desligar e um número de dias.
- Também por SMS e por **carta extrajudicial**.
- Cartão: mensagem de pagamento aprovado, de falha e de "última tentativa (manda boleto)".
- Regra de segurança: **"e-mails disparados de madrugada e só 3 dias após a criação da cobrança, para evitar mensagens incorretas"**.

### 2.5 CRM de cobrança
Linha do tempo de cada contato com o devedor: data, hora e canal (carta / SMS / e-mail), o texto da anotação, uma etiqueta e o responsável ("Ação automática" ou o usuário). Tem botões "Novo histórico" e "Agendamentos".

### 2.6 Inadimplência
Três cartões: **Acumulado** (valor, nº de cobranças, nº de clientes), um **gráfico por faixa de atraso** (1–5, 6–15, 16–30, 31–60, 61–120 e 121+ dias) e **Pequenos atrasos (< 5 dias)**. Abaixo, a lista por cliente com contato e total devido.

### 2.7 Acordos
Lista de acordos de parcelamento de dívida: código, cliente, data, parcelas e parcelas pagas. Botão "Novo acordo".

### 2.8 Repasses
Cartão "Pendências" (repasse a realizar, nota fiscal a emitir). A lista mostra a data do repasse, o contrato com o imóvel, a cobrança de origem ("liquidada em…" ou "gerada") e o total. Uma etiqueta **"Garantido"** marca o repasse que sai mesmo sem o inquilino pagar. Também tem "Simular", "Processar em lote" e "Extrato do proprietário" (completo e simplificado).

### 2.9 Diagnósticos (financeiro da imobiliária)
Saldos dos últimos 6 meses, previsão de saldo no fim do mês, resultado dos últimos 12 meses e uma tabela **"Como você arrecada e para onde vai seu dinheiro"**. Ela separa:
- **Receitas da imobiliária:** taxa de administração, taxa de contrato, juros e multa.
- **Despesas da imobiliária:** pessoal, software, assessoria, tarifas.
- **Transitórias:** dinheiro de terceiros que só passa pela conta (aluguel, IPTU, condomínio, seguro, manutenção).

A tabela tem colunas Previsto, mês anterior (até o mesmo dia), mês atual e Variação. É a resposta direta para "quanto a imobiliária ganhou de verdade".

### 2.10 Previsão de saldo
Gráfico dos próximos 15 dias: barras de receitas e despesas por dia e linha do saldo previsto. Abaixo, a lista dos lançamentos.

### 2.11 Vistorias e Manutenções
- **Vistorias:** cartões por etapa (aguardando liberação · pendente de sincronização · sincronizada no app · feita pelo app · terceirizada · finalizada). Tem modelos com Ambientes, Material, Pintura, Cor e Estado, e cadastro de vistoriadores.
- **Manutenções:** data de abertura, **quem abriu** (locatário), imóvel, **categoria** (vidraceiro, serviços gerais…), situação, data prevista com o aviso "venceu há X", e **prioridade** (Urgente / Normal).

### 2.12 Relatórios
Página com mais de 80 relatórios em cartões por assunto: Contratos, Despesas de contratos, A receber, Inadimplência, Repasse por cobrança, Repasse por conta corrente, Imóveis, Banco, Proprietários, Taxa anual, Outros. Cada relatório tem uma estrela de **favorito** e um botão "favoritar os 5 mais usados nos últimos 30 dias".

---

## 3. Comparação com o ERP do BID

Hoje o ERP do BID tem as abas Contratos · Comissões · Cobranças · Repasses · A pagar e receber · Extrato · Conferir banco (OFX) · Fechamento · Chamados · Vistorias. Também tem os portais do inquilino e do proprietário, a previsão de caixa, o livro razão e o lembrete por WhatsApp.

| Tema | Superlógica | BID hoje | Veredito |
|---|---|---|---|
| Painel de atenção | Grade de cartões com números | "O que fazer hoje" + KPIs do ERP (entradas do mês, comissão em aberto) | BID já é mais direto. **Trazer:** cartões de reajuste do mês, contratos que vencem e garantia/seguro vencendo |
| Ficha do contrato | Faixas de pendência + blocos que abrem e fecham | Modal de contrato + abas separadas | **Trazer** as faixas de pendência e uma ficha única do contrato |
| Checklist do contrato | Itens padrão com responsável fixo | Checklist só na negociação (CRM), não no contrato de locação | **Trazer** (alto valor, baixo esforço) |
| Régua de cobrança | 4 toques automáticos por e-mail/SMS/carta | Lembrete manual por WhatsApp (botão), com valor do dia calculado | **Trazer de forma simplificada:** 3 opções prontas, sem editor de dias |
| CRM de cobrança | Linha do tempo de contatos | Não há histórico por cobrança | **Trazer:** registrar sozinho cada lembrete enviado |
| Inadimplência | Gráfico por faixa de atraso + pequenos atrasos | Resumo "Inadimplência hoje" no Fechamento | **Trazer** as faixas de atraso (só leitura) |
| Acordos | Parcelamento de dívida | Não há | Depois do lançamento (pede decisão financeira) |
| Repasses | Lista + "Garantido" + extrato do proprietário | Repasses pendentes, extrato no portal do proprietário | BID já cobre o essencial. "Garantido" depende de produto de garantia, **não trazer agora** |
| Diagnóstico (receita própria × transitória) | Tabela comparando mês a mês | Fechamento com receitas e despesas por categoria e fluxo de 6 meses | **Trazer** a separação "da imobiliária" × "de terceiros" e a comparação com o mês anterior até o mesmo dia |
| Previsão de saldo | Gráfico de 15 dias | ERPPrevisao "Próximos dias" | Equivalente. BID ok |
| Conciliação | Arquivo OFX + Conta Superlógica automática | OFX (Conferir banco) | Equivalente para o BID. A conta digital própria fica fora do escopo |
| Manutenções | Categoria + prioridade + aberta pelo inquilino | Chamados com categoria fixa | **Trazer** prioridade (Urgente/Normal) e prazo previsto |
| Vistorias | App com etapas e modelos de ambiente | Vistorias com itens e assinatura no portal | BID já cobre. **Trazer** modelos de ambientes prontos |
| Relatórios | Mais de 80, com favoritos | Fechamento + exportações pontuais | **Não copiar** a quantidade. Manter poucos relatórios prontos |
| Notas fiscais / DIMOB / IR | Completo | Não há | Fora do escopo do lançamento. Registrar como roadmap fiscal |
| App do cliente (Owli) | App com convite | Portais por link, sem login | BID é mais simples para o cliente (link). **Manter** |
| Assistente WhatsApp com IA | Produto pago à parte | Matching + IA interna + WhatsApp | BID já tem o núcleo. É diferencial, não lacuna |
| Upsell no painel | Cartões de seguro e garantia da própria Superlógica | — | **Não copiar** (polui o painel do corretor) |

### O que o BID já faz melhor
1. **Clientes acessam por link**, sem cadastro nem app para baixar. A Superlógica exige convite para o app Owli e mostra muitos usuários "Inativos" e "sem e-mail".
2. **"O que fazer hoje"** é uma fila de ações. O painel da Superlógica é um mosaico de números que o usuário precisa interpretar.
3. **Matching e parceria entre corretores**: a Superlógica não tem nada parecido.
4. **Menos telas:** o ERP do BID cabe em 10 abas. A Superlógica espalha a mesma coisa em 8 menus com ~50 itens.
5. **Celular primeiro:** a Superlógica é feita para monitor largo.

### O que NÃO copiar
- Editores de texto para cada mensagem da régua e campos de "dias" livres. **Usar presets.**
- Mais de 80 relatórios com códigos ("0026012A"). Melhor poucos relatórios, com nome claro.
- Menus de ação com mais de 10 itens ("Alterar juros, multa e desconto", "Voltar juros convencionado"…).
- Upsell de produtos financeiros no painel.
- Telas lentas que recarregam a página inteira a cada clique.

---

## 4. Recomendações para o BID (priorizadas)

Todas seguem o princípio de **escolhas padronizadas**.

### P1: alto valor, pouco esforço — **feito em 11/12/2026 (R-49, migração 0041)**
1. **Checklist do contrato de locação (entrada e saída).**
   - Lista fixa de 10 a 12 itens, cada um com responsável pré-definido (inquilino / proprietário / imobiliária).
   - O corretor só marca a caixa. Não cria item nem digita nada.
   - Um contador "X pendentes" aparece na ficha e no "O que fazer hoje".
2. **Faixas de pendência no contrato.**
   - Sem garantia · sem seguro · reajuste no mês · checklist pendente · cobrança atrasada.
   - Cada faixa tem **um botão que resolve** ("Registrar garantia", "Aplicar reajuste"), em vez de só avisar.
3. **Cartões de prazo no painel e no "O que fazer hoje".**
   - Reajustes do mês · contratos que vencem em 60 dias · garantia ou seguro vencendo.
   - O BID já calcula vencimento e reajuste (`lib/vencimento.ts`). Falta só mostrar.
4. **Histórico automático da cobrança.**
   - Cada lembrete enviado (botão de WhatsApp) grava uma linha "Lembrete enviado em dd/mm por Fulano".
   - É o "CRM de cobrança" sem nenhum campo para preencher.

### P2: médio esforço — **feito em 11/12/2026: 6, 7 e 8 (R-50); 5, a régua (R-51), vem desligada até a imobiliária escolher**
5. **Régua de cobrança automática com 3 opções prontas.**
   - "Suave" (no dia + 3 dias depois), "Padrão" (3 dias antes + no dia + 5 depois) ou "Firme" (+ 15 dias).
   - Sem editor de texto: a mensagem é a do BID, com o valor do dia.
   - Copiar a regra de segurança da Superlógica: só disparar depois de N dias da criação e em horário comercial.
   - *Pede decisão de produto e envio real (D6). Precisa de autorização antes.*
6. **Inadimplência por faixa de atraso** no Fechamento: 1–5 / 6–30 / 31–90 / 90+ dias, com o destaque "pequenos atrasos".
7. **Diagnóstico "quanto a imobiliária ganhou".**
   - Separar receita própria (taxa de adm., taxa de contrato, juros e multa) do dinheiro de terceiros (aluguel, condomínio, IPTU).
   - Comparar com o mês anterior **até o mesmo dia**.
   - O livro razão já tem as categorias. Seria uma visão nova, sem mudar regra de comissão.
8. **Chamados com prioridade e prazo.**
   - O BID já tem categoria fixa. Falta a prioridade (Urgente / Normal), também como escolha fixa.
   - Data prevista com o aviso "venceu há X dias".

### P3: depois, ou pede decisão de negócio — **feito em 11/12/2026: 10 e 11 (R-52) e 9, acordos (R-53); 12 (fiscal) aguarda decisão**
9. Acordos de parcelamento de dívida (é uma mudança financeira e precisa de autorização).
10. Modelos de vistoria por tipo de imóvel (ambientes pré-cadastrados).
11. Impressões rápidas a partir do contrato: termo de entrega de chaves e etiqueta.
12. Módulo fiscal (NF de taxa de adm., DIMOB, informe de rendimentos). É um projeto à parte.

---

## 5. Observações para a migração Superlógica → BID
- Os contratos usam índice **IPCA**, repasse "1 dia útil após o pagamento" e forma de entrega "Correio e digital". Ao importar, mapear esses campos para as escolhas fixas do BID (o índice e a taxa de adm. já são presets no `ModalContrato`).
- A Superlógica guarda checklists, histórico de cobrança e acordos que o BID ainda não tem. Se a importação acontecer antes das recomendações P1 e P3, esses dados ficam só na Superlógica.
- A importação de imóveis com o código da Superlógica já existe (migração 0040, outra sessão).

---

## 6. Campos do contrato de locação: Superlógica × BID (levantamento de 11/12/2026)

Como foi feito: aberto "Novo contrato" numa aba própria, lida a estrutura do formulário (que traz todas as etapas carregadas) e fechado **sem salvar**. Nenhum dado de cliente foi lido ou copiado. Etapas do assistente da Superlógica: *Qual imóvel? → Pagamento → Tributação → Endereço de cobrança → Repasse → Multisplit → Produtos opcionais → 1º aluguel proporcional → Reajuste → Mais → Resumo*. São **102 campos** no contrato e ~100 nos cadastros ligados (pessoa e imóvel).

### 6.1 O que o BID já tem
Imóvel · proprietário (nome, WhatsApp, e-mail) · locatário (nome, CPF/CNPJ, e-mail, WhatsApp) · início, fim e assinatura · valor do aluguel · dia de vencimento · primeiro vencimento · índice de reajuste · garantia (só o tipo) · taxa de administração (botões) · multa e juros (padrão ou personalizar) · prazo de repasse (botões) · observações · checklist de entrada e saída (0041) · reajuste com simulação (P1).

### 6.2 O que falta — sem efeito no dinheiro (só cadastro)
| Campo na Superlógica | Opções lá | Proposta para o BID (escolha pronta) |
|---|---|---|
| Tipo do contrato | Residencial, Não residencial, Comercial, Indústria, Temporada, Por encomenda, Mista | **Finalidade:** Residencial / Comercial / Temporada / Mista |
| Duração (meses) | número livre | **12 / 24 / 30 / 36 meses / Outro**, calcula o fim sozinho |
| Garantia (detalhe) | Caucionante, Caução, Cessão fiduciária, Conta Garantia, Fiador, Seguro-fiança, Título de capitalização, Não possui; vigência, valor, seguradora, identificador, parcelas | Tipo em botões + **vigência (fim)**, valor e seguradora quando houver; alimenta "garantia vencendo" |
| Fiadores / caucionantes | lista, com o bem do fiador | **Fiador:** nome, CPF, WhatsApp (até 2) |
| Seguro incêndio | Superlógica / terceiros / sem seguro; responsável (Imobiliária, Locatário, Proprietário); seguradora, apólice, início, fim, valor segurado, prêmio | Responsável em botões + seguradora, apólice e **fim da vigência**; alimenta "seguro vencendo" |
| Locatários | vários, com o principal e o % no recibo | **Co-locatário** (até 2) e quem é o principal |
| Isenção de multa rescisória | Sem isenção / Isento / Meses de isenção | **Sem isenção / Isento após 12 meses / Isento** |
| Dados de repasse do proprietário (no cadastro da pessoa) | forma de pagamento, PIX (tipo + chave), banco, agência, conta, tipo, em nome de | **Chave PIX** (tipo em botões) ou banco/agência/conta; necessário para pagar o repasse |
| Imóvel: códigos de consumo | água, energia (e tipo de ligação), gás, contribuinte do IPTU, taxa do lixo, matrícula, cartório | Água, energia, gás e IPTU (o IPTU já existe) |
| Locatário: RG, nascimento, estado civil, profissão, renda | no cadastro da pessoa | Já vêm da **ficha cadastral**; falta ligar a ficha ao contrato |
| Endereço de cobrança | do imóvel / do locatário / outro | Só se houver boleto; deixar para depois |

### 6.3 O que falta — mexe no dinheiro (precisa de autorização antes)
| Campo | Opções lá | Efeito |
|---|---|---|
| Dias de carência | número | Pula as primeiras cobranças |
| Forma de cobrança | Mês vencido / Mês a vencer | Muda a competência de cada cobrança |
| 1º aluguel proporcional | valor, cobrar junto do 2º | Primeira cobrança diferente |
| Desconto por pontualidade | % | Desconto automático até o vencimento |
| Taxa de locação (intermediação) | % sobre o 1º aluguel | Receita própria da imobiliária |
| Taxa de adm.: valor fixo, valor mínimo, incidência | "só aluguel" ou "aluguel e demais serviços" | Muda a receita e o repasse |
| Repasse garantido | Não / alguns meses / todo o contrato | Repassa sem o inquilino pagar (risco financeiro) |
| Dia do repasse | dias úteis / corridos / dia fixo | O BID usa dias corridos |

### 6.4 O que falta — fiscal (módulo 12, projeto à parte)
Nota fiscal pelo sistema · retenção de IR (não retém / retém / imobiliária recolhe / inquilino recolhe) · deduzir a taxa no IRRF · DIMOB · informe de rendimentos · benefício IBS/CBS e destinação fiscal (reforma tributária).

### 6.5 O que não trazer
Multisplit, produtos opcionais e "Conta Garantia" (produtos financeiros da Superlógica) · convite Owli · síndico, zelador e advogado do condomínio · identificador de importação (só serve à migração).
