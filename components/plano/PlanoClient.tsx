'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ASSINATURA, MODULOS_INCLUIDOS, formatarMensalidade } from '@/modules/core/planos/regras/assinatura'

interface Assinatura {
  id: string
  plano: string | null
  status: string | null
  created_at: string
  valor?: number | null
  mp_subscription_id?: string | null
  mp_status?: string | null
}

const botao = 'min-h-[44px] rounded-md px-5 text-[14px] font-semibold disabled:opacity-50'

/** Assinatura unica do BID: uma mensalidade, todos os modulos, sem limite. */
export default function PlanoClient({ assinatura }: { assinatura: Assinatura | null }) {
  const searchParams = useSearchParams()
  const [assinando, setAssinando] = useState(false)
  const [cancelando, setCancelando] = useState(false)
  const [confirmarCancel, setConfirmarCancel] = useState(false)
  const [msg, setMsg] = useState<{ tom: 'ok' | 'erro'; texto: string } | null>(null)

  // Volta do Mercado Pago
  const retorno = searchParams.get('preapproval_id') ? 'pending' : searchParams.get('status')
  const avisoRetorno: { tom: 'ok'; texto: string } | null =
    retorno === 'approved' || retorno === 'authorized' ? { tom: 'ok', texto: 'Assinatura aprovada! Ela aparece aqui em instantes.' }
      : retorno === 'pending' ? { tom: 'ok', texto: 'Pagamento em processamento. Você recebe a confirmação por e-mail.' }
      : null
  const aviso = msg ?? avisoRetorno

  const ativa = assinatura?.mp_status === 'authorized' || assinatura?.status === 'ativo'
  const pendente = !ativa && assinatura?.status === 'pendente'

  async function assinar() {
    setAssinando(true)
    setMsg(null)
    try {
      const r = await fetch('/api/plano/assinar', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plano: ASSINATURA.id }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.checkout_url) throw new Error(j.error || 'Não foi possível abrir o pagamento.')
      window.location.href = j.checkout_url
    } catch (e: unknown) {
      setMsg({ tom: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível abrir o pagamento.' })
      setAssinando(false)
    }
  }

  async function cancelar() {
    setCancelando(true)
    try {
      const r = await fetch('/api/plano/cancelar', { method: 'POST' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.error || 'Não foi possível cancelar.')
      setMsg({ tom: 'ok', texto: 'Assinatura cancelada. A cobrança mensal foi interrompida.' })
      setConfirmarCancel(false)
    } catch (e: unknown) {
      setMsg({ tom: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível cancelar.' })
    } finally {
      setCancelando(false)
    }
  }

  return (
    <div className="bid-pagina mx-auto flex w-full max-w-[720px] flex-col gap-6 p-6 md:p-8">
      <header>
        <h1 className="text-[26px] font-bold text-[var(--bid-text)]" style={{ fontFamily: 'var(--font-display)' }}>Assinatura</h1>
        <p className="text-[14px] text-[var(--bid-muted)]">Uma mensalidade, todos os módulos, sem limite de uso.</p>
      </header>

      {aviso && (
        <p role={aviso.tom === 'erro' ? 'alert' : 'status'}
          className={`rounded-md px-4 py-3 text-[14px] ${aviso.tom === 'erro' ? 'bg-red-50 text-red-800' : 'bg-green-50 text-green-800'}`}>
          {aviso.texto}
        </p>
      )}

      <section className="flex flex-col gap-5 rounded-lg border border-[var(--bid-primary)] bg-[var(--bid-surface)] p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--bid-muted)]">{ASSINATURA.nome} · acesso completo</p>
            <p className="text-[32px] font-bold text-[var(--bid-text)]">
              {formatarMensalidade()}<span className="text-[15px] font-medium text-[var(--bid-muted)]"> /mês</span>
            </p>
          </div>
          {ativa && <span className="rounded-full bg-green-50 px-3 py-1 text-[13px] font-semibold text-green-800">● Assinatura ativa</span>}
          {pendente && <span className="rounded-full bg-amber-50 px-3 py-1 text-[13px] font-semibold text-amber-800">Aguardando pagamento</span>}
        </div>

        <ul className="flex flex-col gap-2">
          {MODULOS_INCLUIDOS.map((m) => (
            <li key={m} className="flex items-start gap-2 text-[14px] text-[var(--bid-text)]">
              <span aria-hidden className="text-green-700">✓</span>{m}
            </li>
          ))}
        </ul>

        {!ativa && (
          <button type="button" onClick={assinar} disabled={assinando} className={`${botao} bg-[var(--bid-primary)] text-white`}>
            {assinando ? 'Abrindo o Mercado Pago…' : pendente ? 'Concluir pagamento' : 'Assinar com Mercado Pago'}
          </button>
        )}
        <p className="text-[12px] text-[var(--bid-muted)]">
          Pagamento seguro pelo Mercado Pago (cartão, Pix ou boleto). Cobrança mensal automática; cancele quando quiser, sem multa.
        </p>
      </section>

      {ativa && (
        <section className="flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-5">
          <p className="text-[13px] text-[var(--bid-muted)]">
            Assinante desde {new Date(assinatura!.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })}
            {assinatura?.valor ? ` · ${formatarMensalidade(Number(assinatura.valor))}/mês` : ''}
          </p>
          {!confirmarCancel ? (
            <button type="button" onClick={() => setConfirmarCancel(true)} className="self-start text-[13px] font-medium text-red-700 hover:underline">
              Cancelar assinatura
            </button>
          ) : (
            <div className="flex flex-col gap-3 rounded-md border border-red-200 p-4">
              <p className="text-[14px] text-[var(--bid-text)]">Cancelar a assinatura? A cobrança mensal para.</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={cancelar} disabled={cancelando} className={`${botao} bg-red-700 text-white`}>
                  {cancelando ? 'Cancelando…' : 'Sim, cancelar'}
                </button>
                <button type="button" onClick={() => setConfirmarCancel(false)} className={`${botao} border border-[var(--bid-border)] text-[var(--bid-text)]`}>
                  Manter assinatura
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
