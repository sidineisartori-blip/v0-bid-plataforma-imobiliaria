import { NextRequest, NextResponse } from 'next/server'
import { clienteAdmin } from '@/shared/supabase/admin'
import { usuarioDaRequisicao } from '@/lib/supabase/rota'
import { TOKEN_ACEITE, nomeConfere, type DocumentoTipo } from '@/modules/core/aceites/regras'
import { carregarDocumento, hashDoAceite, sha256 } from '@/modules/core/aceites/servidor'

export const dynamic = 'force-dynamic'

/**
 * POST { acao: 'aceitar' | 'recusar', nome } — resposta pelo link de aceite (0027).
 * O token e a credencial e vale uma resposta. Para aceitar, o nome precisa
 * conferir com o cadastro e o documento nao pode ter mudado desde o envio.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!TOKEN_ACEITE.test(token)) return NextResponse.json({ error: 'Link inválido.' }, { status: 404 })
  const { acao, nome } = (await req.json().catch(() => ({}))) as { acao?: string; nome?: string }
  if (acao !== 'aceitar' && acao !== 'recusar') return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })

  const admin = clienteAdmin()
  const { data: a } = await admin.from('aceites')
    .select('id, documento_tipo, documento_id, texto, hash_documento, nome_esperado, expira_em, aceito_em, recusado_em, cancelado_em')
    .eq('token_hash', sha256(token)).maybeSingle()
  if (!a) return NextResponse.json({ error: 'Link inválido.' }, { status: 404 })
  if (a.cancelado_em) return NextResponse.json({ error: 'Este link foi substituído por um mais recente.' }, { status: 409 })
  if (a.aceito_em || a.recusado_em) return NextResponse.json({ error: 'Este link já foi respondido.' }, { status: 409 })
  if (new Date(a.expira_em) < new Date()) return NextResponse.json({ error: 'Este link venceu. Peça um novo ao corretor.' }, { status: 410 })

  const doc = await carregarDocumento(admin, a.documento_tipo as DocumentoTipo, a.documento_id)
  if (!doc || doc.hash !== a.hash_documento) {
    return NextResponse.json({ error: 'O documento mudou depois do envio. Peça um novo link ao corretor.' }, { status: 409 })
  }

  const agora = new Date().toISOString()
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null
  const ua = (req.headers.get('user-agent') || '').slice(0, 300) || null
  const user = await usuarioDaRequisicao(req).catch(() => null)

  if (acao === 'recusar') {
    const { data } = await admin.from('aceites').update({ recusado_em: agora, ip, user_agent: ua, usuario_id: user?.id ?? null })
      .eq('id', a.id).is('aceito_em', null).is('recusado_em', null).is('cancelado_em', null).select('id')
    if (!data?.length) return NextResponse.json({ error: 'Este link já foi respondido.' }, { status: 409 })
    return NextResponse.json({ ok: true, situacao: 'recusado' })
  }

  const digitado = (nome || '').trim().replace(/\s+/g, ' ').slice(0, 200)
  if (!nomeConfere(a.nome_esperado, digitado)) {
    return NextResponse.json({ error: 'Digite seu nome completo, igual ao do cadastro.' }, { status: 422 })
  }
  const hash = hashDoAceite(a.texto, digitado, agora)
  const { data } = await admin.from('aceites').update({
    aceito_em: agora, nome_conferido: digitado, hash_aceite: hash, ip, user_agent: ua, usuario_id: user?.id ?? null,
  }).eq('id', a.id).is('aceito_em', null).is('recusado_em', null).is('cancelado_em', null).select('id')
  if (!data?.length) return NextResponse.json({ error: 'Este link já foi respondido.' }, { status: 409 })
  return NextResponse.json({ ok: true, situacao: 'aceito', hash })
}
