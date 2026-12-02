import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { clienteAdmin } from '@/lib/supabase/rota'
import { normalizar } from '@/lib/matching'
import MapaDemandaClient, { type CelulaDemanda } from '@/components/demanda/MapaDemandaClient'

export const dynamic = 'force-dynamic'

// PRD 9.1: Mapa de Calor da demanda reprimida — modulo premium
const PLANOS_PREMIUM = ['premium', 'enterprise']

export default async function DemandaPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: eu } = await supabase.from('corretores').select('plano, role, city').eq('id', user.id).single()
  const temAcesso = PLANOS_PREMIUM.includes(eu?.plano || '') || ['admin', 'admin_completo'].includes(eu?.role || '')

  if (!temAcesso) {
    return (
      <div className="bid-pagina" style={{ padding: 32, maxWidth: 720 }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: '0 0 8px', color: 'var(--color-text)' }}>Mapa de Demanda</h1>
        <p style={{ color: 'var(--color-muted)', fontSize: 14, lineHeight: 1.6 }}>
          Veja onde estão os compradores e locatários e o que eles procuram antes mesmo de captar o imóvel:
          pedidos ativos por bairro comparados com a oferta disponível. Recurso do plano Premium.
        </p>
        <Link href="/plano" style={{ display: 'inline-block', marginTop: 12, background: 'var(--color-gold)', color: '#FFFFFF', padding: '12px 20px', borderRadius: 8, fontWeight: 600, fontSize: 15, textDecoration: 'none' }}>
          Conhecer o plano Premium
        </Link>
      </div>
    )
  }

  // Agregado de todo o ecossistema, sem dados pessoais
  const admin = clienteAdmin()
  const [{ data: sols }, { data: ims }] = await Promise.all([
    admin.from('solicitacoes').select('cidade, bairro_desejado, bairros_desejados, tipo_imovel, tipo_negocio, valor_max, quartos').eq('status', 'ativa'),
    admin.from('imoveis').select('cidade, bairro').in('status', ['disponivel', 'ativo']),
  ])

  const mapa = new Map<string, CelulaDemanda & { orcamentos: number[]; tiposMap: Map<string, number> }>()
  const nomeCidade = new Map<string, string>()
  const celula = (cidade: string, bairro: string) => {
    const kc = normalizar(cidade)
    if (!nomeCidade.has(kc)) nomeCidade.set(kc, cidade.trim())
    const k = `${kc}|${normalizar(bairro)}`
    if (!mapa.has(k)) mapa.set(k, { cidade: nomeCidade.get(kc)!, bairro, pedidos: 0, ofertas: 0, orcamentoMediano: null, tipos: [], orcamentos: [], tiposMap: new Map() })
    return mapa.get(k)!
  }
  const QUALQUER = 'Qualquer bairro'

  for (const s of sols || []) {
    if (!s.cidade) continue
    const bairros = s.bairros_desejados?.length ? s.bairros_desejados : (s.bairro_desejado || '').split(/[,;]/).map((b: string) => b.trim()).filter(Boolean)
    for (const b of bairros.length ? bairros : [QUALQUER]) {
      const c = celula(s.cidade, b)
      c.pedidos++
      if (s.valor_max) c.orcamentos.push(Number(s.valor_max))
      const t = [s.tipo_imovel, s.tipo_negocio].filter(Boolean).join(' · ')
      if (t) c.tiposMap.set(t, (c.tiposMap.get(t) || 0) + 1)
    }
  }
  for (const i of ims || []) {
    if (!i.cidade) continue
    const k = `${normalizar(i.cidade)}|${normalizar(i.bairro || '')}`
    if (mapa.has(k)) mapa.get(k)!.ofertas++
  }

  const celulas: CelulaDemanda[] = [...mapa.values()].map(({ orcamentos, tiposMap, ...c }) => {
    const o = orcamentos.sort((a, b) => a - b)
    return {
      ...c,
      orcamentoMediano: o.length ? o[Math.floor(o.length / 2)] : null,
      tipos: [...tiposMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, n]) => `${t} (${n})`),
    }
  })

  return <MapaDemandaClient celulas={celulas} cidadeInicial={eu?.city || null} />
}
