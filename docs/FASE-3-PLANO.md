# BID — Plano técnico da Fase 3 (Gestão empresarial)

> Status: **aprovado em 2026-12-03** com as recomendações D1–D6. Ajuste do usuário no mesmo dia: o aceite do termo de parceria segue o modelo da Autorização de Venda, com **link enviado pelo WhatsApp** (§1.3).
> Base: [ARCHITECTURE §7](ARCHITECTURE.md#7-roadmap) (Fase 3), requisitos v2 (módulos 07, 11 e 13), [FASE-2-RELATORIO](FASE-2-RELATORIO.md) §6–7 e o inventário [FINAL-RELEASE-READINESS](FINAL-RELEASE-READINESS.md) (IMP-09, RSK-21, RSK-45).
> Mesmo protocolo das Fases 1 e 2: cada etapa com backup lógico, migração aditiva testada em transação desfeita, script de reversão, relatório e **sua aprovação antes da próxima**.
> Princípio de produto: fluxo do corretor simples, com **escolhas padronizadas** em vez de campos editáveis ([DEVELOPMENT-STANDARDS §0](DEVELOPMENT-STANDARDS.md)).

---

## 0. Resumo em uma página

**Objetivo:** uma imobiliária com vários corretores opera no BID com cada pessoa vendo e fazendo só o que o papel dela permite. O negócio fechado gera a comissão de cada um, os documentos ficam guardados no negócio, e termo e contrato são aceitos eletronicamente.

**Situação de hoje (03/12):**
- **Organizações:** 6, todas de 1 corretor (`membros`: 6 donos). Os papéis `dono`, `gestor`, `corretor`, `financeiro` e `assistente` e as 58 políticas `org_*` já existem (0006), mas **não há tela para convidar ninguém**. Um usuário em duas organizações hoje faz o cadastro falhar (`privado.org_do_corretor`).
- **Comissões:**
  - há só valores soltos: `imoveis.percentual_comissao` (honorários da Autorização de Venda), `parcerias.comissao_split` (60/40 = proponente/receptor) e `contratos.valor_comissao`/`percentual_comissao`;
  - não há cálculo, rateio nem relatório;
  - o evento `negocio.fechado` já é publicado (0020), sem consumidor.
- **Documentos:**
  - o checklist do negócio não é salvo (IMP-09);
  - não há anexos no negócio;
  - os buckets `chamados` e `vistorias` são **públicos**.
- **Assinatura:**
  - a Autorização de Venda já tem aceite próprio (link, nome conferido, data, IP, SHA-256);
  - o termo de parceria tem hash, mas não tem aceite;
  - a tela de parceria e o checklist citam a **Certisign**, que não está integrada (texto enganoso).
- **Volume:** pequeno, então o risco de migração é baixo (3 negociações, 1 parceria, 1 contrato, 0 repasses).

**O que muda:**

| # | Entrega | Tabelas / colunas novas | Telas |
|---|---|---|---|
| A | **Equipe:** convidar por link, papel em botões, suspender, organização ativa | `convites`; `corretores.org_ativa_id` | Configurações → Equipe |
| B | **Permissões nas telas** conforme o papel (o banco já restringe) | — | Menu, CRM, ERP, Relatórios |
| C | **Documentos do negócio:** anexos privados + checklist salvo | `documentos`; bucket privado `documentos` | Painel do negócio |
| D | **Aceite eletrônico** do termo de parceria e do contrato (mesmo padrão da Autorização de Venda) | `aceites` | Matches, ERP, página pública de aceite |
| E | **Comissões:** regra da organização em opções prontas + cálculo no fechamento + conferência | `regras_comissao`, `comissoes`, `comissoes_partes` | ERP → Comissões; painel do negócio |
| F | **Painel do gestor:** funil, negócios e comissões da equipe | — | Relatórios → Equipe |
| G | **Correções:** tirar "Certisign" dos textos; buckets de chamados e vistorias privados | — | — |

**O que não muda:**
- matching, score e distribuição de leads;
- a divisão combinada na parceria: ela só passa a ser **lida** para o cálculo, como proponente/receptor (RSK-45);
- o sigilo: dados liberados no aceite mútuo (PRD 4.2), e não depois da assinatura como sugerem os requisitos v2;
- o login;
- as políticas RLS existentes;
- a mensalidade única sem limites (0023–0024).

**Não entra na Fase 3:**
- contas a pagar e receber, conciliação, repasse automático (Fase 4);
- IA (Fase 5);
- integração paga de assinatura (Certisign, ClickSign, ZapSign) sem a sua decisão D1;
- filiais (D4);
- bloqueio por falta de pagamento (RSK-51).

---

## 1. Modelo de dados (migrações 0025–0029, todas aditivas)

### 1.1 Equipe e organização ativa (0025)
- **`convites`:**
  - campos: `org_id`, `papel` (gestor, corretor, financeiro, assistente), `email`, `token` (hash), `criado_por`, `expira_em` (7 dias), `aceito_em`, `aceito_por`, `cancelado_em`;
  - só dono e gestor criam convites; o gestor não convida dono.
- **`corretores.org_ativa_id`:** a organização em que o usuário trabalha agora. `privado.org_do_corretor` passa a usá-la quando houver mais de uma membresia, o que resolve o erro atual sem mudar quem tem uma só.
- **Aceitar convite (D3):**
  - cria a membresia na imobiliária e põe `org_ativa_id` nela;
  - a membresia da organização pessoal fica `suspenso`;
  - os registros antigos **ficam onde estão**: o corretor continua vendo, pelas políticas antigas por `corretor_id`;
  - os registros novos nascem na imobiliária.
- **Sair ou ser removido:** a membresia vira `suspenso`, a organização pessoal volta a ser a ativa, e os registros criados na imobiliária **ficam com a imobiliária** (D5). O gestor reatribui o responsável.
- **Guardas:**
  - a organização sempre tem pelo menos um dono;
  - ninguém altera o próprio papel;
  - convite vencido ou cancelado não é aceito.

### 1.2 Documentos (0026)
- **Bucket privado `documentos`:** leitura só por URL assinada de curta duração, gerada no servidor depois de conferir o acesso pela RLS.
- **`documentos`:**
  - campos: `org_id`, `tipo` (lista fechada: matrícula, certidões do proprietário, documentos do comprador/locatário, contrato, comprovante, outro), `caminho`, `nome_original`, `tamanho`, `mime`, `hash_sha256`, `enviado_por`, vínculo (`negociacao_id` | `contrato_id` | `imovel_id` | `pessoa_id`), `parceria_id` (quando houver);
  - na parceria, os **dois lados leem** os documentos do negócio, só com `dados_liberados`.
- **Checklist (IMP-09, RSK-21):** `negociacoes.checklist` passa a ser gravado. Cada item fica marcado, ou é marcado sozinho quando há documento daquele tipo.
- **Buckets `chamados` e `vistorias`:** viram privados, com leitura por URL assinada (G). Antes, as telas que usam a URL pública são ajustadas.

### 1.3 Aceite eletrônico (0027)
- **`aceites`:**
  - campos: `documento_tipo` (termo_parceria, contrato), `documento_id`, `hash_documento` (SHA-256 do texto congelado), `parte` (proponente, receptor, cliente, proprietário), `nome_conferido`, `usuario_id` (se logado), `ip`, `user_agent`, `aceito_em`;
  - só acréscimo.
- **Termo de parceria (pedido do usuário em 03/12): igual à Autorização de Venda.**
  - No aceite mútuo, o termo é congelado (texto + SHA-256) e cada corretor recebe um link `/aceite/[token]`.
  - O link sai pelo **WhatsApp**: botão "Enviar pelo WhatsApp" (`wa.me` com a mensagem pronta), como já faz a autorização; quando as chaves do WhatsApp oficial estiverem na Vercel, o envio pode ser automático.
  - Na página: lê o termo, confere o nome e clica em "Li e aceito"; ficam data, IP e hash.
  - O termo mostra "Aceito por … em …" dos dois lados. Os dados do cliente continuam liberados no aceite mútuo (PRD 4.2); o aceite do termo formaliza.
- **Contrato do ERP:** link `/aceite/[token]` para cliente e proprietário, com o mesmo padrão da Autorização de Venda (nome conferido, IP, hash).
- **Validade jurídica:** aceite eletrônico simples (MP 2.200-2/2001, art. 10 §2º). Para assinatura com certificado ICP-Brasil, ver D1.

### 1.4 Comissões (0028)
- **`regras_comissao`** (uma ativa por organização):
  - preenchida por **modelo pronto** (D2): "Corretor 100%" (padrão de quem trabalha sozinho, nada muda), "Corretor 50% · Imobiliária 50%", "Captador 30% · Vendedor 40% · Imobiliária 30%";
  - "Personalizar" é opcional e só aparece para o dono.
- **`comissoes`:**
  - uma por negócio fechado, por organização;
  - **valor do negócio:** vem da proposta aceita (Fase 2); se não houver, do contrato; se não houver, o corretor escolhe o valor do anúncio ou digita;
  - **percentual:** os honorários da Autorização de Venda (`imoveis.percentual_comissao`); se não houver, o do contrato;
  - **status:** `prevista` → `conferida` (dono, gestor ou financeiro) → `paga`, ou `cancelada`.
- **`comissoes_partes`:**
  - quem recebe, papel (captador, vendedor, parceiro externo, imobiliária), percentual e valor;
  - a soma é conferida pelo banco.
- **Na parceria, o rateio tem dois níveis:**
  1. o total do negócio se divide entre os dois lados pela divisão combinada (proponente/receptor);
  2. cada lado aplica a regra da própria organização à sua parte.

  Cada organização vê **só a sua parte** e o total do outro lado, nunca o rateio interno dele.
- **Geração:** consumidor `gerar_comissao` do evento `negocio.fechado`, idempotente (uma comissão por negócio e organização).
  - Fechamento sem valor ou sem percentual: a comissão nasce `prevista`, com pendência "informar valor", e aparece para o corretor.
- **Proteções:**
  - nenhum cálculo de comissão que já existe muda: hoje não existe cálculo;
  - a divisão da parceria continua sendo a combinada;
  - o rateio interno só existe se a organização escolher uma regra diferente de "Corretor 100%".

### 1.5 Painel do gestor (sem migração ou views na 0029)
Relatório da equipe para dono e gestor:
- funil por corretor;
- negócios fechados;
- comissões previstas e pagas no mês;
- visitas e propostas.

As views ficam em `privado`, com `security_invoker`, então respeitam a RLS.

---

## 2. Eventos

| Evento | Publicado por | Consumidor novo |
|---|---|---|
| `negocio.fechado` (já existe) | crm | **`gerar_comissao`** (cria comissão + partes; aviso ao corretor se faltar valor) |
| `membro.convidado` / `membro.entrou` | equipe | notificação in-app ao dono/gestor |
| `aceite.registrado` | aceites | notificação à outra parte ("termo aceito pelos dois") |
| `comissao.conferida` | comissões | notificação a quem recebe |

---

## 3. Telas (todas com escolhas padronizadas)

- **Configurações → Equipe:**
  - lista de membros com papel em botões;
  - "Convidar" pede o e-mail e o papel em botões e gera o link para copiar ou mandar por WhatsApp;
  - ações: suspender e reativar.
- **Menu por papel (B):**
  - assistente: sem ERP financeiro;
  - financeiro: ERP e Comissões, sem CRM de terceiros;
  - gestor: tudo da equipe, menos configurações do dono.
- **Painel do negócio:**
  - aba **Documentos**: enviar escolhendo o tipo em botões; o checklist marca sozinho;
  - aba **Comissão**: valor e partes, "Conferir".
- **Matches/Parceria:** "Li e aceito o termo"; texto da Certisign removido.
- **ERP → Comissões:** filtros do mês em botões (Previstas, Conferidas, Pagas); "Marcar como paga".
- **Relatórios → Equipe:** painel do gestor.

---

## 4. Etapas de execução

| Etapa | Conteúdo | Migração | Validação para seguir |
|---|---|---|---|
| 1 | Equipe: convites, papéis, organização ativa, sair/remover + correção do erro de duas membresias | 0025 | Em transação: convite aceito, papel aplicado, registro novo nasce na imobiliária, antigo fica com o corretor; isolamento entre orgs; 1 dono sempre |
| 2 | Permissões nas telas por papel + teste de isolamento com 2 membros | — | Cada papel vê só o que deve (teste SQL + navegador com 2 contas) |
| 3 | Documentos do negócio + checklist salvo + buckets privados | 0026 | Arquivo privado só por URL assinada; parceiro lê com dados liberados; terceiro não lê |
| 4 | Aceite eletrônico do termo e do contrato + remoção dos textos "Certisign" | 0027 | Aceite com hash, IP e nome conferido; texto alterado invalida o aceite |
| 5 | Comissões: regra da organização, cálculo no `negocio.fechado`, tela ERP → Comissões | 0028 | Casos: autônomo 100%; imobiliária 50/50; parceria 60/40 × regras diferentes nos dois lados; sem valor → pendência; idempotência |
| 6 | Painel do gestor | 0029 (views) | Números batem com as tabelas; corretor não vê |
| 7 | Documentos (ARCHITECTURE, DATA-DOMAIN-MAP, DEVELOPMENT-STANDARDS) + relatório da fase | — | Sua revisão |

---

## 5. Testes

- **Vitest:**
  - regras puras do rateio (dois níveis, arredondamento em centavos, soma exata);
  - escolha do valor e do percentual;
  - transições da comissão;
  - validade do convite;
  - papéis e telas;
  - texto do aceite + hash.
- **Banco:**
  - `supabase/tests/isolamento_organizacoes.sql` ganha `convites`, `documentos`, `aceites`, `comissoes` e `comissoes_partes`;
  - cenário novo: imobiliária com dono, gestor, 2 corretores, financeiro e assistente.
- **Navegador:**
  - precisa de **uma segunda conta de teste** para ser membro da equipe;
  - a conta é sua: o agente não cria contas nem digita senhas.

---

## 6. Decisões (preciso da sua escolha)

| # | Pergunta | Recomendação |
|---|---|---|
| D1 | Assinatura do termo e do contrato: **aceite eletrônico próprio** (sem custo, mesmo padrão da Autorização de Venda) ou **serviço pago** com certificado (Certisign, ClickSign, ZapSign)? | **Aceite próprio agora**, com a tabela `aceites` pronta para plugar um serviço pago depois. Contratar serviço é decisão sua à parte |
| D2 | Regra de comissão dentro da organização: só **modelos prontos** ou também **percentuais livres**? | **Modelos prontos** ("Corretor 100%" como padrão) + "Personalizar" só para o dono |
| D3 | Corretor que entra numa imobiliária: **uma organização ativa por vez** (a pessoal fica suspensa; registros antigos ficam com ele) ou **várias com seletor**? | **Uma ativa por vez.** Mais simples para o corretor; o seletor fica para quando alguém precisar de verdade |
| D4 | **Filiais** nesta fase? | **Não.** Equipe já resolve; filial entra quando uma imobiliária pedir |
| D5 | Quando o corretor sai da imobiliária, os registros criados lá ficam com **a imobiliária** ou vão com **o corretor**? | **Ficam com a imobiliária** (prática do mercado); o gestor reatribui |
| D6 | O valor da comissão vem da **proposta aceita** automaticamente, com o corretor só confirmando? | **Sim.** Sem proposta, o corretor escolhe "valor do anúncio" ou digita |

---

## 7. Riscos

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Vazar o rateio interno de uma organização para a parceira | Baixa | Alto | Partes com RLS por organização; a parceira vê só o total do outro lado; cenário próprio no teste de isolamento |
| Mudar a organização ativa quebrar cadastros (gatilho de `org_id`) | Média | Alto | Etapa 1 corrige `org_do_corretor` primeiro; teste com usuário em 2 orgs |
| Erro de centavos no rateio | Média | Médio | Cálculo em centavos inteiros; a última parte fica com o resto; check de soma no banco |
| Buckets privados quebrarem fotos de chamados e vistorias | Média | Médio | Ajustar as telas para URL assinada antes de trocar; reversão volta a público |
| Aceite próprio contestado juridicamente | Baixa | Médio | Hash, IP, data e nome conferido; serviço com certificado quando você decidir (D1) |
| Falta de segunda conta para testar equipe | Alta | Médio | Pedir a conta antes da Etapa 2 |

---

## 8. Registro de execução

| Etapa | Migração | Observações |
|---|---|---|
| — | — | Plano aprovado em 03/12 (D1–D6 conforme a recomendação). Ajuste: aceite do termo pelo WhatsApp, como a Autorização de Venda (Etapa 4) |
| 1 | 0025 | Equipe e convites (commits `deea74b`, `e656df6`). **Ajuste:** sem `corretores.org_ativa_id`; a organização ativa é a membresia ativa, garantida por índice único (uma por usuário), e `org_do_corretor` não mudou. D5 com políticas `restrictive` para o ex-membro (leitura de imóveis/pedidos mantida por causa do matching até a reatribuição, RSK-54). Teste em transação 23/23. Tela /equipe e página /convite/[token] em produção; teste com duas contas pendente (NAV-25) |
| 2 | 0025b | Permissões nas telas (commit `4151e62`). **Passar carteira** (`equipe_transferir_carteira`, dono/gestor; fora o que está em parceria aberta). **"Minha carteira | Da equipe"** em Imóveis e Solicitações para dono, gestor e assistente (só leitura, por responsável). **Menu por papel:** assistente sem ERP. Testes em transação: transferir 10/10, papéis 16/16 (dono, gestor, corretor, financeiro, assistente e outra org). Navegador com 2 contas pendente (NAV-25/26) |
| 3 | 0026 | Documentos do negócio (commit `9715341`): bucket privado `documentos` (15 MB, PDF/JPG/PNG/WEBP/HEIC), envio em 2 passos (URL de envio de uso único → servidor confere tipo pelos bytes, calcula SHA-256 e grava com RLS; inválido é apagado), leitura por URL assinada de 10 min, parceiro lê com dados liberados, remover só marca. Painel da negociação com **Documentos** (tipo em chips, já marcado no primeiro item que falta) e **checklist salvo**, marcado sozinho pelo documento; "Contrato assinado" sem Certisign. **Chamados e vistorias privados**: grava URL canônica da pasta do registro e assina na leitura (ERP, portais, impressão). Teste em transação 16/16 (antes e depois de aplicar), Vitest 135, build ok, navegador ok (NAV-27/28 parciais) |
| 4 | 0027 | Aceite eletrônico (commit `e7a5454`): tabela `aceites` (texto congelado + SHA-256, só o hash do token, um link aberto por parte, desfecho imutável, eventos `aceite.registrado`/`aceite.recusado` com aviso no app). Link por parte pelo WhatsApp; página pública `/aceite/[token]` com nome conferido (nome e sobrenome), IP, navegador e hash do aceite; documento alterado invalida o link aberto. **Termo:** seção no painel da negociação ("Aceitar agora" / "Enviar pelo WhatsApp") e aceites no termo impresso. **Contrato do ERP:** botão "Aceite" (cliente e proprietário), aceite sobre o resumo gerado do contrato. Texto da Certisign removido. Teste em transação 17/17, Vitest 141, build ok; navegador: contrato de teste aceito pelo link, link substituído, nome errado, resposta repetida, reenvio bloqueado e "documento mudou" conferidos |
| 5 | 0028, 0028b | Comissões (commits `1276633`, `68d9f2e`): `regras_comissao` (Corretor 100% padrão, 50/50, captador/vendedor 30/40/30, personalizado só o dono), `comissoes` (uma por negócio e organização; na parceria um lado por organização com a divisão combinada) e `comissoes_partes` (soma = valor do lado; centavos ficam com o vendedor). Valor: proposta aceita → contrato → "valor do anúncio"/digitado; percentual: Autorização de Venda → contrato → botões. Prevista → conferida → paga (ou cancelada); "Reabrir" (0028b) volta conferida para prevista. Gerada na hora ao concluir e pelo consumidor `gerar_comissao` (negocio.fechado); aviso `comissao.conferida` a quem recebe. Telas: ERP → Comissões (filtros em botões, regra em botões) e seção Comissão no painel do negócio. Banco 21/21 + 4/4, Vitest 148 (7 novos), build ok; navegador (João): concluir → pendência de valor → "Digitar valor" + 6% → R$ 21.000 → conferir → reabrir → regra personalizada (erro de soma) → paga |
| 6 | 0029 | Painel do gestor (commit `80d5a16`): em vez de views em `privado` (o PostgREST não as expõe), uma função `public.painel_equipe(mes)` **security invoker** — roda com a RLS de quem chama, recusa quem não é dono/gestor e filtra pela própria organização (o que o gestor vê por ser parte de parceria alheia fica fora). Relatórios → Equipe: mês em botões (Este mês, Mês passado, o anterior), totais e uma linha por pessoa (funil por etapa, fechados, visitas, propostas, comissão prevista e paga, pendências); quem saiu aparece se tiver movimento. Banco 11/11, Vitest 153, build ok; navegador (João): números iguais às tabelas, mês passado zerado, mês inválido cai no atual |
| 7 | — | Fechamento: `isolamento_organizacoes.sql` com convites, documentos, aceites, regras_comissao, comissoes e comissoes_partes (19 tabelas, 0 vazamentos) + cenário "todos os donos × outras organizações" (0 de 8 linhas). ARCHITECTURE, DATA-DOMAIN-MAP e DEVELOPMENT-STANDARDS atualizados; [FASE-3-RELATORIO.md](FASE-3-RELATORIO.md). Inventário: R-09/R-10 duplicados da Etapa 3 renumerados para R-26/R-27; R-28 novo. Segunda conta de teste criada pelo usuário em 04/12: testes NAV-25..33 são o próximo passo |
| — | — | **Fase 3 aprovada pelo usuário em 04/12**, depois dos testes com as duas contas (NAV-25/26/27/29/31/33; achados corrigidos em `8f3ed10`, `3777a61`, `448b150`) |
