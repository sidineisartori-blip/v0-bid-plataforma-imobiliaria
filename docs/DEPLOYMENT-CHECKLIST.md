# BID — Checklist de implantação (lançamento)

> Homologação, etapa H2 (11/12/2026). Este documento **não autoriza o lançamento**: a virada do domínio, a migração dos dados do site antigo e qualquer serviço pago precisam de autorização própria.
>
> Os itens marcados com 👤 são manuais e só o usuário pode fazer (painéis da Vercel, do Supabase, da Meta, do Resend, do Mercado Pago, da Anthropic). O agente não digita senhas, não cria contas e não lê valores de chaves.
>
> Inventário de riscos: [FINAL-RELEASE-READINESS.md](FINAL-RELEASE-READINESS.md) §0.

---

## 1. Matriz de configuração e dependências (conferida em 11/12)

**Situação:** `configurada e testada` · `configurada, não testada` · `depende de credencial` · `não implementada` · `bloqueada`.

Os nomes das variáveis foram lidos no painel da Vercel. Os valores não foram abertos.

| Integração | Variáveis / recurso | Situação | Evidência | O que falta |
|---|---|---|---|---|
| Supabase (banco, auth, RLS) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | configurada e testada | Todo o app funciona em produção; testes de isolamento (24 tabelas, 0 vazamentos) | Site URL / Redirect URLs na virada (§3) |
| Agendador (pg_cron + pg_net + Vault) | 10 jobs `bid-*`, segredo `cron_secret` no Vault, `CRON_SECRET` na Vercel | configurada e testada | 7 dias: 0 falhas nos 10 jobs (2.016 rodadas de `bid-eventos`, 168 de matching e de identidades, 7 de cada diário); últimas respostas HTTP todas 200 | Trocar `privado.cron_base_url()` na virada |
| Identidades (HMAC) | `IDENTIDADE_HMAC_KEY` (só Production) | configurada e testada | 127 identidades para 133 pessoas | — |
| Fila de eventos | `eventos_outbox` / `eventos_entregas` | configurada e testada | 34 processados, 0 parados, 30 entregas | Teste de retentativa (VER-03, H3) |
| Índices econômicos (BCB) | API pública | configurada e testada | Job de 11/12: 94 valores (IGPM, IPCA, INPC, IGP-DI) | — |
| IA (Anthropic) | `ANTHROPIC_API_KEY` | configurada e testada | R-35: chamada real em 06/12, `ia_uso` com custo | Termos de dados e teto de gasto no console (RSK-133) 👤 |
| Storage | buckets `imoveis` (público, 8 arquivos), `documentos`, `chamados`, `vistorias` (privados) | configurada e testada | R-27, NAV-27 | Fotos antigas no Vercel Blob (N-02) |
| E-mail (Resend) | `RESEND_API_KEY`, `RESEND_DOMAIN` | configurada, não testada | Variáveis existem desde 13/06. O código não registra se o envio deu certo (N-07) | 👤 Trocar a chave exposta (N-01); 1 envio de teste só para o próprio usuário (D6) |
| WhatsApp não oficial (Evolution) | `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `EVOLUTION_INSTANCE` | **configurada e quebrada** | `whatsapp_mensagens`: 15 de 15 tentativas com erro `fetch failed` (02/12 a 10/12): o servidor da Evolution não responde | 👤 Decidir: religar o servidor ou desligar (N-06). Chave exposta (N-01) |
| WhatsApp oficial (Meta) | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION` | depende de credencial | Nenhuma das 6 variáveis existe na Vercel. Código pronto (R10/R16 do PRD) | 👤 Seguir `PASSO-A-PASSO-WHATSAPP-META.md` |
| Mercado Pago (mensalidade) | `MERCADOPAGO_ACCESS_TOKEN` (Production e Preview) | configurada, não testada | Variável existe desde 02/07; nenhuma assinatura no banco | 👤 Teste de assinatura (RSK-50). `MERCADOPAGO_WEBHOOK_SECRET` ausente (N-09) |
| Painel admin | `ADMIN_JWT_SECRET`, `ADMIN_SETUP_KEY` | configurada e testada | Painel usado em 02/12; rotas sem sessão respondem 401 | 👤 Apagar `ADMIN_SETUP_KEY` (a rota já recusa quando existe admin, mas a variável não tem mais uso) |
| Endereço do site | `NEXT_PUBLIC_SITE_URL` | não configurada (usa `VERCEL_PROJECT_PRODUCTION_URL`) | Links saem com o domínio da Vercel | Criar na virada (§3) |
| Monitoramento de erros | — | não implementada | Sem Sentry (RSK-03) | Decisão; serviço novo precisa de autorização |
| Boleto/PIX pelo BID, integração bancária, nota fiscal, certificado ICP-Brasil | — | não implementada | Fora do escopo (não contratados) | Decisão de produto |
| Domínio www.bid.app.br | Vercel (projeto antigo `v0-real-estate-app`) | bloqueada | Autorização própria (CFG-08) | §3 |

**Variáveis sem uso no código** (sobras de junho, 12 no total): `API_KEY`, `API_KEY_2`, `API_KEY_2_2`, `API_KEY_3`, `API_KEY_4`, `CRON_SECRET_2`, `CRON_SECRET_3`, `EVOLUTION_API_URL_2` / `EVOLUTION_API_KEY_2` / `EVOLUTION_INSTANCE_2`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_APP_NAME`. As `POSTGRES_*` e `SUPABASE_*` extras vêm da integração Supabase da Vercel. Apagar as sobras é tarefa do usuário (N-08).

**Variáveis legíveis por quem acessa o projeto:** a Vercel marca 21 variáveis com "Needs Attention" e sugere trocá-las na origem e salvá-las como **Secret** (entre elas `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `ADMIN_JWT_SECRET`). Ver N-08.

