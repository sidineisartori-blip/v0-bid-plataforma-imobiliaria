'use client'
import { ListaCarregando } from './NavegadorMes'

import { useState, useEffect, useCallback } from 'react'
import ModalVistoria from './ModalVistoria'
import { useToastSimples, ToastContainer } from '@/components/ui/ToastSimples'
import type { Contrato } from './ERPClient'
import { Escolhas } from '@/components/ui/Escolhas'
import { MODELOS_VISTORIA, modeloSugerido, montarItensVistoria, resumoModelo, type ModeloVistoria } from '@/modules/financeiro/regras/vistoria-modelos'

export interface Vistoria {
  id: string
  contrato_id: string
  tipo: 'entrada' | 'saida'
  status: 'em_preenchimento' | 'finalizada'
  data_vistoria: string | null
  observacoes_gerais: string | null
  assinado_por_corretor_em: string | null
  created_at: string
  contrato?: {
    cliente_nome: string
    imovel?: { titulo: string; cidade: string } | null
  } | null
}

const TIPO_MAP = {
  entrada: { label: 'Entrada', cor: '#15803D', bg: 'rgba(21,128,61,0.12)' },
  saida:   { label: 'Saída',   cor: '#DC2626', bg: 'rgba(220,38,38,0.12)' },
}

const STATUS_MAP = {
  em_preenchimento: { label: 'Em Preenchimento', cor: '#1D4ED8', bg: 'rgba(29,78,216,0.12)' },
  finalizada:       { label: 'Finalizada',        cor: '#15803D', bg: 'rgba(21,128,61,0.12)' },
}

interface Props {
  contratos: Contrato[]
}

const INP: React.CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: 8,
  padding: '8px 12px',
  fontSize: 13,
  color: '#0F172A',
  outline: 'none',
}

