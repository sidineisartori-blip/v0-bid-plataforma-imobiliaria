# BID — Plano da etapa final: conclusão, auditoria e homologação

> Revisão: 2026-12-10. Origem: "Prompt mestre de conclusão, auditoria final e homologação para lançamento" enviado pelo usuário em 10/12.
> Status: **plano APROVADO pelo usuário em 2026-12-10, com D1–D6 conforme a recomendação** (Fase 6 fora do escopo deste lançamento; org de homologação no banco atual; 3 contas novas criadas pelo usuário; admin pelo roteiro do usuário; clientes pelos links; envio real só com autorização na hora). H1 entregue em 10/12 (inventário consolidado na §0 do FINAL-RELEASE-READINESS); H1 aprovada em 11/12. H2 entregue em 11/12 (DEPLOYMENT-CHECKLIST.md); H2 aprovada em 11/12. H3 entregue em 11/12 (R-40); H3 aprovada em 11/12. H4 entregue em 11/12 (R-41); H4 aprovada em 11/12 e trava de teste do fluxo E removida. H5 entregue em 11/12 (R-42); H5 aprovada em 11/12. H6 entregue em 11/12 (R-43); H6 aprovada em 11/12 ("Aprovados"). H7 entregue em 11/12 (R-44); H7 aprovada em 11/12 ("Aprovar H7"). H8 entregue em 11/12 (R-47); H8 aprovada em 11/12 ("Aprovar H8"). H9 entregue em 11/12 (R-48, [RELATORIO-EXECUTIVO-HOMOLOGACAO.md](RELATORIO-EXECUTIVO-HOMOLOGACAO.md)); aguardando a homologação do usuário. **Sem lançamento.**

## 1. Ponto de partida (estado real em 10/12)

| Item | Estado |
|---|---|
| Fases 1–5 (Fundação, Marketplace + CRM, Gestão empresarial, ERP financeiro, Intelligence) | Implementadas e aprovadas pelo usuário |
| Fase 0 (Lançamento: migração do site antigo + virada do domínio) | Não feita; exige autorização própria. O prompt mestre proíbe lançar automaticamente |
| Fase 6 (Ecossistema: API pública, webhooks, portais ZAP/VivaReal/OLX, módulos por plano, redes) | **Não iniciada, sem plano** (ver D1) |
| Inventário `docs/FINAL-RELEASE-READINESS.md` | Já existe desde a Fase 1: 39 R, 50 NAV, 119 RSK, 7 CFG, 7 VER, 5 SEG. Ainda **sem** as colunas pedidas (impacto, dependência, ação, teste, status, evidência) |
| Banco | `glybcgawwsmztrkrnajx`, migrações 0001–0037 com reversão; 10 jobs pg_cron ativos (eventos, matching, score, identidades, cobranças, índices, follow-ups, engajamento, propostas, limpeza) |
| Integrações no código | Supabase, Vercel, Anthropic (IA), Resend (e-mail), WhatsApp Cloud API e Evolution API, Mercado Pago, cron com `CRON_SECRET` |
| Testes automáticos | Vitest 263/263; 16 testes de banco em transação desfeita (`supabase/tests/`), incluindo o isolamento entre organizações (24 tabelas) |
| Contas de teste | nova (dona da org de teste), balcaoimobiliariodigital (membro da mesma org), João (corretor solo em outra org) |

**Precondição do prompt mestre:** a etapa final começa "quando TODAS as fases previstas estiverem implementadas". Como a Fase 6 não foi feita, isso depende de D1.

## 2. Decisões pedidas antes de começar

| # | Decisão | Recomendação |
|---|---|---|
| D1 | **Fase 6 entra antes da homologação ou fica formalmente fora do escopo deste lançamento?** | **Fora do escopo deste lançamento**, registrada em `KNOWN-LIMITATIONS.md`. Portais e API pública dependem de contratos com terceiros e não bloqueiam a operação de uma imobiliária. Fica como fase seguinte, com plano próprio |
| D2 | **Onde ficam os dados fictícios de homologação** | Uma organização nova "Imobiliária Homologação BID" no banco atual (o mesmo usado até aqui), com dados marcados `[HML]`. Nada toca nos dados reais dos corretores |
| D3 | **Contas para os perfis** (o agente não cria conta nem digita senha) | O usuário cria **3 contas** com apelidos do mesmo Gmail (`balcaoimobiliariodigital+dono@`, `+gestor@`, `+corretor@`) e deixa cada uma logada quando eu pedir. Somadas às 3 que já existem, isso cobre dono, gestor, financeiro, corretor da equipe, corretor autônomo e um parceiro de outra organização. Trocar o papel pela tela Equipe resolve o assistente |
| D4 | **Administrador master** | O agente não usa a senha do admin (regra em vigor). Recomendo que **o usuário** percorra o roteiro do admin que eu preparo (passos e resultado esperado), e eu confiro o banco depois |
| D5 | **Comprador, proprietário e locatário** | Não têm login no BID: usam o site público do corretor, o portal do inquilino/proprietário e os links de aceite. Testo esses perfis por esses links, com telefones e e-mails fictícios |
| D6 | **Mensagens reais** (WhatsApp/e-mail) | Testo até o ponto de gerar o envio (fila, link `wa.me`, registro no histórico). Envio real só para um número/e-mail seu, com autorização na hora. Sem credencial configurada, a integração fica "depende de credencial" na matriz |

