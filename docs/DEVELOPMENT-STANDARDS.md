# BID — Padrões de Desenvolvimento

> Regras obrigatórias para qualquer código novo e para todo código antigo que for alterado.
> Princípio: **crescer em funcionalidades sem crescer em complexidade.**
> Última revisão: 2026-12-02 (fim da Fase 1).

---

## 0. Antes de escrever código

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
- **Cores só por token:** `var(--bid-primary)` e afins. Proibido hex solto em código novo.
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

---

## 8. Segurança

- Segredos só em variáveis de ambiente do servidor. **Nada de `NEXT_PUBLIC_` para chaves.**
- Links públicos por **token** (`autorizar`, `avaliar`, `portal`, `ficha`) usam UUID aleatório, servem só ao que o token permite e ficam no `robots.txt` como `Disallow`.
- **URL absoluta** sempre por `SITE_URL` (`lib/site-url.ts`). Nunca escreva domínio fixo no código.
- Mensagem a cliente (WhatsApp, e-mail) só com opt-in registrado, respeitando o opt-out.
- **IA:**
  - só pelo gateway (`modules/intelligence`, a ser criado);
  - recebe apenas dados que o usuário pode ler;
  - nunca executa sozinha envio, assinatura, mudança de negócio ou movimentação financeira: sempre exige confirmação humana.

---

## 9. Testes

| Nível | O que | Ferramenta |
|---|---|---|
| Unidade | Regras puras: matching, score, distribuição, tipos de imóvel, comissão, reajuste, identidades, backoff de eventos | Vitest (`lib/**/*.test.ts`, `modules/**/*.test.ts`; roda no CI) |
| Banco | Isolamento de RLS (simula `auth.uid()` de usuários diferentes), gatilhos | Scripts SQL em `supabase/tests/` (terminam sempre em rollback) |
| Integração | Rotas críticas: lead, autorização, aceite, mover funil | Vitest + Supabase de homologação |
| Ponta a ponta | Fluxos principais: cadastro de imóvel, pedido pela home, CRM | Playwright, poucos e estáveis |

Regra: **antes de alterar uma regra de negócio, escreva o teste que fixa o comportamento atual.**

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

- [ ] Reutilizei o que já existia (`components/bid`, `lib/*`, serviços).
- [ ] Nenhuma consulta nova com service role sem validar o usuário antes.
- [ ] RLS mantido ou fortalecido; teste de isolamento rodado se tocou em política.
- [ ] Sem hex solto, sem `any`, sem `<input type="number">` para dinheiro.
- [ ] Estados de carregando, vazio e erro.
- [ ] Testado em 360px e em desktop.
- [ ] `lint`, `tsc` e testes passando.
- [ ] Documentação atualizada, se mudou arquitetura, entidade ou regra.
