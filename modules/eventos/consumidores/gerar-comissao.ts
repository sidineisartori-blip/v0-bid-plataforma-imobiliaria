import type { Consumidor } from '../tipos'
import { brl, textoPendencia } from '@/modules/comissoes/regras/comissoes'

/**
 * negocio.fechado (0020) -> comissao prevista (0028) de cada organizacao do negocio,
 * e aviso ao vendedor: o valor previsto ou o que falta informar.
 * Idempotente: comissao_gerar nao duplica (chave do negocio + organizacao + lado)
 * e o aviso e unico por (evento_id, corretor_id).
 */
export const gerarComissao: Consumidor = {
  nome: 'gerar_comissao',
  async executar(admin, evento) {
    const p = evento.payload as { negociacao_id?: string; parceria_id?: string }
    const negociacaoId = p.negociacao_id || evento.agregado_id
    if (!negociacaoId) return

    const { error } = await admin.rpc('comissao_gerar', { p_negociacao: negociacaoId })
    if (error) throw new Error(`comissao_gerar: ${error.message}`)

    const chave = p.parceria_id || negociacaoId
    const { data: comissoes, error: e1 } = await admin.from('comissoes')
      .select('id, org_id, vendedor_id, valor_lado, pendencia, status').eq('chave_negocio', chave)
    if (e1) throw new Error(`comissoes: ${e1.message}`)

    const { data: ja, error: e2 } = await admin.from('notificacoes').select('corretor_id').eq('evento_id', evento.id)
    if (e2) throw new Error(`notificacoes: ${e2.message}`)
    const avisados = new Set((ja || []).map((n) => n.corretor_id as string))

    const novas = (comissoes || [])
      .filter((c) => c.vendedor_id && c.org_id && c.status === 'prevista' && !avisados.has(c.vendedor_id))
      .map((c) => {
        const falta = textoPendencia(c.pendencia)
        return {
          corretor_id: c.vendedor_id,
          org_id: c.org_id,
          tipo: 'comissao',
          titulo: falta ? 'Informe a comissão do negócio' : 'Comissão prevista',
          mensagem: falta
            ? `${falta}. Abra o negócio no CRM e escolha uma opção.`
            : `Negócio fechado: comissão prevista de ${brl(Number(c.valor_lado))}. Aguarda conferência.`,
          rota: '/crm',
          lida: false,
          metadata: { comissaoId: c.id, negociacaoId },
          evento_id: evento.id,
        }
      })
    if (!novas.length) return
    const { error: e3 } = await admin.from('notificacoes').insert(novas)
    if (e3 && e3.code !== '23505') throw new Error(`notificacoes: ${e3.message}`)
  },
}
