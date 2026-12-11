'use client'

import { useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import type { Chamado } from './ERPChamados'
import type { Contrato } from './ERPClient'
import { cliqueFora } from '@/components/ui/clique-fora'

interface Props {
  chamado: Chamado | null
  contratos: Contrato[]
  onClose: () => void
  onSucesso: (msg: string) => void
}

const INPUT: React.CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: 8,
  minHeight: 44,
  padding: '10px 12px',
  fontSize: 15,
  color: '#0F172A',
  width: '100%',
  outline: 'none',
}

const LABEL: React.CSSProperties = {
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

export default function ModalChamado({ chamado, contratos, onClose, onSucesso }: Props) {
  const supabase = createClient()
  const isEdicao = !!chamado

  const [contratoId, setContratoId]   = useState(chamado?.contrato_id || '')
  const [titulo, setTitulo]           = useState(chamado?.titulo || '')
  const [descricao, setDescricao]     = useState(chamado?.descricao || '')
  const [categoria, setCategoria]     = useState(chamado?.categoria || 'outro')
  const [urgencia, setUrgencia]       = useState(chamado?.urgencia || 'media')
  const [midiaUrls, setMidiaUrls]     = useState<string[]>(chamado?.midia_urls || [])
  const [loading, setLoading]         = useState(false)
  const [erro, setErro]               = useState<string | null>(null)
  const [uploading, setUploading]     = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const contratoLocacao = contratos.filter((c) => c.tipo === 'locacao')

  async function handleUpload(files: FileList) {
    // A pasta e a do contrato: sem contrato, a foto nao fica no chamado
    if (!contratoId) { setErro('Selecione o contrato antes das fotos.'); return }
    setUploading(true)
    const urls: string[] = []
    for (const file of Array.from(files)) {
      const path = `${contratoId || 'geral'}/${Date.now()}-${file.name.replace(/\s/g, '_')}`
      const { data, error } = await supabase.storage.from('chamados').upload(path, file)
      if (!error && data) {
        const { data: assinada } = await supabase.storage.from('chamados').createSignedUrl(data.path, 3600)
        if (assinada?.signedUrl) urls.push(assinada.signedUrl)
      }
    }
    setMidiaUrls((prev) => [...prev, ...urls])
    setUploading(false)
  }

  async function handleSalvar() {
    if (!contratoId) { setErro('Selecione o contrato.'); return }
    if (!titulo.trim()) { setErro('Título é obrigatório.'); return }
    if (!descricao.trim()) { setErro('Descrição é obrigatória.'); return }

    setLoading(true)
    setErro(null)

    const url = isEdicao ? `/api/erp/chamados/${chamado.id}` : '/api/erp/chamados'
    const method = isEdicao ? 'PATCH' : 'POST'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contrato_id: contratoId,
        titulo: titulo.trim(),
        descricao: descricao.trim(),
        categoria,
        urgencia,
        midia_urls: midiaUrls,
      }),
    })

    if (res.ok) {
      onSucesso(isEdicao ? 'Chamado atualizado!' : 'Chamado criado!')
      onClose()
    } else {
      const e = await res.json()
      setErro(e.error || 'Erro ao salvar.')
    }
    setLoading(false)
  }

  return (
    <div
      className="bid-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(2px)' }}
      {...cliqueFora(onClose)}
    >
      <div className="bid-modal" style={{
        background: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 16,
        boxShadow: '0 24px 48px rgba(15,23,42,.18)',
        width: '100%',
        maxWidth: 600,
        maxHeight: '92vh',
        overflowY: 'auto',
        padding: '28px',
        display: 'flex',
        flexDirection: 'column',
        gap: 18,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: '#0F172A' }}>
            {isEdicao ? 'Editar chamado' : 'Novo chamado'}
          </h2>
          <button type="button" aria-label="Fechar" onClick={onClose} style={{ width: 40, height: 40, borderRadius: 8, background: '#F1F5F9', border: 'none', color: '#334155', cursor: 'pointer', fontSize: 24, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>×</button>
        </div>

        {/* Contrato */}
        <Field label="Contrato *">
          <select value={contratoId} onChange={(e) => setContratoId(e.target.value)} style={INPUT} disabled={isEdicao}>
            <option value="">— Selecionar contrato —</option>
            {contratoLocacao.map((c) => (
              <option key={c.id} value={c.id}>
                {c.cliente_nome}{c.imovel ? ` — ${c.imovel.titulo}` : ''}
              </option>
            ))}
          </select>
        </Field>

        {/* Título */}
        <Field label="Título *">
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} style={INPUT} placeholder="Ex: Vazamento na torneira da cozinha" />
        </Field>

        {/* Descrição */}
        <Field label="Descrição *">
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            rows={3}
            style={{ ...INPUT, resize: 'vertical' }}
            placeholder="Descreva o problema com detalhes..."
          />
        </Field>

        {/* Categoria + Urgência */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Categoria">
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)} style={INPUT}>
              <option value="hidraulica">Hidráulica</option>
              <option value="eletrica">Elétrica</option>
              <option value="estrutural">Estrutural</option>
              <option value="pintura">Pintura</option>
              <option value="limpeza">Limpeza</option>
              <option value="outro">Outro</option>
            </select>
          </Field>
          <Field label="Urgência">
            <select value={urgencia} onChange={(e) => setUrgencia(e.target.value as 'urgente' | 'alta' | 'media' | 'baixa')} style={INPUT}>
              <option value="baixa">Baixa (prazo 15 dias)</option>
              <option value="media">Média (prazo 7 dias)</option>
              <option value="alta">Alta (prazo 3 dias)</option>
              <option value="urgente">Urgente (prazo 1 dia)</option>
            </select>
          </Field>
        </div>

        {/* Upload de fotos */}
        <Field label="Fotos / Vídeos">
          <div>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,video/*"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && handleUpload(e.target.files)}
            />
            <button
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              style={{ background: 'rgba(29,78,216,0.08)', border: '1px solid rgba(29,78,216,0.2)', borderRadius: 8, padding: '8px 16px', fontSize: 12, color: '#1D4ED8', cursor: 'pointer', marginBottom: 10 }}
            >
              {uploading ? 'Enviando...' : '📷 Adicionar fotos/vídeos'}
            </button>
            {midiaUrls.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {midiaUrls.map((url, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={url} alt="" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid #E2E8F0' }} />
                    <button
                      onClick={() => setMidiaUrls((prev) => prev.filter((_, idx) => idx !== i))}
                      style={{ position: 'absolute', top: 2, right: 2, background: '#F4F6FA', color: '#DC2626', border: 'none', borderRadius: 9999, width: 18, height: 18, fontSize: 11, cursor: 'pointer', lineHeight: 1 }}
                    >×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Field>

        {erro && <p style={{ fontSize: 12, color: '#DC2626' }}>{erro}</p>}

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap', position: 'sticky', bottom: -28, zIndex: 1, backgroundColor: '#FFFFFF', borderTop: '1px solid #E2E8F0', margin: '4px -28px -28px', padding: '14px 28px' }}>
          <button onClick={onClose} style={{ background: 'none', border: '1px solid #E2E8F0', borderRadius: 8, padding: '9px 18px', fontSize: 13, color: '#64748B', cursor: 'pointer' }}>
            Cancelar
          </button>
          <button
            onClick={handleSalvar}
            disabled={loading}
            style={{ background: loading ? 'rgba(29,78,216,0.5)' : '#1D4ED8', border: 'none', borderRadius: 8, padding: '9px 22px', fontSize: 13, fontWeight: 600, color: '#FFFFFF', cursor: loading ? 'default' : 'pointer' }}
          >
            {loading ? 'Salvando...' : isEdicao ? 'Salvar' : 'Criar Chamado'}
          </button>
        </div>
      </div>
    </div>
  )
}
