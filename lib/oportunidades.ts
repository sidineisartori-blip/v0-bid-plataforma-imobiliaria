import type { clienteAdmin } from '@/lib/supabase/rota'
import { calcularMatch, bandaMatch, type BandaMatch } from '@/lib/matching'

type Admin = ReturnType<typeof clienteAdmin>

/**
 * Painel de oportunidades (PRD 5.3): cruza o inventario do corretor (imoveis
 * e solicitacoes ativos) com o que os OUTROS corretores tem no sistema e
 * classifica em forte (80-100), medio (51-79) e fraco (ate 50).
 * Dados do outro lado saem sem nome/contato/endereco (PRD 4.2).
 */
export interface Oportunidade {
  chave: string
  score: number
  banda: BandaMatch
  meuLado: 'imovel' | 'solicitacao'
  imovelId: string
  solicitacaoId: string
  meuTitulo: string
  outro: { tipo_imovel: string | null; tipo_negocio: string | null; cidade: string | null; bairro: string | null; valor: number | null; quartos: number | null }
  jaProposto: boolean
  criadoEm: string
}

const ATIVO = ['disponivel', 'ativo']

export async function oportunidadesDoCorretor(admin: Admin, userId: string, limite = 90): Promise<Oportunidade[]> {
  const [{ data: imoveis }, { data: sols }, { data: matches }] = await Promise.all([
    admin.from('imoveis').select('*').in('status', ATIVO).eq('matching_ativo', true),
    admin.from('solicitacoes').select('*').eq('status', 'ativa'),
    admin.from('matches').select('imovel_id, solicitacao_id'),
  ])
  const ja = new Set((matches || []).map((m) => `${m.imovel_id}:${m.solicitacao_id}`))
  const meusIm = (imoveis || []).filter((i) => i.corretor_id === userId)
  const meusSol = (sols || []).filter((s) => s.corretor_id === userId)
  const outrosIm = (imoveis || []).filter((i) => i.corretor_id && i.corretor_id !== userId)
  const outrosSol = (sols || []).filter((s) => s.corretor_id && s.corretor_id !== userId)

  const res: Oportunidade[] = []
  for (const im of meusIm) {
    for (const s of outrosSol) {
      const { score } = calcularMatch(im, s)
      if (score <= 0) continue
      res.push({
        chave: `${im.id}:${s.id}`, score, banda: bandaMatch(score), meuLado: 'imovel',
        imovelId: im.id, solicitacaoId: s.id, meuTitulo: im.titulo || `${im.tipo_imovel} em ${im.bairro || im.cidade}`,
        outro: { tipo_imovel: s.tipo_imovel, tipo_negocio: s.tipo_negocio, cidade: s.cidade, bairro: s.bairro_desejado, valor: s.valor_max, quartos: s.quartos },
        jaProposto: ja.has(`${im.id}:${s.id}`), criadoEm: s.created_at,
      })
    }
  }
  for (const s of meusSol) {
    for (const im of outrosIm) {
      const { score } = calcularMatch(im, s)
      if (score <= 0) continue
      res.push({
        chave: `${im.id}:${s.id}`, score, banda: bandaMatch(score), meuLado: 'solicitacao',
        imovelId: im.id, solicitacaoId: s.id, meuTitulo: `Pedido de ${s.cliente_nome || 'cliente'} — ${s.tipo_imovel} em ${s.cidade}`,
        outro: { tipo_imovel: im.tipo_imovel, tipo_negocio: im.tipo_negocio, cidade: im.cidade, bairro: im.bairro, valor: im.valor, quartos: im.quartos },
        jaProposto: ja.has(`${im.id}:${s.id}`), criadoEm: im.created_at,
      })
    }
  }
  return res.sort((a, b) => b.score - a.score || b.criadoEm.localeCompare(a.criadoEm)).slice(0, limite)
}
