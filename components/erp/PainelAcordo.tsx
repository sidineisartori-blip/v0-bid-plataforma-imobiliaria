'use client'

import { useEffect, useMemo, useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { fmtBRLFull } from '@/lib/vencimento'
import {
  OPCOES_ENCARGOS, OPCOES_PARCELAS, OPCOES_PRIMEIRA, simularAcordo, type Atrasada, type OpcaoEncargos,
} from '@/modules/financeiro/regras/acordo'

interface Dados { cliente: string; multaPct: number; jurosMesPct: number; atrasadas: (Atrasada & { id: string; competencia: string })[] }

const hojeSP = () => new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10)
const dataBR = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`
const mesBR = (s: string) => `${s.slice(5, 7)}/${s.slice(0, 4)}`
const rotuloParcelas = (n: number) => (n === 1 ? 'À vista' : `${n}x`)

const botao = 'min-h-[40px] rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'

/**
 * Acordo de parcelamento (0043): três escolhas prontas e a prévia com as datas.
 * Junta todas as cobranças atrasadas de aluguel do contrato; o banco recalcula e confere.
 */
export default function PainelAcordo({ contratoId, onFechar, onFeito }: {
  contratoId: string; onFechar: () => void; onFeito: (msg: string) => void
}) {
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [encargos, setEncargos] = useState<OpcaoEncargos>('tudo')
  const [parcelas, setParcelas] = useState(1)
  const [primeiraEm, setPrimeiraEm] = useState(7)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    let vivo = true
    fetch(`/api/financeiro/acordos?contrato=${contratoId}`, { cache: 'no-store' })
      .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) }))
      .then(({ ok, j }) => { if (!vivo) return; if (ok) setDados(j); else setErro(j.error || 'Não foi possível carregar.') })
      .catch(() => { if (vivo) setErro('Sem conexão.') })
    return () => { vivo = false }
  }, [contratoId])

  const previa = useMemo(() => (dados && dados.atrasadas.length
    ? simularAcordo(dados.atrasadas, dados, { encargos, parcelas, primeiraEm }, hojeSP())
    : null), [dados, encargos, parcelas, primeiraEm])

  async function confirmar() {
    setSalvando(true)
    setErro(null)
    try {
      const r = await fetch('/api/financeiro/acordos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contrato_id: contratoId, parcelas, encargos, primeira_em: primeiraEm }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível fazer o acordo.'); return }
      const res = j.resultado || {}
      onFeito(`Acordo feito: ${fmtBRLFull(Number(res.total ?? previa?.total ?? 0))} em ${rotuloParcelas(parcelas).toLowerCase()}, primeira em ${dataBR(previa?.parcelas[0]?.vencimento ?? hojeSP())}. As parcelas aparecem nos meses em que vencem.`)
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface-3)] px-3 py-3" role="group" aria-label="Fazer acordo">
      <p className="mb-2 text-[14px] font-semibold text-[var(--bid-text)]">Fazer acordo</p>
      {!dados && !erro && <p className="text-[13px] text-[var(--bid-text-2)]">Carregando…</p>}
      {dados && dados.atrasadas.length === 0 && <p className="text-[13px] text-[var(--bid-text-2)]">Este contrato não tem cobrança atrasada.</p>}

      {dados && previa && (
        <div className="space-y-3">
          <p className="text-[13px] text-[var(--bid-text-2)]">
            Junta {dados.atrasadas.length === 1 ? 'a cobrança atrasada' : `as ${dados.atrasadas.length} cobranças atrasadas`} ({dados.atrasadas.map((a) => mesBR(a.competencia)).join(', ')}):
            aluguel {fmtBRLFull(previa.aluguel)} + multa {fmtBRLFull(previa.multa)} + juros até hoje {fmtBRLFull(previa.juros)}.
          </p>
          <div>
            <p className="mb-1 text-[12px] font-medium text-[var(--bid-text-2)]">Multa e juros</p>
            <Escolhas rotulo="Multa e juros" opcoes={OPCOES_ENCARGOS.map((o) => o.rotulo)}
              marcadas={[OPCOES_ENCARGOS.find((o) => o.valor === encargos)!.rotulo]}
              onChange={([r]) => setEncargos(OPCOES_ENCARGOS.find((o) => o.rotulo === r)?.valor ?? 'tudo')} />
          </div>
          <div>
            <p className="mb-1 text-[12px] font-medium text-[var(--bid-text-2)]">Parcelas</p>
            <Escolhas rotulo="Parcelas" opcoes={OPCOES_PARCELAS.map(rotuloParcelas)} marcadas={[rotuloParcelas(parcelas)]}
              onChange={([r]) => setParcelas(r === 'À vista' ? 1 : Number(r.replace('x', '')))} />
          </div>
          <div>
            <p className="mb-1 text-[12px] font-medium text-[var(--bid-text-2)]">Primeira parcela</p>
            <Escolhas rotulo="Primeira parcela" opcoes={OPCOES_PRIMEIRA.map((o) => o.rotulo)}
              marcadas={[OPCOES_PRIMEIRA.find((o) => o.valor === primeiraEm)!.rotulo]}
              onChange={([r]) => setPrimeiraEm(OPCOES_PRIMEIRA.find((o) => o.rotulo === r)?.valor ?? 7)} />
          </div>

          <div className="rounded-md bg-[var(--bid-surface)] px-3 py-2 text-[13px]">
            <p className="font-semibold text-[var(--bid-text)]">
              Total do acordo: {fmtBRLFull(previa.total)}{previa.perdoado > 0 ? ` · perdoado ${fmtBRLFull(previa.perdoado)}` : ''}
            </p>
            <ul className="mt-1 text-[var(--bid-text-2)]">
              {previa.parcelas.map((p) => (
                <li key={p.numero} className="tabular-nums">{parcelas > 1 ? `${p.numero}ª` : 'Única'}: {fmtBRLFull(p.valor)} em {dataBR(p.vencimento)}</li>
              ))}
            </ul>
            <p className="mt-1 text-[12px] text-[var(--bid-text-2)]">
              A taxa de administração vale só sobre o aluguel; multa e juros do acordo vão para o proprietário. Parcela do acordo paga com atraso tem multa e juros do contrato.
            </p>
          </div>

          <div className="flex gap-2">
            <button type="button" disabled={salvando} onClick={confirmar} className={`${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`}>
              {salvando ? 'Salvando…' : 'Fazer acordo'}
            </button>
            <button type="button" disabled={salvando} onClick={onFechar}
              className={`${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)]`}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {erro && <p role="alert" className="mt-2 text-[13px] text-destructive">{erro}</p>}
      {(!dados || !previa) && (
        <button type="button" onClick={onFechar} className="mt-2 text-[13px] font-medium text-[var(--bid-primary)]">Fechar</button>
      )}
    </div>
  )
}