export default function ERPVistorias({ contratos }: Props) {
  const [vistorias, setVistorias]       = useState<Vistoria[]>([])
  const [carregando, setCarregando]     = useState(true)
  const [modalAberto, setModalAberto]   = useState(false)
  const [vistoriaAtual, setVistoriaAtual] = useState<Vistoria | null>(null)
  const [filtroContrato, setFiltroContrato] = useState('')
  const [filtroTipo, setFiltroTipo]     = useState('')
  const [criando, setCriando]           = useState(false)
  const [formCriar, setFormCriar]       = useState({ contratoId: '', tipo: 'entrada', data: '' })
  const [modeloEscolhido, setModeloEscolhido] = useState<ModeloVistoria | null>(null)
  const [toasts, addToast, removerToast] = useToastSimples()

  const carregar = useCallback(async () => {
    setCarregando(true)
    const params = new URLSearchParams()
    if (filtroContrato) params.set('contrato_id', filtroContrato)
    const res = await fetch(`/api/erp/vistorias?${params}`)
    if (res.ok) setVistorias(await res.json())
    setCarregando(false)
  }, [filtroContrato])

  useEffect(() => { carregar() }, [carregar])

  const filtradas = vistorias.filter((v) => {
    if (filtroTipo && v.tipo !== filtroTipo) return false
    return true
  })

  async function criarVistoria() {
    if (!formCriar.contratoId) { addToast('erro', 'Selecione o contrato'); return }
    setCriando(true)
    const res = await fetch('/api/erp/vistorias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contrato_id: formCriar.contratoId,
        tipo: formCriar.tipo,
        data_vistoria: formCriar.data || null,
        modelo: modeloAtual,
      }),
    })
    if (res.ok) {
      const vistoria = await res.json()
      addToast('sucesso', `Vistoria de ${formCriar.tipo === 'saida' ? 'saída' : 'entrada'} criada com ${vistoria.total_itens ?? ''} itens`)
      setFormCriar({ contratoId: '', tipo: 'entrada', data: '' })
      setModeloEscolhido(null)
      await carregar()
      // Abrir a vistoria para edição imediatamente
      setVistoriaAtual(vistoria)
      setModalAberto(true)
    } else {
      const e = await res.json()
      addToast('erro', 'Erro', e.error)
    }
    setCriando(false)
  }

  const contratoLocacao = contratos.filter((c) => c.tipo === 'locacao')
  const imovelSel = contratos.find((c) => c.id === formCriar.contratoId)?.imovel ?? null
  const modeloAtual: ModeloVistoria = modeloEscolhido ?? modeloSugerido(imovelSel?.tipo_imovel)
  const previa = formCriar.contratoId ? resumoModelo(montarItensVistoria(modeloAtual, imovelSel ?? {})) : null

  return (
    <div>
      <ToastContainer toasts={toasts} onRemover={removerToast} />

      {/* Criar nova vistoria */}
      <div style={{ background: '#FFFFFF', border: '1px solid rgba(29,78,216,0.15)', borderRadius: 8, padding: '16px', marginBottom: 20 }}>
        <p style={{ fontSize: 15, fontWeight: 600, color: '#0F172A', marginBottom: 14 }}>Nova vistoria</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div style={{ flex: '2 1 200px' }}>
            <label style={{ display: 'block', fontSize: 11, color: '#64748B', marginBottom: 5 }}>CONTRATO</label>
            <select value={formCriar.contratoId} onChange={(e) => { setModeloEscolhido(null); setFormCriar((p) => ({ ...p, contratoId: e.target.value })) }} style={INP}>
              <option value="">— Selecionar —</option>
              {contratoLocacao.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.cliente_nome}{c.imovel ? ` — ${c.imovel.titulo}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div style={{ flex: '1 1 120px' }}>
            <label style={{ display: 'block', fontSize: 11, color: '#64748B', marginBottom: 5 }}>TIPO</label>
            <Escolhas rotulo="Tipo da vistoria" opcoes={['Entrada', 'Saída']}
              marcadas={[formCriar.tipo === 'saida' ? 'Saída' : 'Entrada']}
              onChange={([o]) => setFormCriar((p) => ({ ...p, tipo: o === 'Saída' ? 'saida' : 'entrada' }))} />
          </div>
          <div style={{ flex: '1 1 140px' }}>
            <label style={{ display: 'block', fontSize: 11, color: '#64748B', marginBottom: 5 }}>DATA DA VISTORIA</label>
            <input type="date" value={formCriar.data} onChange={(e) => setFormCriar((p) => ({ ...p, data: e.target.value }))} style={INP} />
          </div>
          <button
            onClick={criarVistoria}
            disabled={criando}
            style={{ background: '#1D4ED8', color: '#FFFFFF', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 600, cursor: criando ? 'default' : 'pointer', whiteSpace: 'nowrap' }}
          >
            {criando ? 'Criando...' : '+ Criar Vistoria'}
          </button>
        </div>
        {formCriar.contratoId && (
          <div style={{ marginTop: 12 }}>
            <label style={{ display: 'block', fontSize: 11, color: '#64748B', marginBottom: 5 }}>MODELO (AMBIENTES PRONTOS)</label>
            <Escolhas rotulo="Modelo da vistoria" opcoes={MODELOS_VISTORIA.map((m) => m.rotulo)}
              marcadas={[MODELOS_VISTORIA.find((m) => m.valor === modeloAtual)?.rotulo ?? 'Casa']}
              onChange={([r]) => setModeloEscolhido(MODELOS_VISTORIA.find((m) => m.rotulo === r)?.valor ?? null)} />
            <p style={{ fontSize: 12, color: '#64748B', marginTop: 6 }}>
              {previa}{imovelSel?.quartos ? ` · pelo cadastro: ${imovelSel.quartos} quarto(s), ${imovelSel.banheiros ?? 1} banheiro(s), ${imovelSel.vagas ?? 0} vaga(s)` : ''}
            </p>
          </div>
        )}
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <select value={filtroContrato} onChange={(e) => setFiltroContrato(e.target.value)} style={{ ...INP, flex: '2 1 200px' }}>
          <option value="">Contrato: Todos</option>
          {contratos.map((c) => (
            <option key={c.id} value={c.id}>{c.cliente_nome}{c.imovel ? ` — ${c.imovel.titulo}` : ''}</option>
          ))}
        </select>
        <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} style={{ ...INP, flex: '1 1 140px' }}>
          <option value="">Tipo: Todos</option>
          <option value="entrada">Entrada</option>
          <option value="saida">Saída</option>
        </select>
      </div>

      {/* Lista */}
      {carregando ? (
        <ListaCarregando />
      ) : filtradas.length === 0 ? (
        <div style={{ background: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: 8, padding: '50px 20px', textAlign: 'center' }}>
          <p style={{ color: '#64748B', fontSize: 14 }}>Nenhuma vistoria registrada. Crie a primeira acima.</p>
        </div>
      ) : (
        <div style={{ background: '#FFFFFF', border: '1px solid rgba(29,78,216,0.1)', borderRadius: 8, overflow: 'hidden' }}>
          {filtradas.map((v, i) => {
            const tm = TIPO_MAP[v.tipo]
            const sm = STATUS_MAP[v.status]
            return (
              <div
                key={v.id}
                onClick={() => { setVistoriaAtual(v); setModalAberto(true) }}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderBottom: i < filtradas.length - 1 ? '1px solid #E2E8F0' : 'none',
                  cursor: 'pointer',
                  gap: 12,
                  borderLeft: `3px solid ${tm.cor}`,
                }}
              >
                <div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 8, fontWeight: 700, background: tm.bg, color: tm.cor }}>
                      {tm.label}
                    </span>
                    <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 8, background: sm.bg, color: sm.cor }}>{sm.label}</span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#0F172A' }}>{v.contrato?.cliente_nome}</span>
                    {v.contrato?.imovel && <span style={{ fontSize: 12, color: '#64748B' }}>{v.contrato.imovel.titulo} — {v.contrato.imovel.cidade}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                    {v.data_vistoria && (
                      <span style={{ fontSize: 12, color: '#64748B' }}>
                        {new Date(v.data_vistoria + 'T00:00:00').toLocaleDateString('pt-BR')}
                      </span>
                    )}
                    <span style={{ fontSize: 12, color: '#64748B' }}>
                      Criada em {new Date(v.created_at).toLocaleDateString('pt-BR')}
                    </span>
                    {v.assinado_por_corretor_em && (
                      <span style={{ fontSize: 12, color: '#15803D' }}>✓ Assinado</span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                  {v.status === 'finalizada' && (
                    <button
                      onClick={(e) => { e.stopPropagation(); window.open(`/imprimir/vistoria/${v.id}`, '_blank') }}
                      style={{ background: 'rgba(3,105,161,0.08)', border: '1px solid rgba(3,105,161,0.2)', borderRadius: 8, padding: '5px 10px', fontSize: 11, color: '#0369A1', cursor: 'pointer' }}
                    >
                      🖨
                    </button>
                  )}
                  <span style={{ color: '#1D4ED8', fontSize: 13 }}>Abrir →</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {modalAberto && vistoriaAtual && (
        <ModalVistoria
          vistoria={vistoriaAtual}
          onClose={() => { setModalAberto(false); setVistoriaAtual(null) }}
          onSucesso={(msg) => { addToast('sucesso', msg); carregar() }}
        />
      )}
    </div>
  )
}
