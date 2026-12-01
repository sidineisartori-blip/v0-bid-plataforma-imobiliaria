import { NextRequest, NextResponse } from 'next/server'
import { sessaoAdmin } from '@/lib/admin-auth'
import { GRAPH, metaConfigurada, normalizarTelefoneBR } from '@/lib/whatsapp'
import { MODELOS } from '@/lib/whatsapp-modelos'

export const dynamic = 'force-dynamic'

const WABA = () => process.env.WHATSAPP_BUSINESS_ACCOUNT_ID
const auth = () => ({ Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'Content-Type': 'application/json' })

// GET — situacao da integracao e dos modelos na Meta (sem expor segredos)
export async function GET() {
  if (!(await sessaoAdmin())) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  const config = {
    token: !!process.env.WHATSAPP_TOKEN,
    numero: !!process.env.WHATSAPP_PHONE_NUMBER_ID,
    conta: !!WABA(),
    segredoApp: !!process.env.WHATSAPP_APP_SECRET,
    tokenWebhook: !!process.env.WHATSAPP_VERIFY_TOKEN,
  }
  if (!metaConfigurada() || !WABA()) return NextResponse.json({ config, modelos: [] })

  const resp = await fetch(`${GRAPH()}/${WABA()}/message_templates?fields=name,status,category,language&limit=100`, { headers: auth() })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) return NextResponse.json({ config, erro: data?.error?.message || `Meta ${resp.status}`, modelos: [] })
  const nossos = new Set<string>(Object.values(MODELOS).map((m) => m.nome))
  return NextResponse.json({
    config,
    modelos: (data.data || []).filter((t: { name: string }) => nossos.has(t.name) || t.name === 'hello_world'),
  })
}

// POST { acao: 'cadastrar_modelos' } | { acao: 'teste', telefone }
export async function POST(req: NextRequest) {
  if (!(await sessaoAdmin())) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 })
  if (!metaConfigurada() || !WABA()) return NextResponse.json({ error: 'Variáveis WHATSAPP_* não configuradas na Vercel' }, { status: 400 })
  const b = (await req.json().catch(() => ({}))) as { acao?: string; telefone?: string }

  if (b.acao === 'cadastrar_modelos') {
    const resultados = []
    for (const m of Object.values(MODELOS)) {
      const resp = await fetch(`${GRAPH()}/${WABA()}/message_templates`, {
        method: 'POST',
        headers: auth(),
        body: JSON.stringify({
          name: m.nome,
          language: 'pt_BR',
          category: m.categoria,
          components: [{ type: 'BODY', text: m.corpo, example: { body_text: [m.exemplo] } }],
        }),
      })
      const data = await resp.json().catch(() => ({}))
      resultados.push({ modelo: m.nome, ok: resp.ok, status: data?.status, erro: resp.ok ? null : data?.error?.error_user_msg || data?.error?.message })
    }
    return NextResponse.json({ resultados })
  }

  if (b.acao === 'teste') {
    const numero = normalizarTelefoneBR(b.telefone || '')
    if (!numero) return NextResponse.json({ error: 'Telefone inválido' }, { status: 400 })
    // hello_world vem pronto e aprovado em toda conta do WhatsApp Business
    const resp = await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: auth(),
      body: JSON.stringify({ messaging_product: 'whatsapp', to: numero, type: 'template', template: { name: 'hello_world', language: { code: 'en_US' } } }),
    })
    const data = await resp.json().catch(() => ({}))
    return NextResponse.json({ ok: resp.ok, erro: resp.ok ? null : data?.error?.message }, { status: resp.ok ? 200 : 400 })
  }

  return NextResponse.json({ error: 'Ação inválida' }, { status: 400 })
}
