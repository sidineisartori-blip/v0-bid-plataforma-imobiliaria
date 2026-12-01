'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

interface Corretor {
  full_name: string | null; creci: string | null; creci_estado: string | null; avatar_url: string | null
  nota_media: number | null; total_avaliacoes: number | null; deals_closed: number | null; score: number | null; bio: string | null
}

const cor = { fundo: '#0E0E0F', card: '#18181A', borda: '#2E2E30', texto: '#F0EDE6', mudo: '#9B9690', ouro: '#C9A84C' }

export default function EscolhaCorretorClient({ token, status, imovel, corretor }: {
  token: string
  status: string | null
  imovel: { tipo: string | null; negocio: string | null; cidade: string | null; bairro: string | null }
  corretor: Corretor | null
}) {
  const router = useRouter()
  const [enviando, setEnviando] = useState<string | null>(null)
  const [erro, setErro] = useState('')

  async function agir(acao: 'aceitar' | 'trocar') {
    setEnviando(acao); setErro('')
    const res = await fetch(`/api/public/gestor/${token}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao }),
    })
    const j = await res.json().catch(() => ({}))
    setEnviando(null)
    if (!res.ok) { setErro(j.error || 'Não foi possível concluir.'); return }
    router.refresh()
  }

  const local = [imovel.bairro, imovel.cidade].filter(Boolean).join(', ')
  let conteudo: React.ReactNode

  if (status === 'aceito') {
    conteudo = <p style={{ fontSize: 17 }}>Pronto! <strong>{corretor?.full_name}</strong> é o corretor do seu imóvel e vai falar com você pelo WhatsApp.</p>
  } else if (status === 'sem_corretor' || !corretor) {
    conteudo = <p style={{ fontSize: 17 }}>Nossa equipe vai indicar um corretor para o seu imóvel e entrará em contato em breve.</p>
  } else {
    const iniciais = (corretor.full_name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('')
    conteudo = (
      <>
        <p style={{ color: cor.mudo, fontSize: 14, marginTop: 0 }}>Este é o corretor credenciado mais próximo e melhor avaliado para o seu imóvel.</p>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 16, border: `1px solid ${cor.borda}`, borderRadius: 4, background: '#202022' }}>
          {corretor.avatar_url
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={corretor.avatar_url} alt="" width={64} height={64} style={{ borderRadius: '50%', objectFit: 'cover' }} />
            : <div aria-hidden style={{ width: 64, height: 64, borderRadius: '50%', background: 'rgba(201,168,76,0.15)', color: cor.ouro, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 20 }}>{iniciais}</div>}
          <div style={{ minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>{corretor.full_name}</p>
            {corretor.creci && <p style={{ margin: '2px 0 0', fontSize: 13, color: cor.mudo }}>CRECI {corretor.creci}{corretor.creci_estado ? `/${corretor.creci_estado}` : ''}</p>}
            <p style={{ margin: '6px 0 0', fontSize: 13, color: cor.mudo }}>
              Score BID {Math.round(Number(corretor.score ?? 50))}
              {corretor.total_avaliacoes ? ` · nota ${Number(corretor.nota_media).toFixed(1)} (${corretor.total_avaliacoes})` : ''}
              {corretor.deals_closed ? ` · ${corretor.deals_closed} negócios` : ''}
            </p>
          </div>
        </div>
        {corretor.bio && <p style={{ fontSize: 14, color: cor.mudo, lineHeight: 1.6 }}>{corretor.bio}</p>}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 20 }}>
          <button type="button" disabled={!!enviando} onClick={() => agir('aceitar')} style={{ flex: '1 1 180px', background: cor.ouro, color: cor.fundo, border: 'none', borderRadius: 2, padding: '12px 16px', fontWeight: 700, fontSize: 15, cursor: 'pointer' }}>
            {enviando === 'aceitar' ? 'Confirmando...' : 'Aceitar este corretor'}
          </button>
          <button type="button" disabled={!!enviando} onClick={() => agir('trocar')} style={{ flex: '1 1 180px', background: 'transparent', color: cor.texto, border: `1px solid ${cor.borda}`, borderRadius: 2, padding: '12px 16px', fontSize: 15, cursor: 'pointer' }}>
            {enviando === 'trocar' ? 'Buscando outro...' : 'Quero outro corretor'}
          </button>
        </div>
      </>
    )
  }

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '48px 16px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 4, padding: 24 }}>
        <p style={{ fontFamily: 'var(--font-serif, serif)', color: cor.ouro, letterSpacing: '0.15em', fontWeight: 700, margin: 0 }}>BID</p>
        <h1 style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 26, margin: '10px 0 4px' }}>Seu imóvel foi recebido</h1>
        <p style={{ color: cor.mudo, fontSize: 14, margin: '0 0 20px' }}>{[imovel.tipo, imovel.negocio && `para ${imovel.negocio.toLowerCase()}`, local].filter(Boolean).join(' · ')}</p>
        {conteudo}
        {erro && <p role="alert" style={{ color: '#E07A6B', fontSize: 13 }}>{erro}</p>}
      </div>
    </main>
  )
}
