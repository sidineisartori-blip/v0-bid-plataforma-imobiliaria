'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useOpcoes } from '@/lib/opcoes-client'
import { createClient } from '@/lib/supabase/client'
import type { Contrato } from './ERPClient'

interface ModalContratoProps {
  contrato: Contrato | null
  imoveis: { id: string; titulo: string; cidade: string; bairro: string | null }[]
  corretorId: string
  onClose: () => void
  onSucesso?: (mensagem: string) => void
}

const INPUT = {
  background: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: 8,
  minHeight: 44,
  padding: '10px 12px',
  fontSize: 15,
  color: '#0F172A',
  width: '100%',
  outline: 'none',
} as React.CSSProperties

const LABEL = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#334155',
  marginBottom: 6,
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label style={LABEL}>{label}</label>
      {children}
    </div>
  )
}

export default function ModalContrato({ contrato, imoveis, corretorId, onClose, onSucesso }: ModalContratoProps) {
  const router = useRouter()
  const supabase = createClient()
  const isEdicao = !!contrato

  const [tipo, setTipo]                       = useState<'locacao' | 'venda'>(contrato?.tipo || 'locacao')
  const [status, setStatus]                   = useState(contrato?.status || 'rascunho')
  const [imovelId, setImovelId]               = useState(contrato?.imovel_id || '')
  const [clienteNome, setClienteNome]         = useState(contrato?.cliente_nome || '')
  const [clienteCpf, setClienteCpf]           = useState(contrato?.cliente_cpf_cnpj || '')
  const [clienteEmail, setClienteEmail]       = useState(contrato?.cliente_email || '')
  const [clienteWhats, setClienteWhats]       = useState(contrato?.cliente_whatsapp || '')
  const [valorContrato, setValorContrato]     = useState(String(contrato?.valor_contrato || ''))
  const [valorComissao, setValorComissao]     = useState(String(contrato?.valor_comissao || ''))
  const [percComissao, setPercComissao]       = useState(String(contrato?.percentual_comissao || ''))
  const [formaPagamento, setFormaPagamento]   = useState(contrato?.forma_pagamento || '')
  const [dataInicio, setDataInicio]           = useState(contrato?.data_inicio || '')
  const [dataFim, setDataFim]                 = useState(contrato?.data_fim || '')
  const [dataAssinatura, setDataAssinatura]   = useState(contrato?.data_assinatura || '')
  const [valorAluguel, setValorAluguel]       = useState(String(contrato?.valor_aluguel || ''))
  const [diaVencimento, setDiaVencimento]     = useState(String(contrato?.dia_vencimento || ''))
  const [indiceReajuste, setIndiceReajuste]   = useState(contrato?.indice_reajuste || 'IGPM')
  const [garantia, setGarantia]               = useState(contrato?.garantia || '')
  const [observacoes, setObservacoes]         = useState(contrato?.observacoes || '')
  const [propNome, setPropNome]               = useState(contrato?.proprietario_nome || '')
  const [propEmail, setPropEmail]             = useState(contrato?.proprietario_email || '')
  const [propPhone, setPropPhone]             = useState(contrato?.proprietario_phone || '')
  const [loading, setLoading]                 = useState(false)
  const [error, setError]                     = useState<string | null>(null)

  const { opcoes: formasPagOpcoes } = useOpcoes('forma_pagamento', [
    'À vista', 'Financiamento bancário', 'FGTS', 'Permuta', 'Parcelado direto com proprietário',
  ])
  const { opcoes: indicesOpcoes } = useOpcoes('indice_reajuste', ['IGPM', 'IPCA', 'INPC', 'IGP-DI'])
  const { opcoes: garantiaOpcoes } = useOpcoes('garantia', [
    'Caução', 'Fiador', 'Seguro Fiança', 'Título de Capitalização',
  ])

  async function handleSalvar() {
    if (!clienteNome.trim()) { setError('Nome do cliente é obrigatório.'); return }
    if (!valorContrato || isNaN(Number(valorContrato))) { setError('Valor do contrato inválido.'); return }

    setLoading(true)
    setError(null)

    const payload = {
      corretor_id: corretorId,
      imovel_id: imovelId || null,
      tipo,
      status,
      cliente_nome: clienteNome.trim(),
      cliente_cpf_cnpj: clienteCpf || null,
      cliente_email: clienteEmail || null,
      cliente_whatsapp: clienteWhats || null,
      valor_contrato: Number(valorContrato),
      valor_comissao: valorComissao ? Number(valorComissao) : null,
      percentual_comissao: percComissao ? Number(percComissao) : null,
      forma_pagamento: formaPagamento || null,
      data_inicio: dataInicio || null,
      data_fim: dataFim || null,
      data_assinatura: dataAssinatura || null,
      valor_aluguel: tipo === 'locacao' && valorAluguel ? Number(valorAluguel) : null,
      dia_vencimento: tipo === 'locacao' && diaVencimento ? Number(diaVencimento) : null,
      indice_reajuste: tipo === 'locacao' ? indiceReajuste : null,
      garantia: tipo === 'locacao' ? (garantia || null) : null,
      observacoes: observacoes || null,
      proprietario_nome: propNome || null,
      proprietario_email: propEmail || null,
      proprietario_phone: propPhone || null,
    }

    try {
      if (isEdicao) {
        const { error: e } = await supabase
          .from('contratos')
          .update(payload)
          .eq('id', contrato!.id)
          .eq('corretor_id', corretorId)
        if (e) throw e
      } else {
        const { error: e } = await supabase.from('contratos').insert(payload)
        if (e) throw e
      }
      router.refresh()
      onSucesso?.(isEdicao ? 'Contrato atualizado com sucesso!' : 'Contrato criado com sucesso!')
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar contrato.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="bid-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(2px)' }}
      onClick={(e: React.MouseEvent<HTMLDivElement>) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="bid-modal"
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 16,
          boxShadow: '0 24px 48px rgba(15,23,42,.18)',
          width: '100%',
          maxWidth: 680,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: '28px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: 'var(--color-text)' }}>
            {isEdicao ? 'Editar contrato' : 'Novo contrato'}
          </h2>
          <button type="button" aria-label="Fechar" onClick={onClose} style={{ width: 40, height: 40, borderRadius: 8, background: '#F1F5F9', border: 'none', color: '#334155', cursor: 'pointer', fontSize: 24, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
        </div>

        {/* Tipo + Status */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Tipo">
            <select value={tipo} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setTipo(e.target.value as 'locacao' | 'venda')} style={INPUT}>
              <option value="locacao">Locação</option>
              <option value="venda">Venda</option>
            </select>
          </Field>
          <Field label="Status">
            <select value={status} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setStatus(e.target.value as 'ativo' | 'aguardando_assinatura' | 'rascunho' | 'encerrado' | 'cancelado')} style={INPUT}>
              <option value="rascunho">Rascunho</option>
              <option value="aguardando_assinatura">Ag. Assinatura</option>
              <option value="ativo">Ativo</option>
              <option value="encerrado">Encerrado</option>
              <option value="cancelado">Cancelado</option>
            </select>
          </Field>
        </div>

        {/* Imóvel */}
        <Field label="Imóvel (opcional)">
          <select value={imovelId} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setImovelId(e.target.value)} style={INPUT}>
            <option value="">— Selecionar imóvel —</option>
            {imoveis.map((im) => (
              <option key={im.id} value={im.id}>
                {im.titulo} · {[im.bairro, im.cidade].filter(Boolean).join(', ')}
              </option>
            ))}
          </select>
        </Field>

        {/* Divider */}
        <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
            Dados do Cliente
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <Field label="Nome *">
              <input value={clienteNome} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteNome(e.target.value)} style={INPUT} placeholder="Nome completo" />
            </Field>
            <Field label="CPF / CNPJ">
              <input value={clienteCpf} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteCpf(e.target.value)} style={INPUT} placeholder="000.000.000-00" />
            </Field>
            <Field label="E-mail">
              <input type="email" value={clienteEmail} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteEmail(e.target.value)} style={INPUT} placeholder="email@exemplo.com" />
            </Field>
            <Field label="WhatsApp">
              <input value={clienteWhats} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setClienteWhats(e.target.value)} style={INPUT} placeholder="(11) 99999-9999" />
            </Field>
          </div>
        </div>

        {/* Valores */}
        <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
          <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
            Valores & Comissão
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <Field label={tipo === 'locacao' ? 'Valor Total (R$) *' : 'Valor de Venda (R$) *'}>
              <input type="number" value={valorContrato} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValorContrato(e.target.value)} style={INPUT} placeholder="0,00" />
            </Field>
            <Field label="Comissão (R$)">
              <input type="number" value={valorComissao} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValorComissao(e.target.value)} style={INPUT} placeholder="0,00" />
            </Field>
            <Field label="Comissão (%)">
              <input type="number" value={percComissao} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPercComissao(e.target.value)} style={INPUT} placeholder="6" />
            </Field>
          </div>
          <div style={{ marginTop: 12 }}>
            <Field label="Forma de Pagamento">
              <select value={formaPagamento} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setFormaPagamento(e.target.value)} style={INPUT}>
                <option value="">— Selecionar —</option>
                {formasPagOpcoes.map((o) => (
                  <option key={o.valor} value={o.valor}>{o.label}</option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        {/* Datas */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
          <Field label="Início do Contrato">
            <input type="date" value={dataInicio} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDataInicio(e.target.value)} style={INPUT} />
          </Field>
          {tipo === 'locacao' && (
            <Field label="Fim do Contrato">
              <input type="date" value={dataFim} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDataFim(e.target.value)} style={INPUT} />
            </Field>
          )}
          <Field label="Data de Assinatura">
            <input type="date" value={dataAssinatura} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDataAssinatura(e.target.value)} style={INPUT} />
          </Field>
        </div>

        {/* Locação: campos específicos */}
        {tipo === 'locacao' && (
          <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
              Dados da Locação
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 12 }}>
              <Field label="Aluguel (R$/mês)">
                <input type="number" value={valorAluguel} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValorAluguel(e.target.value)} style={INPUT} placeholder="0,00" />
              </Field>
              <Field label="Dia Vencimento">
                <input type="number" min="1" max="31" value={diaVencimento} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setDiaVencimento(e.target.value)} style={INPUT} placeholder="5" />
              </Field>
              <Field label="Índice Reajuste">
                <select value={indiceReajuste} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setIndiceReajuste(e.target.value)} style={INPUT}>
                  {indicesOpcoes.map((o) => (
                    <option key={o.valor} value={o.valor}>{o.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Garantia">
                <select value={garantia} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setGarantia(e.target.value)} style={INPUT}>
                  <option value="">—</option>
                  {garantiaOpcoes.map((o) => (
                    <option key={o.valor} value={o.valor}>{o.label}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
        )}

        {/* Dados do Proprietário (para notificações de chamados de locação) */}
        {tipo === 'locacao' && (
          <div style={{ borderTop: '1px solid rgba(29,78,216,0.1)', paddingTop: 4 }}>
            <p style={{ fontSize: 15, fontWeight: 700, color: '#0F172A', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #E2E8F0' }}>
              Proprietário <span style={{ fontSize: 11, color: 'var(--color-muted)', textTransform: 'none', letterSpacing: 0 }}>(para notificações de chamados)</span>
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
              <Field label="Nome">
                <input value={propNome} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPropNome(e.target.value)} style={INPUT} placeholder="Nome do proprietário" />
              </Field>
              <Field label="WhatsApp">
                <input value={propPhone} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPropPhone(e.target.value)} style={INPUT} placeholder="(11) 99999-9999" />
              </Field>
              <Field label="E-mail">
                <input type="email" value={propEmail} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setPropEmail(e.target.value)} style={INPUT} placeholder="email@proprietario.com" />
              </Field>
            </div>
          </div>
        )}

        {/* Observações */}
        <Field label="Observações">
          <textarea
            value={observacoes}
            onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setObservacoes(e.target.value)}
            rows={3}
            style={{ ...INPUT, resize: 'vertical' }}
            placeholder="Combinados, notas adicionais..."
          />
        </Field>

        {error && <p style={{ fontSize: 12, color: '#DC2626' }}>{error}</p>}

        {/* Footer */}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', position: 'sticky', bottom: -28, zIndex: 1, backgroundColor: '#FFFFFF', borderTop: '1px solid #E2E8F0', margin: '4px -28px -28px', padding: '14px 28px' }}>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: '1px solid #CBD5E1',
              borderRadius: 8,
              padding: '12px 22px',
              minHeight: 46,
              fontSize: 15,
              fontWeight: 600,
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            onClick={handleSalvar}
            disabled={loading}
            style={{
              background: loading ? 'rgba(29,78,216,0.5)' : 'var(--color-gold)',
              border: 'none',
              borderRadius: 8,
              padding: '12px 22px',
              minHeight: 46,
              fontSize: 15,
              fontWeight: 600,
              color: '#FFFFFF',
              cursor: loading ? 'default' : 'pointer',
            }}
          >
            {loading ? 'Salvando...' : isEdicao ? 'Salvar alterações' : 'Criar contrato'}
          </button>
        </div>
      </div>
    </div>
  )
}