**Advisors do Supabase (11/12):**
- **Segurança:** proteção de senha vazada desligada (CFG-07); 43 funções `security definer` chamáveis por usuário logado (N-03, testadas na H3); 15 tabelas com RLS e sem política (RSK-04, de propósito: só o servidor lê).
- **Desempenho (vai para a H6):** 156 avisos de políticas permissivas múltiplas, 52 de `auth.uid()` reavaliado por linha, 70 chaves estrangeiras sem índice, 57 índices sem uso. Nenhum é erro.

---

## 2. Antes da virada (manual, 👤 usuário)

| # | Ação | Onde | Ligado a | Confere |
|---|---|---|---|---|
| 1 | Gerar chave nova no Resend e apagar a antiga; atualizar `RESEND_API_KEY` na Vercel como **Secret** | Resend + Vercel | N-01 | Agente: 1 e-mail de teste para o próprio usuário, com autorização na hora |
| 2 | Evolution: trocar a chave e decidir se o servidor volta ou se as 3 variáveis saem | Evolution + Vercel | N-01, N-06 | `whatsapp_mensagens` sem `fetch failed` |
| 3 | Trocar a senha do admin e a senha do banco | Painel admin + Supabase | SEG-01 | Login com a senha nova |
| 4 | Ativar 2FA na Vercel | Vercel → conta | CFG-06 | Aviso some do painel |
| 5 | Apagar as 12 variáveis sem uso e `ADMIN_SETUP_KEY`; marcar as sensíveis como Secret | Vercel | N-08 | Lista de variáveis igual à §1 |
| 6 | Conferir termos de dados e definir teto de gasto | Console da Anthropic | RSK-133 | Confirmação do usuário |
| 7 | Testar a mensalidade (assinar, ver "Assinatura ativa", cancelar) e cadastrar `MERCADOPAGO_WEBHOOK_SECRET` | Mercado Pago + Vercel | RSK-50, N-09 | Linha em `assinaturas` com status ativo |
| 8 | WhatsApp oficial (opcional para o lançamento): 6 variáveis da Meta | Meta + Vercel | R10/R16 | 1 mensagem de modelo para o próprio número (D6) |
| 9 | Decidir sobre a confirmação automática de e-mail no cadastro | — | RSK-05 | Agente remove o gatilho com migração e reversão, se autorizado |
| 10 | Autorizar a cópia das fotos do Vercel Blob para o Supabase | — | N-02 | Agente: 0 URLs no Blob |
| 11 | Confirmar a limpeza dos dados de teste e dos perfis públicos de teste | Na tela, com o agente | RSK-78…136, SEG-02/03 | Contagem `[TESTE` = 0; sitemap sem perfis de teste |
| 12 | Validar o CRECI do Sidinei | Admin → Corretores | SEG-04 | Perfil sem "Pendente" — **feito em 17/12** (25226-F/PR, autorizado pelo dono) |

## 3. Dia da virada (só com autorização própria)

> Forma A (17/12/2026): **sartoricorretordeimoveis.com.br** = site de clientes da Sartori (feito antes da virada, sem afetar o site antigo); **bid.app.br** = painel do BID. Os passos abaixo tratam do bid.app.br.

1. Backup completo do banco novo e do antigo (JSON em `BD/backups/`), guiado com o usuário.
2. Última rodada da migração dos dados do site antigo (`migracao/`, `MIGRACAO-PLANO.md`), com o script de validação 07. Ensaio feito em 17/12 com dados reais (N-39): recarregar a quarentena com os dados do dia (o que entrou no BID antigo depois de 17/12), conferir contagem e MD5 das 7 tabelas, rodar 03/04/06 e o 07.
3. Cópia das fotos externas (script 05: Blob antigo, Storage do Supabase antigo e Superlógica/Arbo). Rodar primeiro com `--seco`.
4. 👤 Vercel: criar `NEXT_PUBLIC_SITE_URL=https://www.bid.app.br` no projeto `v0-bid-plataforma-imobiliaria`.
5. 👤 Vercel: mover `www.bid.app.br` e `bid.app.br` do projeto `v0-real-estate-app` para `v0-bid-plataforma-imobiliaria`.
6. 👤 Supabase Auth: cadastrar `https://www.bid.app.br` em Site URL e Redirect URLs.
7. Agente: trocar `privado.cron_base_url()` para o domínio novo (migração com reversão).
8. Redeploy e conferência: login, recuperação de senha, site público, `sitemap.xml`, 1 chamada de cada job com 200, links enviados a clientes com o domínio novo.

## 4. Depois da virada

- Manter o projeto antigo no ar por 30 dias, sem domínio; depois desligar, só com autorização.
- Acompanhar por 7 dias os jobs (`cron.job_run_details`), a fila de eventos e `whatsapp_mensagens`.
- Rodar de novo `supabase/tests/isolamento_organizacoes.sql` com os dados reais (ou os 19 testes, como na H8: R-47).
- A região das funções (`cle1`, perto do banco) não muda com o domínio; conferir o `X-Vercel-Id` de uma resposta.
- Testes de aceitação do proprietário do produto: [USER-ACCEPTANCE-TESTS.md](USER-ACCEPTANCE-TESTS.md). Limitações aceitas: [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md).
