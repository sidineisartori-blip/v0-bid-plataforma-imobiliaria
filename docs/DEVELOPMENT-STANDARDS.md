# BID — Padrões de Desenvolvimento

> Regras obrigatórias para qualquer código novo e para todo código antigo que for alterado.
> Princípio: **crescer em funcionalidades sem crescer em complexidade.**
> Última revisão: 2026-12-11 (homologação H9: §7 e §9). Antes: 2026-12-10 (fim da Fase 5).

---

## 0. Princípio de produto: o fluxo do corretor é simples

> Decisão do usuário (03/12/2026), vale para **toda** tela, rota e regra nova.

- O fluxo do corretor deve ser **o mais simples e objetivo possível**.
- **Escolhas padronizadas em vez de campos editáveis:** botões, opções fechadas e um valor padrão já marcado.
- **Texto livre só quando não houver como padronizar**, e sempre **opcional** e escondido atrás de um link ("+ Adicionar detalhe").
- Antes de criar um campo de texto, pergunte: dá para virar 3 a 6 opções? Se sim, vira opção.
- Na tela: `Escolhas` (escolha única ou várias) e `DetalheOpcional` em `components/ui/Escolhas.tsx`. As listas ficam em **uma constante só** no módulo (`modules/crm/regras/opcoes.ts`, `COMBINADOS_PARCERIA` em `modules/core/parcerias/regras/contraproposta.ts`).
- A resposta continua gravada como texto na coluna que já existia (`juntarEscolhas` / `motivoEscolhido`), então os registros antigos seguem válidos sem migração. Quando a opção precisar de regra (filtro, relatório), grave a chave em coluna com `check`, como `motivo_perda`.
- Campo obrigatório só quando a regra exige; o detalhe de "Outro" nunca é obrigatório.

---

## 0.1 Antes de escrever código

