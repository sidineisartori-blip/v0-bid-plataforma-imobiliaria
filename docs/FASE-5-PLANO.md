# BID — Plano técnico da Fase 5 (Intelligence)

> Status: **aprovado em 2026-12-05** com as recomendações D1–D8 (D1: o usuário cria a conta na Anthropic e cadastra a chave na Vercel; o agente não manuseia a chave).
> Base: [ARCHITECTURE §7](ARCHITECTURE.md#7-roadmap) (Fase 5: gateway de IA, geração de anúncio, assistente do corretor, próximos passos, análise de mercado e preço), [DATA-DOMAIN-MAP §4](DATA-DOMAIN-MAP.md) (módulo `intelligence`, tabela `ia_uso`), [DEVELOPMENT-STANDARDS §8](DEVELOPMENT-STANDARDS.md) (regras de IA) e [FASE-4-RELATORIO](FASE-4-RELATORIO.md) §7.
> Mesmo protocolo das Fases 1 a 4: cada etapa com backup lógico, migração aditiva testada em transação desfeita, script de reversão, relatório e **sua aprovação antes da próxima**.
> Princípio de produto: fluxo simples, com **escolhas padronizadas** em vez de campos editáveis ([DEVELOPMENT-STANDARDS §0](DEVELOPMENT-STANDARDS.md)).

---

## 0. Resumo em uma página

**Objetivo:** o BID passa a ajudar o corretor a decidir e a escrever. Ele gera o texto do anúncio com um clique, recebe a lista do que fazer hoje com cada cliente, tem a mensagem de retorno pronta para o WhatsApp e vê a faixa de preço dos imóveis parecidos. O dono vê a previsão de caixa dos próximos 90 dias.

**Situação de hoje (05/12):**
- **Nenhuma IA integrada.** O Hub monta um prompt (`gerarPromptIA` em `components/hub/HubClient.tsx`) e o corretor copia e cola no claude.ai. Não há chave de API, gateway nem registro de uso.
- **Base pequena:** 58 imóveis (42 com descrição), 86 pedidos ativos, 20 matches, 6 negociações, 6 cidades, 7 corretores. Previsões estatísticas e "preço justo" com essa base seriam chute. Por isso a parte de **análise usa regras e números da própria base** (com mínimo de amostra), e a **IA fica para o que ela faz bem: texto**.
- **Já existe e será reutilizado:**
  - o prompt do Hub, que vira o ponto de partida do anúncio;
  - `interacoes`, `visitas`, `propostas` e follow-ups (Fase 2), que alimentam os próximos passos;
  - `wa.me` com mensagem pronta (padrão do projeto);
  - o razão e `financeiro_fluxo` (Fase 4), que alimentam a previsão de caixa;
  - o mapa de demanda (`/demanda`).

**O que muda:**
1. **Gateway único de IA** (`modules/intelligence`): só no servidor, chave em variável de ambiente, limite de uso por imobiliária, registro de cada chamada (`ia_uso`) e corte de dados pessoais antes do envio. Sem chave configurada, tudo continua funcionando no "modo prompt" de hoje.
2. **Textos do anúncio:** "Gerar textos" no Hub e no imóvel → Instagram, portal e WhatsApp. O tom é escolhido em botões. "Usar no anúncio" grava a descrição **só com o clique do corretor**.
3. **O que fazer hoje** (por regra, sem IA): lead sem contato há dias, visita sem retorno, proposta perto de vencer, cobrança atrasada, documento faltando. Cada item tem um botão de ação.
4. **Mensagem de retorno e resumo do atendimento** (IA) no painel do lead: rascunho da mensagem para o WhatsApp e um resumo do histórico, ambos sem telefone, e-mail ou documento. O envio é sempre pelo `wa.me` com o clique do corretor.
5. **Preço e mercado** (por regra): faixa de preço dos imóveis parecidos da base (mediana e faixa, só com **5 ou mais** comparáveis; abaixo disso, "poucos dados") e a demanda ativa por aquele perfil. **Previsão de caixa** de 90 dias a partir dos previstos do razão.

**O que não muda:**
- matching (algoritmo, score e distribuição; a IA não toca no match);
- comissões e financeiro (a IA só **lê** para a previsão; não lança nada);
- login e políticas RLS existentes (a IA recebe só o que o usuário já lê pela RLS);
- nenhuma ação automática: a IA nunca envia, assina, muda negócio ou mexe em dinheiro sozinha ([DEVELOPMENT-STANDARDS §8](DEVELOPMENT-STANDARDS.md)).

**Fora desta fase** (cada item com decisão sua à parte):
- assistente de conversa livre ("pergunte ao BID"), ver D7;
- dados externos de preço (portais, índices pagos);
- fotos e vídeos gerados por IA;
- envio automático de mensagens.

---

## 1. Modelo de dados (migrações 0036–0037, todas aditivas)

### 1.1 Gateway e uso de IA (0036)

- **Tabela `ia_uso`:**
  - campos: `id`, `org_id`, `usuario_id`, `caso` (`anuncio`, `mensagem`, `resumo`, `teste`), `modelo`, `tokens_entrada`, `tokens_saida`, `custo_usd` (dólar, 5 casas; o real varia com o câmbio), `situacao` (`ok`, `recusado`, `erro`, `limite`), `created_at`;
  - **não guarda o texto enviado nem o gerado** (D5).
- **Leitura:** dono e gestor veem o uso da imobiliária; o corretor vê o dele. A gravação é só pela função.
- **Funções:**
  - `privado.ia_pode_usar(org)` confere o limite do mês (D3);
  - `ia_registrar(...)` grava a chamada, chamada pelo servidor depois da resposta.
- **Configuração:** `organizacoes.ia_limite_mes` (padrão D3) e um interruptor geral por variável de ambiente (`IA_ATIVA`).

### 1.2 Preço, mercado e previsão (0037)

- **`mercado_comparaveis(cidade, bairro, tipo_imovel, tipo_negocio, quartos)`:**
  - `security definer`;
  - devolve **só agregados**: quantidade, mediana, faixa do 1º ao 3º quartil e valor por m² quando houver área;
  - usa os imóveis ativos de **todas** as imobiliárias, nunca linhas individuais;
  - com menos de 5 comparáveis devolve só a quantidade (D6).
- **`mercado_demanda(...)`:** quantos pedidos ativos procuram aquele perfil e a faixa de valor máximo deles (agregado, mesmo mínimo).
- **`financeiro_previsao(dias)`:** entradas e saídas previstas no razão por semana, mais o saldo projetado. Só para dono, gestor e financeiro (mesma conferência de `financeiro_fluxo`).

Os próximos passos (item 3) e o resumo do atendimento (item 4) **não precisam de migração**: leem as tabelas da Fase 2 pela RLS do usuário.

---

## 2. Como a IA é chamada (gateway)

- **Só no servidor:** rotas em `app/api/ia/*` chamam `modules/intelligence/servicos/gateway.ts`. Nenhuma chave vai para o navegador.
- **SDK oficial** `@anthropic-ai/sdk`.
  - **Modelo:** `claude-opus-5-5` (D2).
  - **Formato:** respostas em formato estruturado (JSON com as 3 versões), validadas antes de mostrar.
  - **Recusas:** tratamento de recusa do modelo, com plano B do próprio servidor.
- **Antes de enviar:**
  - o caso de uso monta o contexto com dados já lidos **com o cliente do usuário** (RLS), nunca com a service role;
  - `limparDadosPessoais()` tira telefone, e-mail, CPF/CNPJ e troca o nome do cliente por "o cliente" (D4).
- **Depois:** registra tokens, custo e situação em `ia_uso`. Erro, recusa ou limite viram uma mensagem amigável e o botão "Copiar prompt" (modo de hoje) como saída.
- **Prompts versionados** em `modules/intelligence/prompts/` (texto em português, sem dados no meio do texto fixo, para aproveitar cache).
- **Testes sem custo:** o gateway aceita um cliente falso no Vitest. Chamada real só na validação de cada etapa, com o seu OK (gasta créditos).

---

## 3. Telas (todas com escolhas padronizadas)

| Onde | O que aparece | Escolhas |
|---|---|---|
| Hub → imóvel / Meus imóveis → imóvel | "Gerar textos" → 3 cartões (Instagram, Portal, WhatsApp) com "Copiar" e "Usar no anúncio" | Tom: **Família / Investidor / Primeiro imóvel / Alto padrão / Neutro**; tamanho: **Curto / Médio**; "Gerar de novo" |
| Visão geral (e Agenda) | **O que fazer hoje**: até 10 itens por prioridade, cada um com o motivo e um botão ("Mandar mensagem", "Registrar retorno", "Ver proposta", "Ver cobrança") | Filtro: **Hoje / Esta semana**; "Feito" e "Adiar 1 dia" |
| Painel do lead / negociação | "Rascunhar mensagem" e "Resumir atendimento" | Objetivo da mensagem: **Retomar contato / Confirmar visita / Pedir retorno da visita / Enviar imóveis novos / Lembrar proposta**; o envio é sempre pelo `wa.me` |
| Imóvel (cadastro e detalhe) | **Preço e mercado**: faixa dos parecidos, quantos pedidos procuram esse perfil e onde o preço do imóvel cai na faixa | — (só leitura); "poucos dados" abaixo de 5 comparáveis |
| ERP → Fechamento | **Próximos 90 dias**: entradas e saídas previstas por semana e saldo projetado | Período: **30 / 60 / 90 dias** |
| Equipe (dono) | Uso de IA do mês: quantos textos, por quem, limite | — |

---

## 4. Etapas de execução

| Etapa | Conteúdo | Migração | Validação para seguir |
|---|---|---|---|
| 1 | Gateway de IA + `ia_uso` + limite por imobiliária + corte de dados pessoais + modo prompt quando não há chave | 0036 | Vitest com cliente falso (limite, corte de dados, recusa, erro, registro); em transação: corretor vê só o próprio uso, outra organização não vê; com a chave (se D1 = sim): 1 chamada real registrada |
| 2 | Textos do anúncio no Hub e no imóvel (tom e tamanho em botões, "Usar no anúncio") | — | Navegador: gerar, trocar o tom, usar no anúncio (grava só com o clique), contador do mês; sem chave, cai no "Copiar prompt" |
| 3 | O que fazer hoje (regras, sem IA) na Visão geral e na Agenda | — | Vitest com os cenários (lead parado, visita sem retorno, proposta vencendo, cobrança atrasada); navegador com os dados de teste |
| 4 | Mensagem de retorno e resumo do atendimento (IA) no painel do lead | — | O texto enviado à IA não tem telefone, e-mail nem documento (teste de `limparDadosPessoais`); a mensagem só sai pelo `wa.me` com clique |
| 5 | Preço e mercado (comparáveis) + previsão de caixa de 90 dias | 0037 | Em transação: agregados batem com consulta direta; abaixo de 5 comparáveis não aparece valor; previsão = soma dos previstos do razão; corretor não vê a previsão |
| 6 | Documentos (ARCHITECTURE, DATA-DOMAIN-MAP, DEVELOPMENT-STANDARDS) + isolamento com `ia_uso` + relatório da fase | — | Sua revisão |

**Se D1 ainda não estiver autorizado:** as etapas 3 e 5 não usam IA e podem vir antes; as etapas 1, 2 e 4 ficam prontas no modo prompt e ganham a IA quando a chave for cadastrada.

---

## 5. Testes

- **Vitest:**
  - gateway com cliente falso: limite, recusa, erro, formato inválido, registro de custo;
  - `limparDadosPessoais` (telefones em vários formatos, e-mail, CPF/CNPJ, nome);
  - montagem dos prompts (sem dado pessoal, tom e tamanho certos);
  - regras do "O que fazer hoje" (prioridade, datas em São Paulo, adiar);
  - agregados de preço (mediana, quartis, mínimo de amostra).
- **Banco:**
  - um teste em transação desfeita por migração;
  - `isolamento_organizacoes.sql` ganha `ia_uso`, mais um cenário: os agregados de mercado não devolvem linha de outra imobiliária.
- **Navegador:** conta de teste (dona): gerar textos, usar no anúncio, lista do dia, rascunho de mensagem, preço e mercado, previsão de caixa. Dados de teste entram no inventário para apagar no fim.
- **Custo da validação:** cada etapa com IA faz poucas chamadas reais (estimativa na D2), só depois do seu OK.

---

## 6. Decisões (preciso da sua escolha)

| # | Pergunta | Recomendação |
|---|---|---|
| D1 | **Contratar a API da Anthropic** (serviço pago, cobrado por uso) para a IA rodar dentro do BID? | **Sim**. Você cria a conta em console.anthropic.com, define um teto de gasto lá e cadastra a chave como `ANTHROPIC_API_KEY` na Vercel (eu não manuseio a chave). Enquanto isso não acontece, o BID segue no modo prompt de hoje e as partes sem IA avançam |
| D2 | **Modelo de IA** | **Claude Opus 5.5** (`claude-opus-5-5`): melhor texto em português. Estimativa: cerca de US$ 0,05 (≈ R$ 0,30) por geração de 3 textos (≈ 1.500 tokens de entrada e 2.500 de saída, a US$ 4 / US$ 20 por milhão). Alternativa mais barata, se o volume crescer: Claude Haiku 5.5 (cerca de 40× menos por geração, texto mais simples). A escolha é sua |
| D3 | **Limite de uso por imobiliária** (custo, já que não há planos) | **100 gerações por mês por imobiliária** (≈ R$ 30 no pior caso), ajustável pelo administrador; ao chegar no limite, aviso e "Copiar prompt" |
| D4 | **Dados pessoais enviados à IA** | **Nunca** telefone, e-mail, CPF/CNPJ nem endereço do cliente ou do proprietário; nome do cliente trocado por "o cliente"; do imóvel vão só as características e o bairro |
| D5 | **Guardar o texto gerado?** | **Não**: `ia_uso` guarda só quem, quando, tipo, tokens e custo. O texto vai para a tela e só entra no anúncio se o corretor clicar "Usar" |
| D6 | **Preço e mercado com a base do próprio BID** (agregado de todas as imobiliárias, nunca linha individual, mínimo de 5 comparáveis)? | **Sim**. Sem dados externos (portais e índices pagos ficam para decisão à parte) |
| D7 | **Assistente de conversa livre** ("pergunte ao BID" sobre clientes e finanças) nesta fase? | **Não**. Custo maior, risco de resposta errada sobre dinheiro e de expor dados. Rever depois de medir o uso das etapas 2 e 4 |
| D8 | **Onde o corretor vê a IA** | **Botões dentro das telas que já existem** (imóvel, lead, Visão geral), sem área nova "Intelligence" no menu |

---

## 7. Riscos

| Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|
| Custo fora do controle | Baixa | Médio | Limite por imobiliária (D3), teto de gasto no console da Anthropic, registro de custo em `ia_uso`, interruptor `IA_ATIVA` |
| Texto com informação inventada (metragem, vaga, condomínio) | Média | Médio | Prompt só com os dados do cadastro e a ordem de não inventar; o corretor revisa e só "Usar" grava; aviso "confira antes de publicar" |
| Dado pessoal enviado a terceiro (LGPD) | Baixa | Alto | `limparDadosPessoais` testado; contexto montado só com o que a RLS deixa ler; nada de service role no gateway; conferir os termos de uso de dados da Anthropic na contratação |
| Preço "da base" enganoso com poucos imóveis | Alta | Médio | Mínimo de 5 comparáveis; mostrar a quantidade; texto "referência da base do BID, não é avaliação" |
| Chave vazada | Baixa | Alto | Só variável de ambiente do servidor, nunca `NEXT_PUBLIC_`, nunca em arquivo versionado; rotacionar no fim do projeto |
| IA fora do ar ou recusa | Média | Baixo | Mensagem amigável + "Copiar prompt"; nada no fluxo depende da IA para seguir |
| Lista do dia virar ruído | Média | Baixo | Máximo de 10 itens, prioridade fixa, "Adiar 1 dia" e "Feito" |

---

## 8. Registro de execução

| Etapa | Migração | Observações |
|---|---|---|
| — | — | Plano escrito e **aprovado em 05/12** (D1–D8 conforme a recomendação) |
| 1 | 0036 | 05/12: `ia_uso` + `organizacoes.ia_limite_mes` (100) + `ia_uso_mes()` + `ia_registrar()`; teste em transação 20/20 antes e depois de aplicar. Gateway `modules/intelligence/servicos/gateway.ts` (Opus 5.5, JSON com formato fixo, corte de dados pessoais, registro sem texto) e `GET /api/ia/uso`; Vitest 21 (cliente falso). Em produção `/api/ia/uso` responde `ativa: true`, 0/100, mas a chave na Vercel é antiga e inválida (ver Etapa 2, RSK-117) |
| 2 | — | 05/12: `modules/intelligence/prompts/anuncio.ts` (texto fixo, tons e tamanhos, sem endereço/proprietário), `POST /api/ia/anuncio`, `PATCH /api/imoveis/[id]/descricao` e o componente `TextosAnuncio` no Hub e no cadastro do imóvel; Vitest 229. Navegador (dona): painel, tom, contador 0/100, "Copiar prompt" sem telefone/rua, "Usar no anúncio" grava (200), outra conta 404. 06/12: com a chave nova, chamada real ok (11,7 s, US$ 0,022) e "Usar no anúncio" gravou pela tela (R-35) |
| 3 | — | 06/12: `modules/intelligence/regras/hoje.ts` (regras puras, Vitest 13), `GET /api/hoje` (RLS do usuário), componente `OQueFazerHoje` na Visão geral e na Agenda; `?aba=` no CRM e no ERP para os botões. "Feito"/"Adiar" no aparelho (RSK-125). Navegador ok (R-36); cobrança atrasada e retorno combinado só no Vitest (NAV-49) |
| 4 | — | 06/12: `modules/intelligence/prompts/atendimento.ts` (contexto sem nome/contato, marcador {nome} trocado só no servidor depois da resposta), `POST /api/ia/atendimento` (mensagem/resumo, RLS do usuário, nada gravado), componente `AssistenteLead` no painel do lead (5 objetivos em botões, "Abrir no WhatsApp" e "Copiar"). Vitest 252; real ok (R-37). Só no painel do lead (RSK-129) |
| 5 | 0037 | 10/12: funções `mercado_comparaveis` (bairro → cidade+quartos → cidade, para no 1º nível com 5+), `mercado_demanda` e `financeiro_previsao` (30/60/90, semana a semana, só dono/gestor/financeiro); `POST /api/mercado`, `GET /api/financeiro/previsao`; "Ver preço e mercado" no formulário do imóvel (abaixo do Valor) e "Próximos dias" no ERP → Fechamento. Teste SQL 17/0 (desfeito), Vitest 263, navegador ok (R-38). Riscos RSK-130..132, NAV-50 |
| 6 | — | 10/12: isolamento com `ia_uso` e cenário (8) (IA, previsão e mercado): 0 vazamentos (R-39); ARCHITECTURE, DATA-DOMAIN-MAP e DEVELOPMENT-STANDARDS atualizados; [FASE-5-RELATORIO.md](FASE-5-RELATORIO.md). Riscos RSK-133/134 |
