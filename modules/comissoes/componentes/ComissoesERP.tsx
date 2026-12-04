'use client'

import { useCallback, useEffect, useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import CartaoComissao from './CartaoComissao'
import RegraComissao from './RegraComissao'
import { FILTROS_STATUS, ROTULO_STATUS, brl, type Divisao, type Modelo, type StatusComissao } from '../regras/comissoes'
import type { ComissaoTela } from '../servicos/comissoes-servidor'

interface Dados {
  comissoes: ComissaoTela[]
  regra: { modelo: Modelo; divisao: Divisao }
  gestao: boolean
  financeiro?: boolean
  dono: boolean
  usuarioId: string
}

/**
 * ERP -> Comissoes: filtros em botoes (Previstas, Conferidas, Pagas, Canceladas),
 * a regra da imobiliaria e as comissoes com "Conferir" / "Marcar como paga".
 * Dono/gestor/financeiro veem as da equipe; o corretor, as dele.
 */
export default function ComissoesERP() {
  const ROTULOS = FILTROS_STATUS.map((s) => `${ROTULO_STATUS[s]}s`)
  const [status, setStatus] = useState<StatusComissao>('prevista')
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)

  const carregar = useCallback(async () => {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(`/api/comissoes?status=${status}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível carregar as comissões.'); return }
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    } finally {
      setCarregando(false)
    }
  }, [status])

  useEffect(() => { carregar() }, [carregar])

  const total = (dados?.comissoes || []).reduce((s, c) => s + (c.valorLado || 0), 0)

  return (
    <div className="mt-5 flex flex-col gap-4">
      {dados && <RegraComissao regra={dados.regra} dono={dados.dono} onSalvo={carregar} />}

      <Escolhas rotulo="Situação das comissões" opcoes={ROTULOS} marcadas={[ROTULOS[FILTROS_STATUS.indexOf(status)]]}
        onChange={(m) => { const i = ROTULOS.indexOf(m[0]); if (i >= 0) setStatus(FILTROS_STATUS[i]) }} />

      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
      {carregando && !dados && <p className="text-[13px] text-[var(--bid-muted)]">Carregando…</p>}

      {dados && (
        <>
          <p className="text-[13px] text-[var(--bid-muted)]">
            {dados.comissoes.length} {dados.comissoes.length === 1 ? 'comissão' : 'comissões'}
            {dados.comissoes.length > 0 && ` · Total: ${brl(total)}`}
            {!dados.gestao && ' · só as suas'}
          </p>
          {dados.comissoes.length === 0 ? (
            <div className="rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] px-5 py-10 text-center text-[14px] text-[var(--bid-muted)]">
              {status === 'prevista'
                ? 'Nenhuma comissão prevista. Ela nasce sozinha quando um negócio é concluído no CRM.'
                : `Nenhuma comissão ${ROTULO_STATUS[status].toLowerCase()}.`}
            </div>
          ) : (
            dados.comissoes.map((c) => (
              <CartaoComissao key={c.id} c={c} gestao={dados.gestao} financeiro={!!dados.financeiro} usuarioId={dados.usuarioId} onAlterado={carregar} mostrarTitulo />
            ))
          )}
        </>
      )}
    </div>
  )
}
