'use client'

import { useState } from 'react'
import { CheckCircle2, MessageCircle } from 'lucide-react'

/** O cliente digita o WhatsApp e recebe o link pessoal da área dele. */
export function EntrarCliente({ slug, whatsCorretor, perfil = 'cliente' }: { slug: string; whatsCorretor: string | null; perfil?: 'cliente' | 'proprietario' }) {
  const [fone, setFone] = useState('')
  const [estado, setEstado] = useState<'livre' | 'enviando' | 'ok'>('livre')
  const [erro, setErro] = useState('')

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    const d = fone.replace(/\D/g, '')
    if (d.length < 10 || d.length > 13) return setErro('Digite o WhatsApp com DDD.')
    setErro('')
    setEstado('enviando')
    try {
      const res = await fetch('/api/site/acesso', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slug, telefone: d, perfil }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error || 'Não foi possível enviar agora.')
      setEstado('ok')
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível enviar agora.')
      setEstado('livre')
    }
  }

  if (estado === 'ok') {
    return (
      <div className="text-center py-4">
        <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" aria-hidden />
        <p className="mt-4 text-xl font-bold text-[var(--im-ink)]">Confira seu WhatsApp</p>
        <p className="mt-2 text-[var(--im-txt)] max-w-sm mx-auto">
          {perfil === 'cliente' ? 'Se este número tiver um pedido de imóvel com a gente' : 'Se este número estiver no cadastro de um imóvel anunciado com a gente'}, o link de acesso chega em instantes. Ele é pessoal e vale por 30 dias.
        </p>
        {whatsCorretor && (
          <a href={whatsCorretor} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-full border border-[var(--im-borda)] text-[var(--im-ink)] font-medium hover:bg-[var(--im-bg-2)]">
            <MessageCircle className="w-4 h-4" aria-hidden /> Não chegou? Fale com a gente
          </a>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <label className="block text-sm font-semibold text-[var(--im-ink)]" htmlFor="fone-cliente">Seu WhatsApp</label>
      <input
        id="fone-cliente"
        value={fone}
        onChange={(e) => setFone(e.target.value)}
        placeholder="(43) 99999-0000"
        inputMode="tel"
        autoComplete="tel"
        className="w-full h-12 px-4 rounded-xl border border-[var(--im-borda)] text-[16px]"
      />
      {erro && <p className="text-sm text-red-600">{erro}</p>}
      <button type="submit" disabled={estado === 'enviando'} className="w-full h-12 rounded-full bg-[var(--im-pri)] hover:bg-[var(--im-pri-esc)] disabled:opacity-60 text-white font-semibold">
        {estado === 'enviando' ? 'Enviando…' : 'Receber meu link no WhatsApp'}
      </button>
      <p className="text-xs text-[var(--im-muted)]">{perfil === 'cliente' ? 'Use o mesmo número que você informou no seu pedido.' : 'Use o número que você passou quando anunciou o imóvel.'} Não pedimos senha.</p>
    </form>
  )
}
