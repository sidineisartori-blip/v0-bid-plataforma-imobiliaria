'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

interface Entrega { consumidor: string; status: string; tentativas: number; erro: string | null }
interface Falha {
  id: string; tipo: string; chave_idempotencia: string; status: string; tentativas: number
  ultimo_erro: string | null; proxima_tentativa_em: string; created_at: string; entregas: Entrega[]
}
interface Recente { id: string; tipo: string; chave_idempotencia: string; status: string; tentativas: number; origem: string; created_at: string; processado_em: string | null }
interface ErroPub { id: string; tipo: string; agregado: string | null; agregado_id: string | null; erro: string | null; created_at: string }
interface Estado {
  contagens: Record<string, number>
  falhas: Falha[]
  recentes: Recente[]
  errosPublicacao: ErroPub[]
  reconciliados7d: number
}

const cor = { fundo: '#F4F6FA', card: '#FFFFFF', borda: '#E2E8F0', texto: '#0F172A', mudo: '#64748B', azul: '#1D4ED8', verde: '#15803D', verm: '#DC2626', amarelo: '#B45309' }
const btn: React.CSSProperties = { background: cor.azul, color: '#FFFFFF', border: 'none', borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }
const btnSec: React.CSSProperties = { ...btn, background: 'transparent', color: cor.azul, border: `1px solid ${cor.azul}` }
const secao: React.CSSProperties = { background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 16 }
const ROTULO: Record<string, string> = { pendente: 'Pendentes', processando: 'Processando', processado: 'Processados', falhou: 'Falharam', descartado: 'Descartados' }
const COR_STATUS: Record<string, string> = { pendente: cor.amarelo, processando: cor.azul, processado: cor.verde, falhou: cor.verm, descartado: cor.mudo }
const data = (s: string | null) => (s ? new Date(s).toLocaleString('pt-BR') : '—')

export default function EventosAdminClient() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const res = await fetch('/api/admin/eventos')
    if (res.status === 401) { window.location.href = '/admin/login'; return }
    setEstado(await res.json())
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function acao(body: object, ok: string) {
    setOcupado(true); setMsg('')
    const res = await fetch('/api/admin/eventos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await res.json().catch(() => ({}))
    setOcupado(false)
    setMsg(res.ok ? (j.reservados !== undefined ? `${j.reservados} na fila: ${j.processados} processados, ${j.reagendados} reagendados, ${j.falharam} falharam.` : ok) : j.error || 'Erro')
    carregar()
  }

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '32px 16px' }}>
      <div style={{ maxWidth: 960, margin: '0 auto', display: 'grid', gap: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <Link href="/admin/painel" style={{ color: cor.mudo, fontSize: 13 }}>← Painel</Link>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: '6px 0 0' }}>Eventos</h1>
            <p style={{ color: cor.mudo, fontSize: 13, margin: '4px 0 0' }}>Fila de eventos do sistema (piloto: aviso de novo match aos corretores).</p>
          </div>
          <button style={btn} disabled={ocupado} onClick={() => acao({ acao: 'processar_agora' }, '')}>Processar fila agora</button>
        </div>
        {msg && <p role="status" style={{ margin: 0, color: cor.azul, fontSize: 13 }}>{msg}</p>}

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
          {Object.keys(ROTULO).map((s) => (
            <div key={s} style={secao}>
              <p style={{ margin: 0, fontSize: 12, color: cor.mudo }}>{ROTULO[s]}</p>
              <p style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 700, color: COR_STATUS[s] }}>{estado ? estado.contagens[s] ?? 0 : '…'}</p>
            </div>
          ))}
          <div style={secao}>
            <p style={{ margin: 0, fontSize: 12, color: cor.mudo }}>Erros de publicação (7 dias)</p>
            <p style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 700, color: estado?.errosPublicacao.length ? cor.verm : cor.texto }}>{estado ? estado.errosPublicacao.length : '…'}</p>
          </div>
          <div style={secao}>
            <p style={{ margin: 0, fontSize: 12, color: cor.mudo }}>Republicados (7 dias)</p>
            <p style={{ margin: '4px 0 0', fontSize: 24, fontWeight: 700 }}>{estado ? estado.reconciliados7d : '…'}</p>
          </div>
        </section>

        <section style={secao}>
          <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>Falhas</h2>
          {!estado ? <p style={{ color: cor.mudo, fontSize: 13 }}>Carregando...</p> : estado.falhas.length === 0 ? (
            <p style={{ color: cor.mudo, fontSize: 13, margin: 0 }}>Nenhuma falha. Tudo certo.</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
              {estado.falhas.map((f) => (
                <li key={f.id} style={{ border: `1px solid ${cor.borda}`, borderRadius: 8, padding: 12, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <div>
                      <strong>{f.tipo}</strong> <span style={{ color: COR_STATUS[f.status] }}>· {ROTULO[f.status] || f.status}</span>
                      <span style={{ color: cor.mudo }}> · {f.tentativas} tentativa(s) · criado {data(f.created_at)}</span>
                      {f.status === 'pendente' && <span style={{ color: cor.mudo }}> · próxima {data(f.proxima_tentativa_em)}</span>}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button style={btn} disabled={ocupado} onClick={() => acao({ acao: 'reprocessar', id: f.id }, 'Evento devolvido à fila.')}>Reprocessar</button>
                      <button style={btnSec} disabled={ocupado} onClick={() => acao({ acao: 'descartar', id: f.id }, 'Evento descartado.')}>Descartar</button>
                    </div>
                  </div>
                  <p style={{ margin: '6px 0 0', color: cor.verm, wordBreak: 'break-word' }}>{f.ultimo_erro}</p>
                  {f.entregas?.length > 0 && (
                    <p style={{ margin: '4px 0 0', color: cor.mudo }}>
                      {f.entregas.map((e) => `${e.consumidor}: ${e.status}`).join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {estado && estado.errosPublicacao.length > 0 && (
          <section style={secao}>
            <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>Erros de publicação</h2>
            <p style={{ fontSize: 12, color: cor.mudo, margin: '0 0 8px' }}>O registro foi salvo, mas o evento não. A reconciliação (a cada 5 min) republica sozinha.</p>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
              {estado.errosPublicacao.map((e) => (
                <li key={e.id}>{data(e.created_at)} · {e.tipo} · <code>{e.agregado_id}</code> · <span style={{ color: cor.verm }}>{e.erro}</span></li>
              ))}
            </ul>
          </section>
        )}

        <section style={secao}>
          <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>Últimos eventos</h2>
          {estado?.recentes.length ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', color: cor.mudo }}>
                  <th style={{ padding: '4px 0' }}>Tipo</th><th>Status</th><th>Origem</th><th>Criado</th><th>Processado</th>
                </tr>
              </thead>
              <tbody>
                {estado.recentes.map((r) => (
                  <tr key={r.id} style={{ borderTop: `1px solid ${cor.borda}` }}>
                    <td style={{ padding: '6px 0' }}>{r.tipo}</td>
                    <td style={{ color: COR_STATUS[r.status] }}>{ROTULO[r.status] || r.status}</td>
                    <td style={{ color: cor.mudo }}>{r.origem}</td>
                    <td>{data(r.created_at)}</td>
                    <td>{data(r.processado_em)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p style={{ color: cor.mudo, fontSize: 13, margin: 0 }}>{estado ? 'Nenhum evento ainda. O primeiro aparece no próximo match.' : 'Carregando...'}</p>}
        </section>
      </div>
    </main>
  )
}
