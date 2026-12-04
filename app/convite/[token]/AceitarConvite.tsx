'use client'

import { useState } from 'react'
import Link from 'next/link'

const botao = 'min-h-[44px] rounded-md px-5 text-[14px] font-semibold disabled:opacity-50'

export default function AceitarConvite({ token, org }: { token: string; org: string }) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [pronto, setPronto] = useState(false)

  async function aceitar() {
    setEnviando(true)
    setErro(null)
    try {
      const r = await fetch('/api/equipe/aceitar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Não foi possível aceitar o convite.')
      setPronto(true)
    } catch (e: unknown) {
      setErro(e instanceof Error ? e.message : 'Não foi possível aceitar o convite.')
    } finally {
      setEnviando(false)
    }
  }

  if (pronto) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="rounded-md bg-green-50 px-4 py-3 text-[14px] text-green-800">Pronto! Agora você faz parte de {org}.</p>
        <Link href="/equipe" className={`${botao} inline-flex items-center self-start bg-[var(--bid-primary)] text-white`}>Ver a equipe</Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="list-disc pl-5 text-[13px] text-[var(--bid-muted)]">
        <li>Os clientes e imóveis que você cadastrar daqui em diante ficam com a equipe.</li>
        <li>O que você já tem continua com você.</li>
        <li>Você pode sair da equipe quando quiser.</li>
      </ul>
      {erro && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-[14px] text-red-800">{erro}</p>}
      <button type="button" onClick={aceitar} disabled={enviando} className={`${botao} self-start bg-[var(--bid-primary)] text-white`}>
        {enviando ? 'Entrando…' : `Aceitar e entrar em ${org}`}
      </button>
    </div>
  )
}