Continuam exigindo autorização separada, como hoje: virada do domínio, Supabase Pro, troca de credenciais, exclusão de dados de teste, qualquer DROP/DELETE, qualquer serviço pago.

## 3. Etapas

Mesma regra das fases: ao fim de cada etapa, apresento arquivos, migrações, testes, resultados e riscos, e espero a aprovação.

| Etapa | Conteúdo | Entrega |
|---|---|---|
| **H1. Inventário consolidado** | Varrer as 4 conversas gravadas (03/12 a 10/12), os 5 planos e 5 relatórios de fase, a arquitetura, os testes e o código (TODO, FIXME, "pendente", "depois"). Reestruturar o inventário com as colunas do prompt mestre e classificar cada item (P0–P3, status) | `FINAL-RELEASE-READINESS.md` reestruturado; lista do que não foi possível recuperar |
| **H2. Configuração e dependências externas** | Matriz de cada integração (configurada e testada / configurada não testada / depende de credencial / não implementada / bloqueada). Conferir os 10 jobs do cron (última execução e erros), Vault, buckets do Storage, variáveis de ambiente (só os nomes), advisors de segurança e desempenho | `DEPLOYMENT-CHECKLIST.md` com a lista objetiva do que é manual |
| **H3. Segurança, RLS e multiempresa** | Ampliar o teste de isolamento: SELECT, **INSERT, UPDATE e DELETE** negativos em todas as tabelas privadas, para cada papel e para outra organização; troca de dono de registro; Storage (fotos e documentos); links públicos (portal, convite, aceite); todas as rotas `/api` sem sessão e com papel errado; busca do service role fora do servidor | Teste SQL em transação desfeita + roteiro de rotas; achados P0/P1 corrigidos na hora |
| **H4. Fluxos de negócio A–E** | Executar do início ao fim, na org de homologação: A (proprietário → imóvel publicado → match → aviso), B (comprador → visita → proposta → fechamento), C (locação → contrato → cobranças → repasse), D (imobiliária com equipe e isolamento), E (evento → outbox → falha simulada → nova tentativa → sem duplicidade) | Evidência por passo (tela + banco) |
| **H5. Auditoria por perfil e por tela** | Os 9 perfis do prompt mestre (adaptado por D4/D5), cada tela executando a operação, não só abrindo. Resoluções: 1920×1080, 1366×768, tablet (768), 390 e 360 px | Registro por tela e por resolução |
| **H6. Desempenho e estabilidade** | Advisors de desempenho, índices faltando, consultas repetidas/N+1, paginação, imagens, polling, erros de console e de rede, hidratação, dados pessoais em logs. Só otimizo o que eu medir | Lista medida antes/depois |
| **H7. Correções** | Tudo que for P0, P1 ou P2 dentro do escopo: causa raiz, correção no módulo certo, teste novo, regressão, conferência no navegador. O que exigir decisão de produto, dinheiro ou ação destrutiva para e vem para você | Commits com teste; inventário com evidência |
| **H8. Regressão geral** | Vitest, todos os testes de banco, isolamento, build, e a ronda no navegador dos módulos afetados (matching, score, distribuição, avisos, agenda, chat, login, RLS, CRM, financeiro, contratos, uploads) | Resultado de cada suíte |
| **H9. Documentação e homologação com você** | Atualizar ARCHITECTURE, DATA-DOMAIN-MAP, DEVELOPMENT-STANDARDS e o inventário; criar `USER-ACCEPTANCE-TESTS.md`, `DEPLOYMENT-CHECKLIST.md` e `KNOWN-LIMITATIONS.md`; deixar a org de homologação com dados fictícios; relatório executivo e sequência de testes para você | Pronto para a homologação com o proprietário do produto. **Sem lançar** |

H7 corre junto com H3 a H6: um P0 ou P1 é corrigido assim que aparece, não no fim.

## 4. Limites conhecidos desde já

- O histórico vem de 4 conversas gravadas nesta máquina, da memória do projeto e dos documentos do repositório. O que tiver sido dito só fora delas (ex.: em sessões sem gravação) pode faltar; aviso o que não conseguir confirmar.
- Extratos OFX reais de bancos (NAV-47) só com arquivos que você exportar do seu banco.
- Avisos que dependem do horário dos jobs (ex.: cobrança "vence em 3 dias") são verificados no dia em que rodarem, ou forçados em transação desfeita.
- Testes de dois aparelhos ao mesmo tempo (ex.: chat em tempo real) usam o Chrome e o navegador do app, cada um com uma conta.
- O agente não aprova pagamentos nem clica em "Assinar com Mercado Pago": o fluxo de assinatura fica no roteiro do usuário.

## 5. Critério de pronto

Os 12 critérios do item 12 do prompt mestre, cada um com evidência no inventário. Ao final, a BID fica **pronta para a homologação com o proprietário do produto**. A liberação para usuários-piloto e a virada do domínio dependem de aprovação expressa depois desses testes.