> Multi-tenant: desde a Fase 1, todo registro de negócio tem `org_id`, preenchido pelo gatilho `privado.tg_org_responsavel` a partir de `corretor_id` (não grave `org_id` à mão). Leituras do usuário usam o cliente do usuário e o RLS isola por organização. Políticas novas seguem o padrão `org_*` de [FASE-1-PLANO §13.1](FASE-1-PLANO.md#131-rls-de-escrita-por-papel-substitui-o-exemplo-de-5), com `privado.tenho_papel(org, papeis)`. Estar autenticado **não** é autorização suficiente: confira o papel do membro. (`organizacaoAtual()` só será criada quando houver usuário em mais de uma organização.)

1. Leia [ARCHITECTURE.md](ARCHITECTURE.md) e [DATA-DOMAIN-MAP.md](DATA-DOMAIN-MAP.md).
2. **Já existe um módulo, serviço ou componente que faz isso?** Procure em `modules/`, `lib/` e `components/bid/`. Reutilize antes de criar.
3. Identifique o impacto em outros módulos e nas permissões (RLS).
4. Ao terminar, atualize a documentação se a arquitetura, uma entidade ou uma regra mudou.
5. Rode `npm run lint`, `npx tsc --noEmit` e os testes do módulo.

---

## 1. Onde cada coisa mora

| Tipo de código | Lugar | Pode acessar o banco? | Pode usar React? |
|---|---|---|---|
| Regra de negócio pura (cálculo, validação, decisão) | `lib/<dominio>.ts` (hoje) e `modules/<m>/regras/` (alvo) | **Não** | **Não** |
| Serviço (lê/grava + aplica regras) | `lib/<dominio>.ts`, ou rota em `app/api` (hoje); `modules/<m>/servicos/` (alvo) | Sim, no servidor | Não |
| Página | `app/**/page.tsx`: Server Component fino que busca dados via serviço e renderiza | Só via serviço | Sim |
| Componente de UI | `components/<dominio>/` (hoje) e `modules/<m>/componentes/` (alvo) | **Não**, exceto realtime e leitura simples já existentes | Sim |
| Componente visual genérico | `components/bid/` (design system) | Não | Sim |
| Hook | `hooks/` (genérico) ou `modules/<m>/hooks/` | Só via rota ou serviço | Sim |
| Tipos | `types/bid.ts` (hoje); tipos gerados do banco + `modules/<m>/tipos.ts` (alvo) | — | — |

**Referências de bons exemplos no código atual:** `lib/matching.ts`, `lib/distribuicao.ts`, `lib/tipos-imovel.ts`; e, no formato-alvo, `modules/core/pessoas/` (regras + serviços + testes) e `modules/eventos/` (regras, processador e consumidores).

---

## 2. Acesso ao banco (Supabase)

- **Um lugar para cada cliente:**
  - navegador: `lib/supabase/client.ts`;
  - servidor com o usuário: `lib/supabase/server.ts`;
  - servidor com a service role: `clienteAdmin()` em `shared/supabase/admin.ts` (também reexportado por `lib/supabase/rota.ts`).
- **Proibido** ler `SUPABASE_SERVICE_ROLE_KEY` fora de `shared/supabase/admin.ts`. O ESLint barra (regra `no-restricted-syntax`) e o CI falha.
- **Service role só depois de validar quem chama.** `usuarioDaRequisicao()`, `sessaoAdmin()`, `cronAutorizado()` ou a assinatura do webhook vêm **antes** de qualquer consulta privilegiada.
- **Inventário de liberação sempre em dia.** Todo risco, ressalva, limitação, tela não testada, configuração pendente ou validação posterior vai para `docs/FINAL-RELEASE-READINESS.md` no commit da etapa. Item só sai com evidência (§9). Build verde ou API respondendo não resolvem item.
- **Rota de cron nova = job no Supabase.** Criar `/api/cron/<rota>` com `cronAutorizado()` e agendar numa migração: `select cron.schedule('bid-<rota>', '<cron UTC>', $select privado.chamar_rota_cron('<rota>')$)`. O segredo vem do Vault; nunca em arquivo.
- **Leitura do usuário usa o cliente do usuário**, para que o RLS faça o isolamento. Não use a service role "para facilitar".
- **Escrita com efeito colateral** (mover funil, aceitar match, fechar negócio, financeiro) acontece **em rota ou serviço de servidor**, nunca direto do componente.
- **`select` com colunas explícitas** nas listagens e em tudo o que é público. `select('*')` só em telas de edição do próprio registro.
- **Paginação obrigatória** em listagens que podem passar de 100 itens: `.range(de, ate)` com `count: 'exact'` no servidor. Não carregue tudo para filtrar no navegador.
- **Consultas independentes** vão em `Promise.all`.
- **Banco versionado:** todo SQL novo vai para `supabase/migrations/NNNN_nome.sql` (próximo número livre), com o script de reversão em `supabase/reversao/` e o cabeçalho explicando o quê e o porquê. Roteiro de cada migração:
  1. backup lógico JSON local (fora do git) das tabelas públicas;
  2. rodar a migração **e os testes** numa transação que termina em erro/rollback;
  3. aplicar; conferir os advisors de segurança; regenerar `shared/supabase/database.types.ts`;
  4. rodar `supabase/tests/isolamento_organizacoes.sql` se a mudança toca RLS.
  - Migrações **aditivas**. Nada destrutivo sem aprovação explícita.
  - Funções auxiliares de permissão ficam no esquema `privado` (fora da API), com `search_path = ''`; funções de gatilho sem EXECUTE para `public/anon/authenticated`.
  - Toda tabela nova nasce com RLS ativo e política explícita, ou documenta por que é só da service role.

---

## 3. Componentes e UI

- Use **`components/bid/ui.tsx`**: `Pagina`, `CabecalhoPagina`, `Card`, `CardCabecalho`, `Botao`, `BotaoLink`, `Badge`, `Indicador`, `Alerta`, `EstadoVazio`, `Skeleton`. Para campos de dinheiro, use `components/bid/CampoReais.tsx`.
- **Cores só por token:** `var(--bid-primary)` e afins. Proibido hex solto em código novo. Única exceção: peça desenhada em canvas (arte do post), que não lê CSS — as cores ficam numa constante só (`PALETA_ARTE` em `modules/site/regras/arte.ts`).
- **Imagem de outro endereço desenhada em canvas** passa por `urlParaCanvas()` (otimizador do Next, mesma origem); direto, o navegador bloqueia o "Baixar" (CORS).
- **Limite de tamanho:** acima de **300 linhas**, divida. Componentes acima de 450 linhas (lista no ARCHITECTURE §2.2) são divididos quando forem alterados.
- **Um componente, uma responsabilidade.** Formulário, lista e modal ficam em arquivos separados.
- **Estados obrigatórios** em toda tela que busca dados:
  - carregando: `Skeleton` ou `ListaCarregando`;
  - vazio: `EstadoVazio` com uma ação;
  - erro: `Alerta tom="perigo"` com o que fazer.
- **Responsivo:** teste em 360px. Grades com `auto-fit` ou breakpoints, e alvos de toque com pelo menos 40px.
- **Acessibilidade:**
  - todo botão só com ícone leva `aria-label`;
  - campos têm `label`;
  - foco visível (já global);
  - abas usam `role="tab"`.
- **Campos por tipo de imóvel:** use `regrasDoTipo()` de `lib/tipos-imovel.ts`. Nunca repita a lógica de "terreno não tem quartos".

---

## 4. Hooks e estado

- **`useEffect` só para sincronizar com algo externo:** realtime, `localStorage`, eventos do navegador.
  - Dado derivado se calcula na renderização (ou com `useMemo`).
  - Dado do servidor vem do Server Component ou da rota.
- **Estado local otimista**, como no CRM: atualiza na hora, reverte em caso de erro e chama `router.refresh()`.
- **Realtime:** um canal por recurso, com `removeChannel` no cleanup e cliente memoizado (`useMemo(() => createClient(), [])`).
- **Sem bibliotecas de estado global** (Redux, Zustand) até haver necessidade comprovada.

---

## 5. Tipagem

- `strict` ligado; **`any` é proibido** (o ESLint acusa como erro). Use `unknown` e estreite o tipo.
- `as unknown as X` só na fronteira com o banco, até os tipos gerados chegarem, e com um comentário explicando o motivo.
- Tipos do domínio no arquivo do domínio. Nada de "tipos genéricos" que ninguém usa.
- Valores fixos (status, etapas, tipos) ficam em **uma constante só**, como `ETAPAS` em `lib/kanban.ts`.

---

## 6. Validação e formulários

- **Escolha padronizada primeiro** (§0). Formulário com texto livre obrigatório precisa de justificativa no PR.

- **Toda rota valida a entrada no servidor**, mesmo que o formulário já valide.
  - Para rotas novas, use **zod** (já instalado): `const dados = Esquema.parse(await req.json())`.
  - Resposta 422 com mensagem em português.
- No formulário:
  - `required`/`pattern` nativos para o básico;
  - mensagens perto do campo;
  - o botão de salvar mostra "Salvando…" e fica desabilitado.
- **Dinheiro:** `CampoReais` (reais inteiros) ou `MoneyInput` (centavos, no ERP). Nunca `<input type="number">` para valor monetário.
- **Datas:** ISO no banco; `toLocaleDateString('pt-BR')` só na exibição.

---

## 7. Erros e logs

- Rotas retornam `{ error: string }` com o status HTTP certo: 400 entrada, 401 sem login, 403 sem permissão, 404, 409 conflito, 422 validação, 500.
- Nunca devolva para o cliente a mensagem crua do Postgres nem a stack. Registre com `console.error('[modulo] contexto:', erro)`.
- Efeito colateral que pode falhar (WhatsApp, e-mail, aviso) **não derruba** a operação principal. Caminho preferido: um **consumidor de evento** em `modules/eventos/consumidores/` (idempotente, com retentativa e monitor em Admin → Eventos). Enquanto o fluxo não migra, use `.catch` com log.
- Ação sensível (financeiro, permissões, exclusão, acesso de admin a uma organização) grava `audit_log`.
- Em rota pública, envio e processamento que o cliente não precisa esperar vão em `after(() => ...)` (H7): a resposta não espera e-mail, WhatsApp, matching nem a fila de eventos.
- Log **sem dado pessoal**: nada de corpo de resposta de terceiros que repita e-mail ou telefone; registre status e tipo do erro (H7, N-29).
- Quem precisa saber se o e-mail saiu confere o retorno de `sendEmail` (`true` só quando o Resend aceitou).
- Datas de negócio ("hoje", vencimento, mês) sempre no dia de Brasília: `diaSP()` em `lib/vencimento.ts` ou `hojeSP()`; nunca `new Date().setHours(0)` no servidor (UTC).

---

## 8. Segurança

- Segredos só em variáveis de ambiente do servidor. **Nada de `NEXT_PUBLIC_` para chaves.**
- Links públicos por **token** (`autorizar`, `avaliar`, `portal`, `ficha`) usam UUID aleatório, servem só ao que o token permite e ficam no `robots.txt` como `Disallow`.
- **URL absoluta** sempre por `SITE_URL` (`lib/site-url.ts`). Nunca escreva domínio fixo no código.
- Mensagem a cliente (WhatsApp, e-mail) só com opt-in registrado, respeitando o opt-out.
- **IA:**
  - só pelo gateway (`gerarComIA` em `modules/intelligence/servicos/gateway.ts`); nenhuma rota chama a Anthropic direto;
  - recebe apenas dados que o usuário pode ler;
  - nunca executa sozinha envio, assinatura, mudança de negócio ou movimentação financeira: sempre exige confirmação humana;
  - o contexto é montado com o cliente do usuário (RLS) e passa por `limparDadosPessoais` (telefone, e-mail, documento) + troca do nome do cliente; endereço não entra no prompt;
  - saída sempre em JSON com esquema (`output_config.format`) e validada por zod; falha, recusa ou limite mostram "Copiar prompt" em vez de erro seco;
  - o texto gerado não é guardado: `ia_uso` registra só metadados e custo; o limite do mês é conferido antes de cada chamada;
  - a chave `ANTHROPIC_API_KEY` fica só na Vercel; depois de trocar, redeploy e testar só com o deploy pronto.

---

## 8.1 Banco: migrações, gatilhos e políticas (aprendido nas Fases 1 a 5)

- **Toda migração:** só aditiva; backup lógico JSON local antes; teste em transação desfeita (`DO` que termina em `raise exception 'RESULTADO …'`); script de reversão em `supabase/reversao/` testado; tipos regenerados em `shared/supabase/database.types.ts`.
- **Simular usuário no teste:** `set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, true)` + `set local role authenticated`; `reset role` depois.
- **Gatilho que depende de quem grava** (`current_user`, RLS de quem grava) é **invoker**. Dentro de `security definer`, `current_user` vira o dono da função (erro real da 0021).
- **Ordem dos gatilhos é alfabética:** use sufixos para garantir a ordem (`trg_*_pessoa` antes de `trg_*_pessoa_sincronizar`). `WITH CHECK` da RLS roda depois dos gatilhos BEFORE.
- **Apertar acesso sem apagar política antiga:** política `as restrictive` nova (padrão da 0021). Remover política antiga é decisão separada.
- **Função de gatilho:** `set search_path = ''`, nomes qualificados, `revoke execute ... from public, anon, authenticated` (o gatilho dispara mesmo sem EXECUTE; o service role precisa de EXECUTE se chamar direto — lição da 0019).
- **Guardas de estado** (ex.: rodada não volta) ficam no banco; uma limpeza de teste que precise desfazer o estado usa `set local session_replication_role = replica` só naquela transação, com a confirmação do usuário.
- **DELETE/DROP** pela ferramenta do Supabase pedem a confirmação do usuário na tela: só com ele presente.
- **Mudança de estado com regra de papel** (comissão, convite, aceite — Fase 3): a tabela não tem política de gravação direta; a tela chama uma função `public.<acao>(...)` `security definer` que confere o papel com `privado.*`, valida o estado de origem e publica o evento. Ação só da plataforma (ex.: `comissao_gerar`) tem `execute` só para `service_role`.
- **Relatório de gestão** (ex.: `painel_equipe`, 0029): função `security invoker` (a RLS de quem chama continua valendo), recusa com `42501` quem não é dono/gestor e filtra `org_id` explicitamente em cada contagem; datas do mês em `America/Sao_Paulo`.
- **Leitura na tela:** dados vêm do cliente do usuário (RLS). O cliente admin só completa o que a RLS esconde de propósito e não é sigiloso (nome do corretor parceiro, título do imóvel), depois de a linha já ter vindo pela RLS.
- **Consumidor de evento que repete uma ação da rota** (ex.: `gerar_comissao` no `negocio.fechado`): a função do banco é idempotente; quem chegar segundo não duplica.
- **Fixture de teste:** confira os `check` da tabela antes (ex.: `propostas.autor` só aceita `cliente`/`proprietario`; etapa antiga `Visita Agendada` com espaço) e use registros existentes do usuário autorizado dentro da transação desfeita.
- **Testar outro papel:** todo usuário em `corretores` já tem membresia (FK de `membros`), então não dá para criar um corretor novo no teste; troque o papel de um membro existente **dentro** da transação desfeita.
- **Nome do corretor:** `corretores.nome` pode ser nulo; use `nome || full_name`.

**Agregados entre organizações (Fase 5):** função `security definer` que só devolve contagem, mediana e quartis, nunca `id`, nome, endereço ou valor de um registro, e só com 5+ na amostra (abaixo disso, só a quantidade). O teste de isolamento confere que a saída não tem coluna `uuid`.

**Dinheiro (Fase 4):**

- **Livro-razão único:** toda entrada e saída da imobiliária é uma linha de `lancamentos`. Nenhuma tela grava nela direto (política restrictive `with check (false)`); só as funções `public.<acao>(...)` do financeiro (D8). Valor em `numeric(14,2)`, sempre positivo; o sinal vem do `tipo`.
- **Nunca apagar nem editar o realizado:** corrigir é **estornar** (lançamento inverso com `estorno_de`, motivo em botões). Previsto pode ser cancelado. O mês fechado é travado por gatilho para todos, inclusive o service role, pelo mês do caixa (`realizado_em`).
- **Efeitos em cadeia na mesma transação:** receber o aluguel lança aluguel, taxa e encargos e cria o repasse na mesma função; desfazer volta tudo junto. Evento é só para avisar (notificação), não para mover dinheiro.
- **Idempotência por origem:** cada lançamento automático tem `origem_tabela` + `origem_id`; a mesma origem não lança duas vezes. Linha do extrato do banco: único por conta + FITID.
- **Datas em São Paulo:** "hoje" é `privado.hoje_sp()` no banco e `hojeSP()` na tela; nada com data futura entra como realizado.
- **Saldo numa data passada:** filtre `saldo_inicial_em <= data` (a conta que ainda não existia não soma — RSK-108).
- **Relatório financeiro:** função `security definer` que confere o papel por dentro (`org_financeira`) e filtra `org_id`; a tela e o CSV leem a mesma função, para os números baterem com o Extrato.
- **CSV para o Excel brasileiro:** BOM UTF-8, separador `;`, vírgula decimal, e texto que começa com `=`, `+`, `-` ou `@` escapado (injeção de fórmula).
- **Arquivo do usuário (OFX):** lido no servidor com limite de tamanho e de linhas, nunca guardado; só o resultado conferido vai para o banco.

## 9. Testes

| Nível | O que | Ferramenta |
|---|---|---|
| Unidade | Regras puras: matching, score, distribuição, tipos de imóvel, comissão, reajuste, identidades, backoff de eventos | Vitest (`lib/**/*.test.ts`, `modules/**/*.test.ts`, `shared/**/*.test.ts`; roda no CI) |
| Banco | Isolamento de RLS (simula `auth.uid()` de usuários diferentes; `isolamento_organizacoes.sql` cobre 24 tabelas, todos os donos × outras organizações nas tabelas das Fases 3 a 5, corretor/assistente sem acesso ao financeiro da própria organização e as funções de IA, mercado e previsão), gatilhos, funções de ação (equipe, carteira, papéis, documentos, aceites, comissões, painel) | Scripts SQL em `supabase/tests/` (terminam sempre em rollback) |
| Integração | Rotas críticas: lead, autorização, aceite, mover funil | Vitest + Supabase de homologação |
| Ponta a ponta | Fluxos principais: cadastro de imóvel, pedido pela home, CRM | Playwright, poucos e estáveis |

Regra: **antes de alterar uma regra de negócio, escreva o teste que fixa o comportamento atual.**

Teste de banco conta **relativo ao que ele mesmo cria** (ou compara com a contagem de antes), nunca o total da tabela: dado real criado depois quebrou 6 testes (N-12, corrigido na H8).

---

## 10. Nomenclatura

- **Domínio em português**, como no código atual: `imoveis`, `solicitacoes`, `corretor_id`, `calcularMatch`.
- Identificadores técnicos da plataforma (`id`, `created_at`, `status`) seguem o padrão do Supabase.
- Arquivos:
  - componentes em `PascalCase.tsx`;
  - regras e serviços em `kebab-case.ts`, ou no nome do domínio (`matching.ts`).
- Funções com verbo: `calcularScore`, `regrasDoTipo`, `carregarNegociacao`.
- Tabelas no plural; colunas em `snake_case`; booleanos começam com `tem_`, `quer_` ou `eh_`, ou são adjetivos (`ativo`).
- Commits em português, no formato `tipo(escopo): descrição` (`feat`, `fix`, `chore`, `docs`), explicando o **porquê** no corpo.

---

## 11. Checklist de pull request

- [ ] O fluxo do corretor usa escolhas padronizadas; texto livre só como detalhe opcional (§0).
- [ ] Reutilizei o que já existia (`components/bid`, `lib/*`, serviços).
- [ ] Nenhuma consulta nova com service role sem validar o usuário antes.
- [ ] RLS mantido ou fortalecido; teste de isolamento rodado se tocou em política.
- [ ] Sem hex solto, sem `any`, sem `<input type="number">` para dinheiro.
- [ ] Estados de carregando, vazio e erro.
- [ ] Testado em 360px e em desktop.
- [ ] `lint`, `tsc` e testes passando.
- [ ] Documentação atualizada, se mudou arquitetura, entidade ou regra.

## 12. Integrações externas, dados fiscais e BI (vale a partir do ecossistema ampliado)

1. **Adaptador por fornecedor.** Regra de negócio (`modules/insurance`, `modules/fiscal`) conversa com uma
   interface (`ProvedorSeguro`, `ProvedorFiscal`); o fornecedor mora em `modules/integrations/<area>/<fornecedor>`.
   Nenhum tipo ou status do fornecedor vaza para as regras da BID.
2. **Chamada externa só pela fila de eventos**, com `chave_idempotencia`; nunca dentro da requisição do usuário.
3. **Segredos e certificados** cifrados no banco (Vault/esquema `privado`), lidos só no servidor, nunca devolvidos à
   tela nem gravados em log. Log de integração guarda operação, status, duração e correlação — sem dados pessoais.
4. **Webhook**: validar assinatura, gravar antes de processar, responder rápido, processar pela fila.
5. **Campos fiscais e declaratórios só com fonte oficial** (leiaute/anexo + versão) citada no código ou na
   migração. Valores tributários em JSON validado pela versão do leiaute; nada de alíquota fixa no código.
6. **Receita própria x valores de terceiros**: a base de NFS-e e os indicadores financeiros saem das categorias do
   razão marcadas como próprias; o aluguel bruto nunca é receita da imobiliária.
7. **Métrica tem um dono**: todo número de painel vem do catálogo de `modules/analytics`; tela não recalcula.
8. **Ambiente**: integração nova começa em homologação/produção restrita; produção só com autorização explícita.
   Nada simulado é apresentado como funcional — registro manual é rotulado como manual.
9. **Exportação** (CSV/Excel/PDF) é ação auditada.

## 13. Páginas públicas e sites

1. Visitante (`anon`) **nunca** lê tabela privada inteira: só funções públicas que devolvem colunas da vitrine
   (sem CPF, telefone ou documentos do proprietário; endereço conforme a escolha do corretor).
2. Página pública é Server Component com cache por site e revalidação por tag; JavaScript de cliente só em ilhas.
3. Toda página pública tem título, descrição, canônica e dados estruturados reais (nada de avaliação inventada).
4. Formulário público: limite por IP/site guardado no banco, campo armadilha, validação no servidor e origem completa
   (site, página, imóvel, UTM).
5. Personalização só por escolhas padronizadas (modelos, paletas, fontes, seções); sem CSS ou HTML livre do usuário.
