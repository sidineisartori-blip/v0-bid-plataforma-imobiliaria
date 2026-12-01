import type { clienteAdmin } from '@/lib/supabase/rota'
import { enviarModelo, normalizarTelefoneBR, whatsappConfigurado } from '@/lib/whatsapp'
import { renderizarModelo, type ChaveModelo } from '@/lib/whatsapp-modelos'

type Admin = ReturnType<typeof clienteAdmin>

/**
 * Envio com as regras do BID: respeita quem respondeu SAIR (opt-out),
 * registra tudo em whatsapp_mensagens e nunca lanca excecao.
 * Use sempre este, e nao enviarModelo direto, para falar com clientes.
 */
export async function notificarWhatsApp(
  admin: Admin,
  telefone: string | null | undefined,
  chave: ChaveModelo,
  params: string[],
  ref: { imovel_id?: string | null; solicitacao_id?: string | null; match_id?: string | null } = {}
) {
  const numero = normalizarTelefoneBR(telefone || '')
  if (!numero || !whatsappConfigurado()) return { ok: false as const, motivo: !numero ? 'telefone' : 'nao_configurado' }

  const { data: saiu } = await admin.from('whatsapp_optout').select('telefone').eq('telefone', numero).maybeSingle()
  if (saiu) return { ok: false as const, motivo: 'optout' }

  const r = await enviarModelo(numero, chave, params)
  await admin.from('whatsapp_mensagens').insert({
    telefone: numero,
    direcao: 'saida',
    modelo: chave,
    conteudo: renderizarModelo(chave, params),
    wa_message_id: r.ok ? r.id || null : null,
    status: r.ok ? 'enviada' : 'erro',
    erro: r.ok ? null : r.error,
    imovel_id: ref.imovel_id || null,
    solicitacao_id: ref.solicitacao_id || null,
    match_id: ref.match_id || null,
  })
  return r.ok ? { ok: true as const } : { ok: false as const, motivo: r.error }
}
