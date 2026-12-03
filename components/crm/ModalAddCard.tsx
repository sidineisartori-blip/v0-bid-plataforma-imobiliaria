'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ETAPAS, ETAPA_INICIAL } from '@/lib/kanban'
import { createClient } from '@/lib/supabase/client'
import { cliqueFora } from '@/components/ui/clique-fora'

const COLUNAS = ETAPAS

interface ModalAddCardProps {
  corretorId: string
  onClose: () => void
}

export default function ModalAddCard({ corretorId, onClose }: ModalAddCardProps) {
  const router = useRouter()
  const supabase = createClient()

  const [coluna, setColuna] = useState<string>(ETAPA_INICIAL)
  const [titulo, setTitulo] = useState('')
  const [detalhe, setDetalhe] = useState('')
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function handleCriar() {
    if (!titulo.trim()) return
    setLoading(true)
    setErro(null)
    try {
      // Antes o erro era ignorado e o card sumia em silencio (corrigido com a 0016)
      const { error } = await supabase.from('negociacoes').insert({
        coluna,
        titulo: titulo.trim().slice(0, 200),
        detalhe: detalhe.trim().slice(0, 1000) || null,
        corretor_id: corretorId,
      })
      if (error) {
        console.error('[ModalAddCard]', error)
        setErro('Não foi possível criar o card. Tente de novo.')
        return
      }
      router.refresh()
      onClose()
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ backgroundColor: 'rgba(0,0,0,0.75)' }}
      {...cliqueFora(onClose)}
    >
      <div
        className="w-full max-w-[420px] rounded-sm border p-7 flex flex-col gap-5"
        style={{
          backgroundColor: 'var(--color-dark-2)',
          borderColor: 'rgba(29,78,216,0.2)',
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold" style={{ color: 'var(--color-text)' }}>
            Novo Card
          </h2>
          <button onClick={onClose} className="text-xl leading-none" style={{ color: 'var(--color-muted)' }}>
            ×
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
            Coluna
          </label>
          <select
            value={coluna}
            onChange={(e) => setColuna(e.target.value)}
            className="w-full rounded-sm border px-3 py-2 text-sm outline-none"
            style={{
              backgroundColor: 'var(--color-dark-3)',
              borderColor: 'var(--color-dark-4)',
              color: 'var(--color-text)',
            }}
          >
            {COLUNAS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
            Titulo
          </label>
          <input
            type="text"
            value={titulo}
            maxLength={200}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ex: Casa em Jd. America"
            className="w-full rounded-sm border px-3 py-2 text-sm outline-none"
            style={{
              backgroundColor: 'var(--color-dark-3)',
              borderColor: 'var(--color-dark-4)',
              color: 'var(--color-text)',
            }}
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-1.5" style={{ color: 'var(--color-muted)' }}>
            Detalhe / Observacao
          </label>
          <input
            type="text"
            value={detalhe}
            maxLength={1000}
            onChange={(e) => setDetalhe(e.target.value)}
            placeholder="Ex: Cliente aguarda aprovacao de credito"
            className="w-full rounded-sm border px-3 py-2 text-sm outline-none"
            style={{
              backgroundColor: 'var(--color-dark-3)',
              borderColor: 'var(--color-dark-4)',
              color: 'var(--color-text)',
            }}
          />
        </div>

        {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}

        <div className="flex items-center gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-sm border transition-colors"
            style={{ borderColor: 'var(--color-dark-4)', color: 'var(--color-muted)' }}
          >
            Cancelar
          </button>
          <button
            onClick={handleCriar}
            disabled={loading || !titulo.trim()}
            className="px-5 py-2 text-sm rounded-sm font-medium transition-colors"
            style={{
              backgroundColor: titulo.trim() ? 'var(--color-gold)' : 'rgba(29,78,216,0.3)',
              color: titulo.trim() ? 'var(--color-dark)' : 'var(--color-muted)',
            }}
          >
            {loading ? 'Criando...' : 'Criar Card'}
          </button>
        </div>
      </div>
    </div>
  )
}
