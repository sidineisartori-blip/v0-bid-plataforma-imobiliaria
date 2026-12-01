// Envio de WhatsApp do BID.
//
// Provedor principal: WhatsApp oficial (Meta Cloud API). Variaveis:
//   WHATSAPP_TOKEN               token permanente do usuario do sistema
//   WHATSAPP_PHONE_NUMBER_ID     id do numero que envia
//   WHATSAPP_BUSINESS_ACCOUNT_ID id da conta (para cadastrar modelos)
//   WHATSAPP_GRAPH_VERSION       opcional, padrao abaixo
// Reserva (so se a Meta nao estiver configurada): Evolution API
//   EVOLUTION_API_URL / EVOLUTION_API_KEY / EVOLUTION_INSTANCE
//
// Nada aqui lanca excecao: falha de WhatsApp nunca pode quebrar o fluxo.

import { MODELOS, renderizarModelo, type ChaveModelo } from './whatsapp-modelos'

export type EnvioResultado =
  | { ok: true; id?: string; provedor: 'meta' | 'evolution' }
  | { ok: false; error: string }

export const GRAPH = () => `https://graph.facebook.com/${process.env.WHATSAPP_GRAPH_VERSION || 'v23.0'}`

export function metaConfigurada() {
  return !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID)
}
function evolutionConfigurada() {
  return !!(process.env.EVOLUTION_API_URL && process.env.EVOLUTION_API_KEY && process.env.EVOLUTION_INSTANCE)
}
export function whatsappConfigurado() {
  return metaConfigurada() || evolutionConfigurada()
}

/**
 * Normaliza um telefone brasileiro: aceita 10/11 digitos (DDD + numero) e
 * prefixa 55; com 12/13 digitos comecando em 55, so limpa.
 */
export function normalizarTelefoneBR(telefone: string): string | null {
  const digitos = (telefone || '').replace(/\D/g, '')
  if (!digitos) return null
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) return digitos
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`
  return null
}

async function postMeta(corpo: object): Promise<EnvioResultado> {
  try {
    const resp = await fetch(`${GRAPH()}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` },
      body: JSON.stringify({ messaging_product: 'whatsapp', ...corpo }),
      signal: AbortSignal.timeout(10000),
    })
    const data = await resp.json().catch(() => ({}))
    if (!resp.ok) return { ok: false, error: `Meta ${resp.status}: ${data?.error?.message || 'erro'}` }
    return { ok: true, id: data?.messages?.[0]?.id, provedor: 'meta' }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Falha de rede' }
  }
}

async function postEvolution(numero: string, texto: string): Promise<EnvioResultado> {
  const base = process.env.EVOLUTION_API_URL!.replace(/\/$/, '')
  try {
    const resp = await fetch(`${base}/message/sendText/${encodeURIComponent(process.env.EVOLUTION_INSTANCE!)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: process.env.EVOLUTION_API_KEY! },
      body: JSON.stringify({ number: numero, text: texto }),
      signal: AbortSignal.timeout(10000),
    })
    if (!resp.ok) return { ok: false, error: `Evolution ${resp.status}: ${(await resp.text().catch(() => '')).slice(0, 200)}` }
    const data = await resp.json().catch(() => ({}))
    return { ok: true, id: data?.key?.id, provedor: 'evolution' }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Falha de rede' }
  }
}

/**
 * Envia um modelo aprovado. E o que deve ser usado para mensagem iniciada
 * pelo BID. No modo reserva (Evolution) manda o mesmo texto renderizado.
 */
export async function enviarModelo(telefone: string, chave: ChaveModelo, params: string[]): Promise<EnvioResultado> {
  const numero = normalizarTelefoneBR(telefone)
  if (!numero) return { ok: false, error: `Telefone invalido: ${telefone}` }
  // A Meta recusa variavel vazia ou com quebra de linha
  const limpos = params.map((p) => (String(p ?? '').replace(/\s+/g, ' ').trim() || '-').slice(0, 200))

  if (metaConfigurada()) {
    return postMeta({
      to: numero,
      type: 'template',
      template: {
        name: MODELOS[chave].nome,
        language: { code: 'pt_BR' },
        components: [{ type: 'body', parameters: limpos.map((text) => ({ type: 'text', text })) }],
      },
    })
  }
  if (evolutionConfigurada()) return postEvolution(numero, renderizarModelo(chave, limpos))
  return { ok: false, error: 'WhatsApp nao configurado' }
}

/**
 * Texto livre. Na Meta so e entregue se o cliente escreveu nas ultimas 24h
 * (janela de atendimento) — usar para responder conversas, nao para iniciar.
 */
export async function enviarWhatsApp(telefone: string, mensagem: string): Promise<EnvioResultado> {
  const numero = normalizarTelefoneBR(telefone)
  if (!numero) return { ok: false, error: `Telefone invalido: ${telefone}` }
  if (metaConfigurada()) return postMeta({ to: numero, type: 'text', text: { body: mensagem.slice(0, 4096) } })
  if (evolutionConfigurada()) return postEvolution(numero, mensagem)
  return { ok: false, error: 'WhatsApp nao configurado' }
}
