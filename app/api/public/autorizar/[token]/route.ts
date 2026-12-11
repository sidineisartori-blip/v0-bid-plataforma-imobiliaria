import { NextRequest, NextResponse, after } from 'next/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { hashAceite } from '@/lib/autorizacao'
import { normalizar } from '@/lib/matching'
import { gerarMatchesAutomaticos } from '@/lib/match-auto'

export const dynamic = 'force-dynamic'

/**
 * Proprietario autoriza ou recusa a Autorizacao de Venda (PRD 3.2).
 * O token do link e a credencial; vale uma unica resposta. Para autorizar, o
 * nome digitado precisa conferir com o proprietario cadastrado.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'Link inválido' }, { status: 404 })
  const { acao, nome } = (await req.json().catch(() => ({}))) as { acao?: string; nome?: string }
  if (acao !== 'autorizar' && acao !== 'recusar') return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })

  const admin = clienteAdmin()
  const { data: im } = await admin
    .from('imoveis')
    .select('id, corretor_id, titulo, prop_nome, autorizacao_texto, authorization_status, status')
    .eq('autorizacao_token', token)
    .maybeSingle()
  if (!im || !im.autorizacao_texto) return NextResponse.json({ error: 'Link inválido ou substituído por um mais recente.' }, { status: 404 })
  if (im.authorization_status !== 'pendente') {
    return NextResponse.json({ error: 'Esta autorização já foi respondida.' }, { status: 409 })
  }

  const agora = new Date().toISOString()
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null
  const ua = (req.headers.get('user-agent') || '').slice(0, 300) || null

  if (acao === 'recusar') {
    await admin.from('imoveis').update({ authorization_status: 'recusada', autorizacao_ip: ip, autorizacao_user_agent: ua }).eq('id', im.id)
    await admin.from('notificacoes').insert({
      corretor_id: im.corretor_id, tipo: 'autorizacao_recusada', titulo: 'Proprietário recusou a autorização',
      mensagem: `O proprietário recusou a autorização de "${im.titulo}". Converse com ele e gere um novo link se necessário.`,
      imovel_id: im.id, rota: '/imoveis', lida: false,
    })
    return NextResponse.json({ ok: true, status: 'recusada' })
  }

  const nomeDigitado = (nome || '').trim()
  // Confere o primeiro e o ultimo nome com o cadastro (tolera acentos e nomes do meio)
  const partes = (s: string) => normalizar(s).split(' ').filter(Boolean)
  const cad = partes(im.prop_nome || '')
  const dig = partes(nomeDigitado)
  // Nome e sobrenome; se o cadastro tiver um nome so, basta ele (antes nada passava)
  const minimo = Math.min(2, cad.length)
  const confere = cad.length >= 1 && dig.length >= minimo && dig[0] === cad[0] && dig[dig.length - 1] === cad[cad.length - 1]
  if (!confere) {
    return NextResponse.json({ error: 'Digite seu nome completo, igual ao do cadastro do imóvel.' }, { status: 422 })
  }

  const hash = hashAceite(im.autorizacao_texto, nomeDigitado, agora)
  const { data: ok } = await admin.from('imoveis').update({
    authorization_status: 'autorizada',
    autorizada_em: agora,
    autorizacao_nome: nomeDigitado,
    autorizacao_ip: ip,
    autorizacao_user_agent: ua,
    autorizacao_hash: hash,
    ...(im.status === 'aguardando_assinatura' ? { status: 'ativo', matching_ativo: true } : {}),
  }).eq('id', im.id).eq('authorization_status', 'pendente').select('id')
  if (!ok?.length) return NextResponse.json({ error: 'Esta autorização já foi respondida.' }, { status: 409 })

  await admin.from('notificacoes').insert({
    corretor_id: im.corretor_id, tipo: 'autorizacao_aceita', titulo: 'Proprietário autorizou o imóvel!',
    mensagem: `"${im.titulo}" foi autorizado por ${nomeDigitado} e já está ativo no matching.`,
    imovel_id: im.id, rota: '/imoveis', lida: false,
  })
  // Matching e avisos depois da resposta ao proprietario (N-19): mesmo trabalho, fora do caminho da resposta.
  const imovelId = im.id
  after(() => gerarMatchesAutomaticos(admin, { imovelIds: [imovelId] })
    .then(() => undefined).catch((e) => console.error('[autorizar] matching:', e)))
  return NextResponse.json({ ok: true, status: 'autorizada', hash })
}
