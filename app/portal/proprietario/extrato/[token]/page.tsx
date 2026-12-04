'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

interface RepassePortal {
  id: string
  competencia: string
  aluguel: number
  encargos: number
  taxaPct: number | null
  taxa: number
  liquido: number
  status: string
  recebidoEm: string | null
  previstoPara: string | null
  dataRepasse: string | null
  despesas: { rotulo: string; valor: number }[]
}

interface Extrato {
  proprietario: string | null
  inquilino: string | null
  imovel: string | null
  repasses: RepassePortal[]
  despesasEsperando: { rotulo: string; valor: number; data: string }[]
  aguardandoAluguel: { competencia: string; vencimento: string | null; atrasado: boolean }[]
}

const C = { bg: '#F4F6FA', card: '#FFFFFF', border: '#E2E8F0', azul: '#1D4ED8', text: '#0F172A', muted: '#64748B', verde: '#15803D' }
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const dataBR = (s: string) => new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR')
const mesBR = (s: string) => { const t = new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return t.charAt(0).toUpperCase() + t.slice(1) }

/** Portal do proprietário (Fase 4, Etapa 3): extrato dos repasses, só leitura, pelo link. */
export default function PortalProprietarioExtrato() {
  const { token } = useParams() as { token: string }
  const [dados, setDados] = useState<Extrato | null>(null)
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'invalido' | 'erro'>('carregando')

  useEffect(() => {
    fetch(`/api/portal/proprietario/extrato/${token}`, { cache: 'no-store' })
      .then(async (r) => {
        if (r.status === 404) { setEstado('invalido'); return }
        if (!r.ok) { setEstado('erro'); return }
        setDados(await r.json())
        setEstado('ok')
      })
      .catch(() => setEstado('erro'))
  }, [token])

  if (estado !== 'ok' || !dados) {
    return (
      <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <p style={{ color: C.muted, fontSize: 15, textAlign: 'center' }}>
          {estado === 'carregando' ? 'Carregando…' : estado === 'invalido' ? 'Este link não é válido. Peça um novo link à imobiliária.' : 'Não foi possível carregar agora. Tente de novo em instantes.'}
        </p>
      </div>
    )
  }

  const nome = dados.proprietario?.trim().split(/\s+/)[0]
  const linha = (rotulo: string, valor: string, cor = C.text, peso = 400) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14, color: cor, fontWeight: peso, padding: '2px 0' }}>
      <span>{rotulo}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{valor}</span>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: C.bg, padding: '24px 16px' }}>
      <div style={{ maxWidth: 560, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <p style={{ fontSize: 12, color: C.azul, textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0 }}>Extrato do proprietário</p>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: C.text, margin: '4px 0 0' }}>{nome ? `Olá, ${nome}` : 'Seus repasses'}</h1>
          {dados.imovel && <p style={{ fontSize: 14, color: C.muted, margin: '4px 0 0' }}>{dados.imovel}</p>}
        </div>

        {dados.aguardandoAluguel.length > 0 && (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: 16 }}>
            {dados.aguardandoAluguel.map((a) => (
              <p key={a.competencia} style={{ fontSize: 14, color: a.atrasado ? '#B45309' : C.muted, margin: '2px 0' }}>
                Aluguel de {mesBR(a.competencia)}: {a.atrasado ? 'em atraso, a imobiliária está cobrando' : `aguardando pagamento${a.vencimento ? ` (vence em ${dataBR(a.vencimento)})` : ''}`}.
              </p>
            ))}
          </div>
        )}

        {dados.repasses.length === 0 ? (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: 24, textAlign: 'center', color: C.muted, fontSize: 14 }}>
            Ainda não há repasses. Assim que o aluguel for recebido, o repasse aparece aqui.
          </div>
        ) : dados.repasses.map((r) => (
          <div key={r.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, marginBottom: 8 }}>
              <p style={{ fontSize: 16, fontWeight: 700, color: C.text, margin: 0 }}>{mesBR(r.competencia)}</p>
              <p style={{ fontSize: 13, fontWeight: 600, margin: 0, color: r.status === 'realizado' ? C.verde : C.azul }}>
                {r.status === 'realizado'
                  ? `Repassado${r.dataRepasse ? ` em ${dataBR(r.dataRepasse)}` : ''}`
                  : `Previsto para ${r.previstoPara ? dataBR(r.previstoPara) : 'breve'}`}
              </p>
            </div>
            {linha(`Aluguel recebido${r.recebidoEm ? ` em ${dataBR(r.recebidoEm)}` : ''}`, brl(r.aluguel))}
            {r.encargos > 0 && linha('Multa e juros pagos pelo inquilino', `+ ${brl(r.encargos)}`)}
            {linha(`Taxa de administração${r.taxaPct ? ` (${String(r.taxaPct).replace('.', ',')}%)` : ''}`, `− ${brl(r.taxa)}`, C.muted)}
            {r.despesas.map((d, i) => <div key={i}>{linha(d.rotulo, `− ${brl(d.valor)}`, C.muted)}</div>)}
            <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 6, paddingTop: 6 }}>
              {linha('Valor do repasse', brl(r.liquido), r.status === 'realizado' ? C.verde : C.text, 700)}
            </div>
          </div>
        ))}

        {dados.despesasEsperando.length > 0 && (
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: 16 }}>
            <p style={{ fontSize: 14, fontWeight: 600, color: C.text, margin: '0 0 6px' }}>Despesas pagas pela imobiliária, a descontar no próximo repasse</p>
            {dados.despesasEsperando.map((d, i) => <div key={i}>{linha(`${d.rotulo} (${dataBR(d.data)})`, brl(d.valor), C.muted)}</div>)}
          </div>
        )}

        <p style={{ fontSize: 12, color: C.muted, textAlign: 'center', margin: 0 }}>Dúvidas sobre os valores? Fale com a imobiliária.</p>
      </div>
    </div>
  )
}
