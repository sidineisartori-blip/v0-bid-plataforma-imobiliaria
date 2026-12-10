# BID — Relatório da Fase 5 (Intelligence)

> **Fase 5 entregue em 2026-12-10** (etapas 1 a 6), aguardando a aprovação do usuário.
> Período: 2026-12-05 a 2026-12-10. Plano: [FASE-5-PLANO.md](FASE-5-PLANO.md) (decisões D1–D8 conforme a recomendação; registro de execução na §8).
> Ambiente: banco atual `glybcgawwsmztrkrnajx` (decisão do usuário), app em produção na Vercel.
> O site antigo (www.bid.app.br / `zdlbgciogphjsbmjudze`) **não foi tocado**.
> Riscos, pendências e itens a validar: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md).

---

## 1. Resumo

A IA passou a rodar dentro do BID. Antes, o Hub só montava um texto para o corretor colar no claude.ai. Agora a IA escreve os textos do anúncio, rascunha a mensagem de retorno para o cliente e resume o atendimento. Tudo passa por um gateway único no servidor, com limite de 100 usos por mês por imobiliária e sem dados pessoais do cliente.

As partes em que errar sai caro ficaram **por regra, sem IA**: a lista "O que fazer hoje", o preço pelos imóveis parecidos e a previsão de caixa.

Nada do que é protegido mudou:

- **Matching e distribuição de comissões:** intactos. Nenhuma função ou regra deles foi tocada.
- **Login:** não mudou.
- **RLS:** nenhuma política foi enfraquecida nem removida.
  - `ia_uso` nasceu com leitura só da própria organização e gravação só por função.
  - As funções de mercado passam por cima da RLS apenas para **contar** e devolvem só totais (D6).
- **Migrações:** 0036 e 0037, aditivas, cada uma com backup, teste em transação desfeita e script de reversão.
- **A IA nunca age sozinha:**
  - Não envia, não assina, não muda negócio e não move dinheiro.
  - O texto só entra no anúncio com "Usar no anúncio" e "Salvar".
  - A mensagem só sai pelo `wa.me`, com o clique do corretor.
- **Chave da Anthropic:** cadastrada pelo usuário na Vercel (D1). O agente nunca viu o valor.
- **Fluxo do corretor:** tudo em botões (tom, tamanho, objetivo da mensagem, Feito/Adiar, período 30/60/90). Não há campo de texto livre para a IA (D7: sem assistente de conversa).

O que passou a existir:

1. **Textos do anúncio (IA):** no Hub e no formulário do imóvel. São 5 tons e 2 tamanhos e geram título, texto para portal, Instagram e WhatsApp. "Usar no anúncio" põe o texto na descrição. Quando a IA falha, aparece "Copiar prompt".
2. **O que fazer hoje (regra):** fica na Visão geral e no CRM → Agenda e lista até 10 itens por prioridade:
   - visita sem retorno e visita de hoje;
   - proposta vencendo;
   - cobrança atrasada;
   - retorno combinado;
   - lead parado;
   - documentos faltando.

   Cada item tem o botão da ação, mais Feito e Adiar 1 dia.
3. **Mensagem de retorno e resumo do atendimento (IA):** no painel do lead.
   - 5 objetivos em botões.
   - "Abrir no WhatsApp" e "Copiar".
   - O resumo traz o próximo passo.
4. **Preço e mercado (regra, 0037):** no formulário do imóvel.
   - A faixa de preço dos imóveis parecidos aparece só com 5 ou mais.
   - Mostra onde o valor pedido fica nessa faixa e quantos pedidos ativos procuram esse tipo.
   - A tela diz "referência da base do BID, não é avaliação".
5. **Próximos dias (regra, 0037):** no ERP → Fechamento. Saldo de hoje e o que entra e sai semana a semana em 30, 60 ou 90 dias, com aviso se o caixa ficar negativo. Só o dono, o gestor e o financeiro veem.

**Custo real medido:** cerca de US$ 0,02 por uso (1.209 tokens de entrada e 881 de saída nos textos do anúncio). O anúncio leva 11,7 s; o resumo, 5,5 s. No pior caso, 100 usos por mês dão cerca de US$ 2 a 5 por imobiliária.

---

## 2. Etapas e entregas

| Etapa | Entrega | Migração | Commits |
|---|---|---|---|
| 1 | Gateway de IA, `ia_uso` com limite por imobiliária, corte de dados pessoais, `/api/ia/uso` | 0036 | `80ba234`, `5f2a986` |
| 2 | Textos do anúncio no Hub e no imóvel, "Usar no anúncio" | — | `63d70d6`, `aba69b2`, `afba9c2`, `5f83036` |
| 3 | O que fazer hoje (regras) na Visão geral e na Agenda; `?aba=` no CRM e no ERP | — | `1b5b1bd`, `cb13410` |
| 4 | Mensagem de retorno e resumo do atendimento no painel do lead | — | `3c4133c`, `cf34835` |
| 5 | Preço e mercado + previsão de caixa | 0037 | `df05bea`, `5de450e` |
| 6 | Isolamento com `ia_uso` e as funções novas, documentos e este relatório | — | este commit |

---

## 3. Banco de dados

**Migrações aplicadas:** 0036 e 0037, aditivas. Para cada uma:

- backup lógico local em `BD/backups/antes-003x-*.json`;
- teste em transação desfeita antes de aplicar;
- script de reversão em `supabase/reversao/`.

**0036 — uso de IA:**

- Tabela `ia_uso`. Guarda só metadados: quem, quando, caso, modelo, tokens, custo e situação. **Nunca o texto** (D5).
- Coluna `organizacoes.ia_limite_mes`, com padrão 100 (D3).
- Funções `ia_uso_mes()` (usados, limite, meus) e `ia_registrar()`.
- Contam no limite só os usos com resultado `ok` e `recusado`; erro e limite atingido não contam.

