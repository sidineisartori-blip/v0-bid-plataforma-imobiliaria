'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { formatarMes, mesAnterior, mesSeguinte, mesAtual, fmtBRLFull } from '@/lib/vencimento'
import ModalConfirm from '@/components/ui/ModalConfirm'

export interface Repasse {
  id: string
  contrato_id: string
  corretor_id: string
  competencia: string
  valor_aluguel: number
  taxa_administracao: number
  despesas_proprietario: number
  valor_liquido: number
  status: 'pendente' | 'realizado' | 'cancelado'
  data_repasse: string | null
  pix_chave: string | null
  banco: string | null
  agencia: string | null
  conta: string | null
  observacao: string | null
  created_at: string
  contrato?: {
    cliente_nome: string
    imovel?: { titulo: string; cidade: string } | null
    prop_nome?: string | null
    prop_whatsapp?: string | null
  } | null
}

interface Props {
  repasses: Repasse[]
  corretorId: string
  mesInicial: string
}

const STATUS_MAP = {
  pendente:  { label: 'Pendente',  cor: '#1D4ED8', bg: 'rgba(29,78,216,0.12)' },
  realizado: { label: 'Realizado', cor: '#15803D', bg: 'rgba(21,128,61,0.12)' },
  cancelado: { label: 'Cancelado', cor: '#DC2626', bg: 'rgba(220,38,38,0.12)'  },
}

