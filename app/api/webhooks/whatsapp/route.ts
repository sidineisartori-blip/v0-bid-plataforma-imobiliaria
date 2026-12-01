import { NextRequest, NextResponse } from 'next/server'
import { createHmac, timingSafeEqual } from 'crypto'
import { clienteAdmin } from '@/lib/supabase/rota'
import { enviarWhatsApp, normalizarTelefoneBR } from '@/lib/whatsapp'

export const dynamic = 'force-dynamic'

/**
 * Webhook do WhatsApp oficial (Meta Cloud API).
 * GET  — verificacao feita pela Meta ao salvar a URL (hub.verify_token).
 * POST — mensagens recebidas e status de entrega, assinados com
 *        X-Hub-Signature-256 (HMAC-SHA256 da chave secreta do app).
 * Base do atendimento por IA (PRD 3.3): as mensagens ficam em whatsapp_mensagens.
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams
  const esperado = process.env.WHATSAPP_VERIFY_TOKEN
  if (esperado && p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === esperado) {
    return new NextResponse(p.get('hub.challenge') || '', { status: 200 })
  }
  return new NextResponse('Forbidden', { status: 403 })
}

const PALAVRAS_SAIR = new Set(['sair', 'parar', 'pare', 'stop', 'cancelar', 'descadastrar'])

function assinaturaValida(corpo: string, cabecalho: string | null) {
  const segredo = process.env.WHATSAPP_APP_SECRET
  if (!segredo || !cabecalho?.startsWith('sha256=')) return false
  const esperado = createHmac('sha256', segredo).update(corpo, 'utf8').digest('hex')
  const a = Buffer.from(cabecalho.slice(7), 'hex')
  const b = Buffer.from(esperado, 'hex')
  return a.length === b.length && timingSafeEqual(a, b)
}

interface MensagemMeta { from: string; id: string; type: string; text?: { body?: string }; button?: { text?: string } }
interface StatusMeta { id: string; status: string; errors?: { title?: string }[] }

export async function POST(req: NextRequest) {
  const corpo = await req.text()
  if (!assinaturaValida(corpo, req.headers.get('x-hub-signature-256'))) {
    return new NextResponse('Assinatura invalida', { status: 401 })
  }

  let payload: { entry?: { changes?: { value?: { messages?: MensagemMeta[]; statuses?: StatusMeta[] } }[] }[] }
  try { payload = JSON.parse(corpo) } catch { return NextResponse.json({ ok: true }) }

  const admin = clienteAdmin()
  for (const entry of payload.entry || []) {
    for (const ch of entry.changes || []) {
      const v = ch.value || {}

      // Status de entrega das mensagens que o BID enviou
      for (const st of v.statuses || []) {
        await admin.from('whatsapp_mensagens')
          .update({ status: st.status, erro: st.errors?.[0]?.title || null })
          .eq('wa_message_id', st.id)
      }

      // Mensagens recebidas
      for (const m of v.messages || []) {
        const numero = normalizarTelefoneBR(m.from) || m.from
        const texto = (m.text?.body || m.button?.text || '').trim()
        // A Meta pode reenviar o mesmo evento: o wa_message_id unico evita duplicar
        const { error: dup } = await admin.from('whatsapp_mensagens').insert({
          telefone: numero, direcao: 'entrada', conteudo: texto || `[${m.type}]`, wa_message_id: m.id, status: 'recebida',
        })
        if (dup) continue

        const palavra = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
        if (PALAVRAS_SAIR.has(palavra)) {
          await admin.from('whatsapp_optout').upsert({ telefone: numero })
          await enviarWhatsApp(numero, 'Pronto, você não receberá mais avisos automáticos do BID. Se mudar de ideia, responda VOLTAR.')
        } else if (palavra === 'voltar') {
          await admin.from('whatsapp_optout').delete().eq('telefone', numero)
          await enviarWhatsApp(numero, 'Combinado! Você voltará a receber os avisos do BID.')
        }
        // Atendimento por IA (PRD 3.3) entra aqui
      }
    }
  }
  return NextResponse.json({ ok: true })
}