**0037 — mercado e previsão (só funções):**

- `mercado_comparaveis`: procura do mais parecido para o mais amplo (bairro, depois cidade com quartos ±1, depois cidade) e para no primeiro nível com 5 ou mais. Devolve quantidade, mediana, quartis e valor por m².
- `mercado_demanda`: pedidos ativos e a faixa do valor máximo que aceitam.
- `financeiro_previsao(30|60|90)`: previstos do razão por semana, mais o saldo projetado. A permissão é a mesma do fluxo de caixa (`org_financeira`).
- Auxiliares `privado.txt_norm` (sem acento e sem maiúscula) e `privado.negocio_norm` (Venda = Comprar; Locação = Alugar).

**Nenhuma tabela existente mudou de política.** Não houve eventos nem jobs novos.

---

## 4. Testes

| Tipo | Resultado |
|---|---|
| Vitest | **263 testes** passando (eram 200 no fim da Fase 4): corte de dados pessoais, custo, gateway com cliente falso (desligada, limite, recusa, JSON inválido, erro), prompts do anúncio e do atendimento, "O que fazer hoje" (13 cenários), mercado e previsão |
| Banco, em transação desfeita | `ia_uso` 20/20 · mercado e previsão 17/17 |
| Isolamento entre organizações | `supabase/tests/isolamento_organizacoes.sql` agora cobre **24 tabelas** (+ `ia_uso`) e o cenário (8). Rodado em 10/12: **0 vazamentos**. `ia_uso` de todos os donos × outras organizações: 0 de 9 linhas. `ia_uso_mes` e `financeiro_previsao` de cada dono batem com os números só da própria organização (0 diferenças). `mercado_*` não devolve nenhuma coluna `uuid` e devolve 1 linha de agregados. Cenários (1) a (7) seguem com 0 vazamentos |
| IA real (produção) | Textos do anúncio em 11,7 s. Resumo em 5,5 s (citou visita, proposta e "ligar depois das 18h"). Mensagem pela tela abriu o `wa.me`. O texto enviado à IA **não tinha** o telefone nem o nome do cliente, mesmo com telefone numa nota |
| Navegador (produção, conta "CORRETOR TESTE BID" como dona) | "Usar no anúncio" grava a descrição (imóvel de outro corretor: 404); "O que fazer hoje" com 4 itens na ordem, Feito/Adiar persistem; assistente do lead; Fechamento → Próximos dias = banco (saldo R$ 16.697,40; a pagar R$ 4.500 em 90 dias); Preço e mercado no imóvel de teste ("menos de 5") |
| Build, tipos e lint | Sem erros (avisos antigos do formulário do imóvel; a carga da previsão usa o mesmo padrão do Fechamento) |

---

## 5. Desvios do plano (documentados)

- **A chave antiga na Vercel era inválida** (Etapa 2). O relatório da Etapa 1 dizia "a chave já está cadastrada", mas era a variável de junho, que estava sem uso. O usuário trocou a chave e fez o redeploy, e a IA real funcionou (R-35).
- **Mensagem e resumo só no painel do lead** (Etapa 4). O plano citava também a negociação. Na parceria o histórico é dividido e o cliente pode ser do parceiro, então ficou de fora de propósito (RSK-129).
- **Feito/Adiar do "O que fazer hoje" ficam no aparelho**, sem migração, como o plano previa (RSK-125).
- **Nome do cliente:** o corte troca cada parte do nome em todo o texto. Um nome que também é palavra comum some também onde aparece como palavra (RSK-128). A saudação usa o marcador `{nome}`, trocado só no servidor depois da resposta.
- **Funções de mercado em `security definer`.** Precisam contar imóveis e pedidos de todas as imobiliárias. Por isso devolvem só agregados e só com 5 ou mais (RSK-130).

---

## 6. Pendências e riscos

Tudo está no inventário [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) (RSK-117..134, NAV-49/50, R-35..39). Os principais:

- **Termos de uso de dados da Anthropic:** conferir na conta contratada (retenção e treino) antes de abrir para todos os corretores.
- **Teto de gasto no console da Anthropic:** confirmar que está definido, além do limite de 100 por imobiliária no BID.
- **Faixa de preço vista na tela** e os blocos novos no celular (NAV-50). Cobrança atrasada e retorno combinado no "O que fazer hoje" pelo navegador (NAV-49).
- **Base pequena:** com 59 imóveis, quase só Jacarezinho tem 5 ou mais parecidos. O bairro quase nunca está preenchido, e o valor da base é o anunciado, não o de venda (RSK-131).
- **Previsão só do que foi lançado** (RSK-132).
- **Uso de IA da organização na tela Equipe** (opcional no plano): não entrou. O contador aparece em cada botão de IA ("x de 100 este mês").
- **Herdado das fases anteriores:**
  - testes com equipe e no celular (NAV-34..48);
  - tipos do banco não regenerados (RSK-116);
  - índice `lancamentos_origem_uniq` (RSK-85);
  - dados de teste RSK-78…127, que só podem ser apagados com a confirmação do usuário;
  - troca de credenciais no fim do projeto.

---

## 7. Próximo passo sugerido

1. **Revisão do usuário da Fase 5.** Conferir os termos e o teto de gasto da Anthropic.
2. **Rodada de testes com equipe e no celular** (NAV-34..50) e limpeza dos dados de teste, com confirmação.
3. **Antes da virada do domínio:** regenerar os tipos do banco, decidir sobre o índice legado, trocar credenciais, ligar o 2FA e a proteção de senha vazada.
