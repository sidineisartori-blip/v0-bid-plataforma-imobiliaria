import type { clienteAdmin } from '@/lib/supabase/rota'
import { normalizar } from '@/lib/matching'

type Admin = ReturnType<typeof clienteAdmin>

/**
 * Distribuicao de leads organicos (PRD 5.1, 5.3, 6.0.1).
 *
 * Lead organico = cadastro feito na home do BID sem slug de corretor.
 *
 * Regra 2x: o corretor recebe no maximo (fator x inventario ativo) leads
 * organicos a cada 30 dias. O fator cai se o inventario nao e atualizado:
 *   atualizado ha menos de 30 dias -> 2x | 30-59 -> 1x | 60-89 -> 0,5x | 90+ -> 0
 * Trava: lead de proprietario so para quem tem imovel ativo; lead de
 * solicitacao so para quem tem solicitacao ativa.
 *
 * Ordem: proximidade (bairro de atuacao > mesma cidade) e depois score.
 * Sem ninguem elegivel, o lead fica sem corretor e gera alerta no admin.
 */
export type TipoLead = 'imovel' | 'busca'
export const JANELA_COTA_DIAS = 30

export function fatorCota(diasSemAtualizar: number): number {
  if (diasSemAtualizar < 30) return 2
  if (diasSemAtualizar < 60) return 1
  if (diasSemAtualizar < 90) return 0.5
  return 0
}

export interface Candidato {
  id: string
  full_name: string | null
  creci: string | null
  avatar_url: string | null
  nota_media: number | null
  score: number
  proximidade: number
  limite: number
  recebidos: number
}

function listaBairros(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((b) => normalizar(String(b))).filter(Boolean)
  if (typeof v === 'string') return v.split(/[,;]/).map(normalizar).filter(Boolean)
  return []
}

/** Corretores elegiveis para o lead, do melhor para o pior. */
export async function candidatosParaLead(
  admin: Admin,
  lead: { tipo: TipoLead; cidade: string; bairro?: string | null },
  excluir: string[] = []
): Promise<Candidato[]> {
  const agora = Date.now()
  const desde = new Date(agora - JANELA_COTA_DIAS * 86400000).toISOString()

  const [{ data: corretores }, { data: imoveis }, { data: sols }] = await Promise.all([
    admin.from('corretores')
      .select('id, full_name, creci, avatar_url, nota_media, city, bairros_atuacao, score, leads_bloqueados_ate, role, is_active')
      .eq('is_active', true),
    admin.from('imoveis').select('corretor_id, status, updated_at, created_at, source, atribuido_em'),
    admin.from('solicitacoes').select('corretor_id, status, updated_at, created_at, source, atribuido_em'),
  ])

  const stats = new Map<string, { imAtivos: number; solAtivas: number; ultima: number; recebidos: number }>()
  const s = (id: string) => {
    if (!stats.has(id)) stats.set(id, { imAtivos: 0, solAtivas: 0, ultima: 0, recebidos: 0 })
    return stats.get(id)!
  }
  for (const i of imoveis || []) {
    if (!i.corretor_id) continue
    const x = s(i.corretor_id)
    if (['disponivel', 'ativo'].includes(i.status)) {
      x.imAtivos++
      x.ultima = Math.max(x.ultima, new Date(i.updated_at || i.created_at).getTime())
    }
    if (i.source === 'organico' && i.atribuido_em && i.atribuido_em >= desde) x.recebidos++
  }
  for (const r of sols || []) {
    if (!r.corretor_id) continue
    const x = s(r.corretor_id)
    if (r.status === 'ativa') {
      x.solAtivas++
      x.ultima = Math.max(x.ultima, new Date(r.updated_at || r.created_at).getTime())
    }
    if (r.source === 'organico' && r.atribuido_em && r.atribuido_em >= desde) x.recebidos++
  }

  const cidade = normalizar(lead.cidade)
  const bairro = normalizar(lead.bairro)

  return (corretores || [])
    .filter((c) => c.role !== 'admin' && !excluir.includes(c.id))
    .filter((c) => !c.leads_bloqueados_ate || new Date(c.leads_bloqueados_ate).getTime() <= agora)
    .map((c) => {
      const x = stats.get(c.id) || { imAtivos: 0, solAtivas: 0, ultima: 0, recebidos: 0 }
      const ativos = x.imAtivos + x.solAtivas
      const dias = x.ultima ? (agora - x.ultima) / 86400000 : Infinity
      const limite = Math.floor(fatorCota(dias) * ativos)
      const bairros = listaBairros(c.bairros_atuacao)
      const mesmaCidade = normalizar(c.city) === cidade
      const proximidade = mesmaCidade && bairro && bairros.includes(bairro) ? 2 : mesmaCidade ? 1 : 0
      const trava = lead.tipo === 'imovel' ? x.imAtivos > 0 : x.solAtivas > 0
      return {
        ok: trava && proximidade > 0 && x.recebidos < limite,
        cand: {
          id: c.id, full_name: c.full_name, creci: c.creci, avatar_url: c.avatar_url,
          nota_media: c.nota_media, score: Number(c.score ?? 50), proximidade, limite, recebidos: x.recebidos,
        } as Candidato,
      }
    })
    .filter((r) => r.ok)
    .map((r) => r.cand)
    .sort((a, b) => b.proximidade - a.proximidade || b.score - a.score)
}

/** PRD 5.3: lead sem corretor elegivel vira alerta de redirecionamento manual. */
export async function alertarRedirecionamento(
  admin: Admin,
  lead: { tipo: TipoLead; id: string; cidade: string; bairro?: string | null },
  motivo = 'Nenhum corretor atende os critérios de score, cota e trava para esta região.'
) {
  await admin.from('alertas_admin').insert({
    tipo: 'redirecionamento_manual',
    titulo: `${lead.tipo === 'imovel' ? 'Imóvel' : 'Solicitação'} sem corretor em ${lead.cidade}${lead.bairro ? ` (${lead.bairro})` : ''}`,
    mensagem: motivo,
    imovel_id: lead.tipo === 'imovel' ? lead.id : null,
    solicitacao_id: lead.tipo === 'busca' ? lead.id : null,
  })
}
