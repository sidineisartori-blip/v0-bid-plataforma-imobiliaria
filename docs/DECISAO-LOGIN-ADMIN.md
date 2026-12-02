# Decisão: migração do login administrativo

> Status: **NÃO AUTORIZADO**. Nada muda no login até autorização específica.
> Referência: [ARCHITECTURE §2.4](ARCHITECTURE.md), [DATA-DOMAIN-MAP §5.3](DATA-DOMAIN-MAP.md).

## Como funciona hoje

Há **duas identidades de administrador**:

| | Admin master (`/admin/*`) | Corretor com `role = 'admin'` |
|---|---|---|
| Onde mora | Tabela `admin_users` (1 registro: balcaoimobiliariodigital@gmail.com) | Tabela `corretores` |
| Senha | bcrypt na própria tabela | Supabase Auth |
| Sessão | JWT próprio (`ADMIN_JWT_SECRET`), cookie `admin_token` | Sessão do Supabase |
| Recuperação de senha | Rota própria + e-mail Resend (corrigida em 02/12) | Fluxo do Supabase Auth |
| 2FA | Não | Disponível no Supabase Auth (TOTP), não ativado |
| Código que depende | 18 arquivos (`sessaoAdmin`, `verifyAdminToken`, `admin_token`) | 6 arquivos (`role === 'admin'`) |

**Problemas:**
- duas regras de permissão para manter;
- a senha do admin fica numa tabela própria, fora do Supabase Auth, sem 2FA;
- a sessão do admin não aparece na auditoria do Auth;
- a senha atual do admin foi escrita no chat e precisa ser trocada de qualquer forma.

## Proposta

Unificar no **Supabase Auth**, com papel de plataforma e 2FA:

1. **Preparar** (sem efeito para o usuário):
   - criar na tabela `corretores` o campo `papel_plataforma` (`admin_master`, `admin_suporte`, ou nulo);
   - criar `sessaoAdminUnificada()`, que aceita **as duas formas**: o cookie `admin_token` antigo **ou** a sessão do Supabase com `papel_plataforma` preenchido.
2. **Criar a conta do admin no Supabase Auth** com o mesmo e-mail. Você define a senha pelo link de convite que o Supabase envia; eu não vejo nem digito a senha. Em seguida, você ativa o 2FA (app autenticador).
3. **Período de convivência (30 dias):**
   - `/admin/login` passa a oferecer "Entrar com a conta BID", e o login antigo continua funcionando;
   - todas as rotas `/admin` usam `sessaoAdminUnificada()`;
   - cada acesso fica registrado em `audit_log`, com a forma de login usada.
4. **Desligar o antigo** depois de confirmar que o novo funciona e com a sua autorização:
   - o login por `admin_users` sai;
   - a tabela `admin_users` **não é apagada**, só desativada (`is_active = false`), para histórico;
   - `ADMIN_JWT_SECRET` pode ser removido da Vercel.

## Impactos

| Área | Impacto |
|---|---|
| Usuário admin | Novo login com 2FA. No período de convivência, os dois funcionam |
| Corretores | Nenhum |
| Código | ~18 arquivos trocam `sessaoAdmin()` por `sessaoAdminUnificada()` (mesma assinatura) |
| Banco | 1 coluna nova em `corretores`; nada apagado |
| RLS | As rotas de admin continuam usando a service role depois de validar o papel; sem mudança de política |
| Risco | Ficar sem acesso ao admin se o 2FA for perdido. Mitigação: códigos de recuperação do 2FA guardados por você + o login antigo vivo até o fim do período |

## Alternativa: manter como está

Custo zero agora, mas a dívida continua (duas regras, sem 2FA). **Em qualquer caso, troque a senha atual do admin.**

## Recomendação

Autorizar a migração **depois da virada do domínio**, para não somar riscos na mesma semana.

**Ação necessária do usuário:** autorização específica para iniciar o passo 1.
