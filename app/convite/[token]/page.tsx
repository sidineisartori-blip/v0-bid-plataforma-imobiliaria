import { createHash } from 'crypto'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { rotuloPapel } from '@/modules/core/equipe/regras/equipe'
import AceitarConvite from './AceitarConvite'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Convite para equipe — BID', robots: { index: false } }

function mascarar(email: string) {
  const [u, d] = email.split('@')
  return `${u.slice(0, 2)}${'•'.repeat(Math.max(1, u.length - 2))}@${d}`
}

// Link que nao existe (copiado pela metade ou apagado): explica em vez do 404 generico (N-23)
function ConviteInvalido() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[520px] flex-col justify-center gap-5 p-6">
      <h1 className="text-[24px] font-bold text-[var(--bid-text)]" style={{ fontFamily: 'var(--font-display)' }}>Convite não encontrado</h1>
      <p role="alert" className="rounded-md bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
        Este link de convite não vale. Confira se ele veio completo ou peça um novo a quem convidou.
      </p>
      <Link href="/login" className="inline-flex min-h-[44px] w-fit items-center rounded-md border border-[var(--bid-border)] px-5 text-[14px] font-semibold text-[var(--bid-text)]">
        Ir para o BID
      </Link>
    </main>
  )
}

// Fase 3, Etapa 1: a pessoa convidada abre o link, entra na conta e aceita.
export default async function ConvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return <ConviteInvalido />
  const hash = createHash('sha256').update(token, 'utf8').digest('hex')
  const { data: c } = await clienteAdmin().from('convites')
    .select('email, papel, expira_em, aceito_em, cancelado_em, organizacoes(nome)')
    .eq('token_hash', hash).maybeSingle()
  if (!c) return <ConviteInvalido />

  const org = (c.organizacoes as unknown as { nome: string } | null)?.nome || 'uma equipe'
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const situacao = c.aceito_em ? 'usado' : c.cancelado_em ? 'cancelado' : new Date(c.expira_em) < new Date() ? 'vencido' : 'aberto'
  const caminho = `/convite/${token}`

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[520px] flex-col justify-center gap-5 p-6">
      <h1 className="text-[24px] font-bold text-[var(--bid-text)]" style={{ fontFamily: 'var(--font-display)' }}>
        Convite para {org}
      </h1>
      <p className="text-[15px] text-[var(--bid-text)]">
        Você foi convidado(a) como <strong>{rotuloPapel(c.papel)}</strong>. O convite é para o e-mail <strong>{mascarar(c.email)}</strong>.
      </p>

      {situacao !== 'aberto' ? (
        <p role="alert" className="rounded-md bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          {situacao === 'usado' ? 'Este convite já foi usado.' : situacao === 'cancelado' ? 'Este convite foi cancelado.' : 'Este convite venceu.'} Peça um novo a quem convidou.
        </p>
      ) : !user ? (
        <div className="flex flex-col gap-3">
          <p className="text-[14px] text-[var(--bid-muted)]">Entre com a conta desse e-mail para aceitar. Ainda não tem conta? Crie em 1 minuto e volte a este link.</p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/login?redirect=${encodeURIComponent(caminho)}`} className="inline-flex min-h-[44px] items-center rounded-md bg-[var(--bid-primary)] px-5 text-[14px] font-semibold text-white">
              Entrar e aceitar
            </Link>
            <Link href="/cadastro" className="inline-flex min-h-[44px] items-center rounded-md border border-[var(--bid-border)] px-5 text-[14px] font-semibold text-[var(--bid-text)]">
              Criar conta
            </Link>
          </div>
        </div>
      ) : (user.email || '').toLowerCase() !== c.email ? (
        <p role="alert" className="rounded-md bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          Você entrou com outro e-mail. Saia e entre com a conta de {mascarar(c.email)} para aceitar, ou peça um convite para o seu e-mail.
        </p>
      ) : (
        <AceitarConvite token={token} org={org} />
      )}
    </main>
  )
}
