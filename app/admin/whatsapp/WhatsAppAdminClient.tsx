'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'

interface Estado {
  config: Record<string, boolean>
  modelos: { name: string; status: string; category: string; language: string }[]
  erro?: string
}

const cor = { fundo: '#0E0E0F', card: '#181819', borda: '#232324', texto: '#F0EDE6', mudo: '#9B9690', ouro: '#C9A84C', verde: '#5CB88A', verm: '#E05C5C' }
const btn: React.CSSProperties = { background: cor.ouro, color: cor.fundo, border: 'none', borderRadius: 2, padding: '9px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
const ROTULO: Record<string, string> = {
  token: 'WHATSAPP_TOKEN', numero: 'WHATSAPP_PHONE_NUMBER_ID', conta: 'WHATSAPP_BUSINESS_ACCOUNT_ID',
  segredoApp: 'WHATSAPP_APP_SECRET', tokenWebhook: 'WHATSAPP_VERIFY_TOKEN',
}
const STATUS: Record<string, string> = { APPROVED: 'Aprovado', PENDING: 'Em análise', REJECTED: 'Recusado', PAUSED: 'Pausado', DISABLED: 'Desativado' }

export default function WhatsAppAdminClient() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [msg, setMsg] = useState('')
  const [telefone, setTelefone] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    const res = await fetch('/api/admin/whatsapp')
    if (res.status === 401) { window.location.href = '/admin/login'; return }
    setEstado(await res.json())
  }, [])
  useEffect(() => { carregar() }, [carregar])

  async function acao(body: object) {
    setOcupado(true); setMsg('')
    const res = await fetch('/api/admin/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await res.json().catch(() => ({}))
    setOcupado(false)
    if (j.resultados) {
      const falhas = j.resultados.filter((r: { ok: boolean }) => !r.ok)
      setMsg(falhas.length
        ? `Enviados com ressalvas: ${falhas.map((f: { modelo: string; erro: string }) => `${f.modelo} (${f.erro})`).join('; ')}`
        : 'Modelos enviados para aprovação da Meta. Costuma levar de minutos a algumas horas.')
    } else setMsg(res.ok ? 'Mensagem de teste enviada. Confira o WhatsApp.' : j.error || j.erro || 'Erro')
    carregar()
  }

  const tudoConfigurado = estado && Object.values(estado.config).every(Boolean)

  return (
    <main style={{ minHeight: '100vh', background: cor.fundo, color: cor.texto, padding: '32px 16px' }}>
      <div style={{ maxWidth: 820, margin: '0 auto', display: 'grid', gap: 24 }}>
        <div>
          <Link href="/admin/painel" style={{ color: cor.mudo, fontSize: 13 }}>← Painel</Link>
          <h1 style={{ fontFamily: 'var(--font-serif, serif)', fontSize: 24, margin: '6px 0 0' }}>WhatsApp oficial (Meta)</h1>
        </div>
        {msg && <p role="status" style={{ margin: 0, color: cor.ouro, fontSize: 13 }}>{msg}</p>}

        <section style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 2, padding: 16 }}>
          <h2 style={{ fontSize: 15, margin: '0 0 10px' }}>1. Configuração na Vercel</h2>
          {!estado ? <p style={{ color: cor.mudo }}>Carregando...</p> : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6, fontSize: 13 }}>
              {Object.entries(estado.config).map(([k, ok]) => (
                <li key={k} style={{ color: ok ? cor.verde : cor.verm }}>{ok ? '✓' : '✗'} <code>{ROTULO[k] || k}</code></li>
              ))}
            </ul>
          )}
          {estado?.erro && <p style={{ color: cor.verm, fontSize: 13 }}>Meta respondeu: {estado.erro}</p>}
        </section>

        <section style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 2, padding: 16 }}>
          <h2 style={{ fontSize: 15, margin: '0 0 6px' }}>2. Teste de envio</h2>
          <p style={{ fontSize: 12, color: cor.mudo, margin: '0 0 10px' }}>Envia o modelo padrão &quot;hello_world&quot; da Meta para um número seu.</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input aria-label="Seu WhatsApp com DDD" placeholder="Seu WhatsApp com DDD" value={telefone} onChange={(e) => setTelefone(e.target.value)}
              style={{ background: '#232324', border: `1px solid ${cor.borda}`, color: cor.texto, borderRadius: 2, padding: '8px 10px', fontSize: 13, flex: '1 1 220px' }} />
            <button style={btn} disabled={!tudoConfigurado || ocupado || !telefone} onClick={() => acao({ acao: 'teste', telefone })}>Enviar teste</button>
          </div>
        </section>

        <section style={{ background: cor.card, border: `1px solid ${cor.borda}`, borderRadius: 2, padding: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: 15, margin: 0 }}>3. Modelos de mensagem</h2>
            <button style={btn} disabled={!tudoConfigurado || ocupado} onClick={() => acao({ acao: 'cadastrar_modelos' })}>Enviar modelos para aprovação</button>
          </div>
          <p style={{ fontSize: 12, color: cor.mudo, margin: '6px 0 12px' }}>Mensagens que o BID inicia (aviso de match, busca ativa, follow-up, novo lead) só saem depois de aprovadas pela Meta.</p>
          {estado?.modelos?.length ? (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <tbody>
                {estado.modelos.map((m) => (
                  <tr key={`${m.name}-${m.language}`}>
                    <td style={{ padding: '6px 0', borderBottom: `1px solid ${cor.borda}` }}><code>{m.name}</code></td>
                    <td style={{ padding: '6px 0', borderBottom: `1px solid ${cor.borda}`, color: cor.mudo }}>{m.category}</td>
                    <td style={{ padding: '6px 0', borderBottom: `1px solid ${cor.borda}`, color: m.status === 'APPROVED' ? cor.verde : m.status === 'REJECTED' ? cor.verm : cor.ouro }}>{STATUS[m.status] || m.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p style={{ fontSize: 13, color: cor.mudo, margin: 0 }}>Nenhum modelo do BID cadastrado ainda.</p>}
        </section>
      </div>
    </main>
  )
}
