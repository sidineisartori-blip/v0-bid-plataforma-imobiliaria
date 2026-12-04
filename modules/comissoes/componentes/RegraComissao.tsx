'use client'

import { useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { MODELOS, ROTULO_MODELO, validarDivisao, type Divisao, type Modelo } from '../regras/comissoes'

const PERSONALIZAR = 'Personalizar'

/**
 * Regra de comissao da imobiliaria (D2): modelos prontos em botoes; so o dono
 * troca e so ele ve "Personalizar". Vale para as proximas comissoes.
 */
export default function RegraComissao({ regra, dono, onSalvo }: {
  regra: { modelo: Modelo; divisao: Divisao }
  dono: boolean
  onSalvo: () => void
}) {
  const [aberto, setAberto] = useState(false)
  const rotuloAtual = regra.modelo === 'personalizado' ? PERSONALIZAR : ROTULO_MODELO[regra.modelo]
  const [escolha, setEscolha] = useState(rotuloAtual)
  const [div, setDiv] = useState<Divisao>(regra.divisao)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const d = regra.divisao
  const resumo = [d.captador ? `Captador ${d.captador}%` : null, `Vendedor ${d.vendedor}%`, d.imobiliaria ? `Imobiliária ${d.imobiliaria}%` : null]
    .filter(Boolean).join(' · ')

  async function salvar() {
    setErro(null)
    const modelo = escolha === PERSONALIZAR ? 'personalizado' : MODELOS.find((m) => m.rotulo === escolha)?.chave
    if (!modelo) { setErro('Escolha um modelo.'); return }
    if (modelo === 'personalizado') {
      const e = validarDivisao(div)
      if (e) { setErro(e); return }
    }
    setSalvando(true)
    try {
      const r = await fetch('/api/comissoes/regra', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modelo === 'personalizado' ? { modelo, ...div } : { modelo }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível salvar.'); return }
      setAberto(false)
      onSalvo()
    } catch {
      setErro('Sem conexão.')
    } finally {
      setSalvando(false)
    }
  }

  const campo = (k: keyof Divisao, rot: string) => (
    <label className="flex items-center gap-2 text-[13px]">
      <span className="w-[90px]">{rot}</span>
      <input type="number" min={0} max={100} value={div[k]} aria-label={`${rot} (%)`}
        onChange={(e) => setDiv({ ...div, [k]: Number(e.target.value) })}
        className="h-[36px] w-[80px] rounded-md border border-[var(--bid-border)] px-2 tabular-nums" />
      <span>%</span>
    </label>
  )

  return (
    <div className="rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--bid-muted)]">Regra da imobiliária</p>
          <p className="text-[14px] font-medium text-[var(--bid-text)]">{ROTULO_MODELO[regra.modelo]}
            {/* Os modelos prontos ja dizem a divisao no nome; so o personalizado precisa do resumo */}
            {regra.modelo === 'personalizado' && <span className="font-normal text-[var(--bid-muted)]"> · {resumo}</span>}</p>
        </div>
        {dono && !aberto && (
          <button type="button" onClick={() => setAberto(true)} className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px]">
            Trocar regra
          </button>
        )}
      </div>
      {!dono && <p className="mt-1 text-[12px] text-[var(--bid-muted)]">Só o dono da imobiliária troca a regra.</p>}
      {aberto && (
        <div className="mt-3 flex flex-col gap-3">
          <Escolhas rotulo="Modelo de comissão" opcoes={[...MODELOS.map((m) => m.rotulo), PERSONALIZAR]} marcadas={[escolha]}
            onChange={(m) => setEscolha(m[0] || escolha)} />
          {escolha !== PERSONALIZAR && (
            <p className="text-[12px] text-[var(--bid-muted)]">{MODELOS.find((m) => m.rotulo === escolha)?.descricao}</p>
          )}
          {escolha === PERSONALIZAR && (
            <div className="flex flex-col gap-2">
              {campo('captador', 'Captador')}
              {campo('vendedor', 'Vendedor')}
              {campo('imobiliaria', 'Imobiliária')}
            </div>
          )}
          <p className="text-[12px] text-[var(--bid-muted)]">Vale para as próximas comissões. As já geradas não mudam.</p>
          {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
          <div className="flex gap-2">
            <button type="button" disabled={salvando} onClick={salvar}
              className="min-h-[36px] rounded-md bg-[var(--bid-primary)] px-3 text-[13px] font-medium text-white disabled:opacity-60">
              {salvando ? 'Salvando…' : 'Salvar regra'}
            </button>
            <button type="button" onClick={() => { setAberto(false); setEscolha(rotuloAtual); setDiv(regra.divisao); setErro(null) }}
              className="min-h-[36px] rounded-md border border-[var(--bid-border)] px-3 text-[13px]">Voltar</button>
          </div>
        </div>
      )}
    </div>
  )
}
