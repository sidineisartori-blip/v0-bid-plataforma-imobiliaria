import type { SupabaseClient } from '@supabase/supabase-js'
import type { Consumidor, Evento } from '../tipos'
import { brl } from '@/modules/comissoes/regras/comissoes'

/**
 * Cobranca de aluguel (0031, job bid-cobrancas e cobranca_receber):
 * - cobranca.vencendo (3 dias antes): aviso ao corretor do contrato;
 * - cobranca.atrasada: corretor do contrato + dono e financeiro da imobiliaria;
 * - pagamento.recebido: corretor do contrato (aluguel ou parcela de venda, 0033);
 * - repasse.realizado (0032): corretor do contrato.
 * Idempotente por (evento_id, corretor_id).
 */

const dataBR = (iso: unknown) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '')

export function textoDoAviso(tipo: string, p: Record<string, unknown>, venda = false): { titulo: string; mensagem: string } | null {
  const cliente = typeof p.cliente === 'string' && p.cliente.trim() ? p.cliente.trim() : 'inquilino'
  const valor = brl(Number(p.valor || 0))
  if (tipo === 'cobranca.vencendo') {
    return { titulo: 'Aluguel vence em 3 dias', mensagem: `O aluguel de ${cliente} (${valor}) vence em ${dataBR(p.vencimento)}. Que tal lembrar pelo WhatsApp?` }
  }
  if (tipo === 'cobranca.atrasada') {
    return { titulo: 'Aluguel em atraso', mensagem: `O aluguel de ${cliente} (${valor}) venceu em ${dataBR(p.vencimento)} e não foi registrado como recebido.` }
  }
  if (tipo === 'pagamento.recebido' && venda) {
    return { titulo: 'Parcela recebida', mensagem: `Parcela de ${valor} de ${cliente} recebida em ${dataBR(p.data)}.` }
  }
  if (tipo === 'pagamento.recebido') {
    return { titulo: 'Aluguel recebido', mensagem: `Recebimento de ${valor} de ${cliente} registrado em ${dataBR(p.data)}.` }
  }
  if (tipo === 'repasse.realizado') {
    const dono = typeof p.proprietario === 'string' && p.proprietario.trim() ? p.proprietario.trim() : 'o proprietário'
    return { titulo: 'Repasse feito', mensagem: `Repasse de ${valor} para ${dono} (aluguel de ${cliente}) registrado em ${dataBR(p.data)}.` }
  }
  return null
}

async function gestaoFinanceira(admin: SupabaseClient, orgId: string | null): Promise<string[]> {
  if (!orgId) return []
  const { data, error } = await admin.from('membros').select('usuario_id')
    .eq('org_id', orgId).eq('status', 'ativo').in('papel', ['dono', 'financeiro'])
  if (error) throw new Error(`membros: ${error.message}`)
  return (data || []).map((m) => m.usuario_id as string)
}

export const notificarCobranca: Consumidor = {
  nome: 'notificar_cobranca',
  async executar(admin, evento: Evento) {
    let venda = false
    if (evento.tipo === 'pagamento.recebido' && evento.agregado_id) {
      const { data: parc } = await admin.from('contrato_parcelas').select('tipo').eq('id', evento.agregado_id).maybeSingle()
      venda = !!parc && parc.tipo !== 'aluguel' && parc.tipo !== 'acordo'
    }
    const texto = textoDoAviso(evento.tipo, evento.payload || {}, venda)
    if (!texto) return
    const corretor = typeof evento.payload?.corretor_id === 'string' ? evento.payload.corretor_id : null
    const destinos = new Set<string>(corretor ? [corretor] : [])
    if (evento.tipo === 'cobranca.atrasada') for (const id of await gestaoFinanceira(admin, evento.org_id)) destinos.add(id)
    if (!destinos.size) return

    const { data: ja, error: e1 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e1) throw new Error(`notificacoes: ${e1.message}`)
    for (const n of ja || []) destinos.delete(n.corretor_id as string)
    if (!destinos.size) return
    // a notificacao exige membro ativo da org: quem saiu da imobiliaria nao recebe
    const { data: ativos, error: e3 } = await admin.from('membros').select('usuario_id')
      .eq('org_id', evento.org_id as string).eq('status', 'ativo').in('usuario_id', [...destinos])
    if (e3) throw new Error(`membros: ${e3.message}`)
    const ok = new Set((ativos || []).map((m) => m.usuario_id as string))
    for (const d of [...destinos]) if (!ok.has(d)) destinos.delete(d)
    if (!destinos.size) return

    const novas = [...destinos].map((corretor_id) => ({
      corretor_id,
      org_id: evento.org_id,
      tipo: 'cobranca',
      titulo: texto.titulo,
      mensagem: texto.mensagem,
      rota: '/erp',
      lida: false,
      metadata: { cobrancaId: evento.agregado_id, contratoId: evento.payload?.contrato_id ?? null },
      evento_id: evento.id,
    }))
    const { error: e2 } = await admin.from('notificacoes').insert(novas)
    if (e2 && e2.code !== '23505') throw new Error(`notificacoes: ${e2.message}`)
  },
}