export default function ERPRepasses({ repasses, corretorId, mesInicial }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [mes, setMes] = useState(mesInicial)
  const [realizandoId, setRealizandoId] = useState<string | null>(null)
  const [confirmarRealizar, setConfirmarRealizar] = useState<string | null>(null)
  const [detalheId, setDetalheId] = useState<string | null>(null)

  const filtrados = useMemo(
    () => repasses.filter((r: Repasse) => r.competencia.startsWith(mes)),
    [repasses, mes]
  )

  const kpis = useMemo(() => {
    const pendentes  = filtrados.filter((r: Repasse) => r.status === 'pendente')
    const realizados = filtrados.filter((r: Repasse) => r.status === 'realizado')
    return {
      totalPendente:  pendentes.reduce((s: number, r: Repasse) => s + r.valor_liquido, 0),
      qtdPendente:    pendentes.length,
      totalRealizado: realizados.reduce((s: number, r: Repasse) => s + r.valor_liquido, 0),
      qtdRealizado:   realizados.length,
      totalTaxa:      filtrados.reduce((s: number, r: Repasse) => s + r.taxa_administracao, 0),
    }
  }, [filtrados])

  async function executarRealizar(id: string) {
    setRealizandoId(id)
    await supabase
      .from('repasses')
      .update({ status: 'realizado', data_repasse: new Date().toISOString().split('T')[0] })
      .eq('id', id)
      .eq('corretor_id', corretorId)
    setRealizandoId(null)
    setConfirmarRealizar(null)
    router.refresh()
  }

  return (
    <div>
      {confirmarRealizar && (
        <ModalConfirm
          titulo="Confirmar realização do repasse?"
          descricao="Esta ação registrará o repasse como realizado com a data de hoje."
          tipo="aviso"
          labelConfirmar="Confirmar repasse"
          onConfirmar={() => executarRealizar(confirmarRealizar)}
          onCancelar={() => setConfirmarRealizar(null)}
          carregando={realizandoId === confirmarRealizar}
        />
      )}
      {/* Navegação temporal */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <button onClick={() => setMes(mesAnterior(mes))} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: '6px 14px', fontSize: 13, color: '#64748B', cursor: 'pointer' }}>← Anterior</button>
        <span style={{ fontSize: 15, fontWeight: 600, color: '#0F172A', minWidth: 100, textAlign: 'center' }}>{formatarMes(mes)}</span>
        <button onClick={() => setMes(mesSeguinte(mes))} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: '6px 14px', fontSize: 13, color: '#64748B', cursor: 'pointer' }}>Seguinte →</button>
        {mes !== mesAtual() && (
          <button onClick={() => setMes(mesAtual())} style={{ background: 'none', border: 'none', fontSize: 12, color: '#1D4ED8', cursor: 'pointer' }}>Mês atual</button>
        )}
      </div>

      {/* KPIs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        {[
          { label: 'A repassar',      val: fmtBRLFull(kpis.totalPendente),  sub: `${kpis.qtdPendente} proprietários`,  cor: '#1D4ED8' },
          { label: 'Repassado',       val: fmtBRLFull(kpis.totalRealizado), sub: `${kpis.qtdRealizado} realizados`,    cor: '#15803D' },
          { label: 'Taxa de adm.',    val: fmtBRLFull(kpis.totalTaxa),      sub: 'receita da imobiliária',              cor: '#64748B' },
        ].map((k) => (
          <div key={k.label} style={{ background: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: 8, padding: '14px 18px' }}>
            <p style={{ fontSize: 11, color: '#64748B', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{k.label}</p>
            <p style={{ fontSize: 20, fontWeight: 700, color: k.cor, marginBottom: 2 }}>{k.val}</p>
            <p style={{ fontSize: 12, color: '#64748B' }}>{k.sub}</p>
          </div>
        ))}
      </div>

      {/* Lista */}
      {filtrados.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748B', fontSize: 14 }}>
          Nenhum repasse em {formatarMes(mes)}.
        </div>
      ) : (
        <div style={{ background: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: 8 }}>
          <div style={{ padding: '8px 18px', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 11, color: '#64748B' }}>{filtrados.length} repasses</span>
            <span style={{ fontSize: 11, color: '#64748B' }}>
              Total líquido: <span style={{ color: '#1D4ED8', fontWeight: 600 }}>{fmtBRLFull(filtrados.reduce((s: number, r: Repasse) => s + r.valor_liquido, 0))}</span>
            </span>
          </div>
          {filtrados.map((r: Repasse, i: number) => {
            const sm = STATUS_MAP[r.status as keyof typeof STATUS_MAP] ?? { label: r.status || '—', cor: '#64748B', bg: 'rgba(100,116,139,0.12)' }
            const isDetalhe = detalheId === r.id
            return (
              <div key={r.id} style={{ borderBottom: i < filtrados.length - 1 ? '1px solid #E2E8F0' : 'none' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 12, padding: '13px 18px', alignItems: 'center' }}>
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 3, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#0F172A' }}>
                        {r.contrato?.prop_nome || r.contrato?.cliente_nome || '—'}
                      </span>
                      <span style={{ fontSize: 11, padding: '2px 7px', borderRadius: 8, background: sm.bg, color: sm.cor, fontWeight: 600 }}>{sm.label}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      {r.contrato?.imovel && (
                        <span style={{ fontSize: 12, color: '#64748B' }}>{r.contrato.imovel.titulo}</span>
                      )}
                      {/* Demonstrativo inline */}
                      <span style={{ fontSize: 12, color: '#64748B' }}>
                        Aluguel: <span style={{ color: '#0F172A' }}>{fmtBRLFull(r.valor_aluguel)}</span>
                        {' − '}Taxa: <span style={{ color: '#1D4ED8' }}>{fmtBRLFull(r.taxa_administracao)}</span>
                        {r.despesas_proprietario > 0 && <> {' − '}Desp.: <span style={{ color: '#DC2626' }}>{fmtBRLFull(r.despesas_proprietario)}</span></>}
                        {' = '}<span style={{ color: '#15803D', fontWeight: 600 }}>{fmtBRLFull(r.valor_liquido)}</span>
                      </span>
                    </div>
                    {(r.pix_chave || r.banco) && (
                      <div style={{ marginTop: 4, fontSize: 12, color: '#64748B' }}>
                        {r.pix_chave ? `Pix: ${r.pix_chave}` : `Banco ${r.banco} · Ag ${r.agencia} · Cc ${r.conta}`}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <button
                      onClick={() => setDetalheId(isDetalhe ? null : r.id)}
                      style={{ background: 'rgba(29,78,216,0.08)', border: '1px solid rgba(29,78,216,0.2)', borderRadius: 8, padding: '6px 12px', fontSize: 12, color: '#1D4ED8', cursor: 'pointer' }}
                    >
                      {isDetalhe ? 'Fechar' : 'Demonstrativo'}
                    </button>
                    {r.status === 'pendente' && (
                      <button
                        onClick={() => setConfirmarRealizar(r.id)}
                        disabled={realizandoId === r.id}
                        style={{ background: 'rgba(21,128,61,0.1)', border: '1px solid rgba(21,128,61,0.25)', borderRadius: 8, padding: '6px 14px', fontSize: 12, color: '#15803D', cursor: 'pointer', whiteSpace: 'nowrap' }}
                      >
                        {realizandoId === r.id ? '...' : 'Realizar'}
                      </button>
                    )}
                  </div>
                </div>
                {/* Demonstrativo expandido */}
                {isDetalhe && (
                  <div style={{ margin: '0 18px 14px', background: '#F4F6FA', border: '1px solid rgba(29,78,216,0.15)', borderRadius: 8, padding: '14px 18px' }}>
                    <p style={{ fontSize: 12, color: '#1D4ED8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10, fontWeight: 600 }}>Demonstrativo de Repasse</p>
                    <table style={{ width: '100%', fontSize: 13 }}>
                      <tbody>
                        {[
                          { label: 'Aluguel bruto', val: r.valor_aluguel, cor: '#0F172A' },
                          { label: `Taxa de administração`, val: -r.taxa_administracao, cor: '#1D4ED8' },
                          { label: 'Despesas do proprietário', val: -r.despesas_proprietario, cor: '#DC2626' },
                        ].map((row) => (
                          <tr key={row.label}>
                            <td style={{ padding: '3px 0', color: '#64748B' }}>{row.label}</td>
                            <td style={{ textAlign: 'right', padding: '3px 0', color: row.cor, fontWeight: 600 }}>
                              {row.val < 0 ? `− ${fmtBRLFull(Math.abs(row.val))}` : fmtBRLFull(row.val)}
                            </td>
                          </tr>
                        ))}
                        <tr style={{ borderTop: '1px solid rgba(29,78,216,0.15)' }}>
                          <td style={{ padding: '6px 0 3px', color: '#0F172A', fontWeight: 600 }}>Valor líquido ao proprietário</td>
                          <td style={{ textAlign: 'right', padding: '6px 0 3px', color: '#15803D', fontSize: 15, fontWeight: 700 }}>{fmtBRLFull(r.valor_liquido)}</td>
                        </tr>
                      </tbody>
                    </table>
                    {r.data_repasse && (
                      <p style={{ fontSize: 12, color: '#15803D', marginTop: 8 }}>
                        Realizado em {new Date(r.data_repasse + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
