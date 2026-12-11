'use client'

import { useEffect, useState } from 'react'
import { Escolhas } from '@/components/ui/Escolhas'
import { MODELOS, renderizarModelo } from '@/lib/whatsapp-modelos'
import { MODELOS_REGUA, type ModeloRegua } from '@/modules/financeiro/regras/regua'

interface Estado {
  modelo: ModeloRegua | null
  podeEscolher: boolean
  canais?: { whatsapp: boolean; email: boolean }
  semImobiliaria?: boolean
}

const DESLIGADA = 'Desligada'
const rotuloDe = (m: ModeloRegua | null) => (m ? MODELOS_REGUA.find((x) => x.valor === m)?.rotulo ?? DESLIGADA : DESLIGADA)
const modeloDe = (rotulo: string) => MODELOS_REGUA.find((x) => x.rotulo === rotulo)?.valor ?? null

/**
 * ERP -> Cobranças: régua de cobrança automática (0042). Quatro botões, sem texto livre.
 * Ligar pede confirmação, porque a partir daí o BID manda mensagens reais aos inquilinos.
 */
export default function CardRegua() {
  const [estado, setEstado] = useState<Estado | null>(null)
  const [pendente, setPendente] = useState<ModeloRegua | 'desligada' | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [verExemplo, setVerExemplo] = useState(false)

  useEffect(() => {
    let vivo = true
    fetch('/api/financeiro/regua', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (vivo && j) setEstado(j) })
      .catch(() => {})
    return () => { vivo = false }
  }, [])

  if (!estado || estado.semImobiliaria) return null
  const atual = estado.modelo
  const info = MODELOS_REGUA.find((m) => m.valor === (pendente && pendente !== 'desligada' ? pendente : atual))

  async function salvar(modelo: ModeloRegua | 'desligada') {
    setSalvando(true)
    setErro(null)
    try {
      const r = await fetch('/api/financeiro/regua', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ modelo }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível salvar.'); return }
      setEstado((e) => (e ? { ...e, modelo: j.modelo ?? null } : e))
      setPendente(null)
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }

  function escolher(rotulo: string) {
    const novo = rotulo === DESLIGADA ? 'desligada' : modeloDe(rotulo)
    if (!novo || (novo === 'desligada' && !atual) || novo === atual) { setPendente(null); return }
    // Desligar é imediato; ligar ou trocar pede confirmação
    if (novo === 'desligada') { void salvar('desligada'); return }
    setPendente(novo)
  }

  const canais = estado.canais
  const avisoCanal = canais && !canais.whatsapp
    ? canais.email
      ? 'O WhatsApp oficial ainda não está configurado. Por enquanto os avisos vão só por e-mail, para quem tem e-mail no contrato.'
      : 'Nenhum canal de envio está configurado (WhatsApp ou e-mail). Nada será enviado até configurar.'
    : null

  return (
    <section className="mb-5 rounded-lg border border-border bg-card px-4 py-4" aria-labelledby="regua-titulo">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="regua-titulo" className="text-[15px] font-semibold text-[var(--bid-text)]">Cobrança automática</h3>
        <span className={`text-[13px] font-medium ${atual ? 'text-[var(--color-green)]' : 'text-[var(--bid-text-2)]'}`}>
          {atual ? `Ligada · ${rotuloDe(atual)}` : 'Desligada · o BID não manda nada sozinho'}
        </span>
      </div>

      {estado.podeEscolher ? (
        <Escolhas
          rotulo="Modelo da cobrança automática"
          opcoes={[DESLIGADA, ...MODELOS_REGUA.map((m) => m.rotulo)]}
          marcadas={[pendente ? (pendente === 'desligada' ? DESLIGADA : rotuloDe(pendente)) : rotuloDe(atual)]}
          onChange={([r]) => escolher(r)}
        />
      ) : (
        <p className="text-[13px] text-[var(--bid-text-2)]">Só o dono ou o financeiro da imobiliária muda esta opção.</p>
      )}

      {info && <p className="mt-2 text-[13px] text-[var(--bid-text-2)]">Avisa o inquilino: {info.resumo.toLowerCase()}. De segunda a sábado, às 10h.</p>}

      {pendente && pendente !== 'desligada' && (
        <div role="alertdialog" aria-label="Confirmar cobrança automática" className="mt-3 rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface-3)] px-3 py-3">
          <p className="text-[14px] text-[var(--bid-text)]">
            A partir da próxima rodada (segunda a sábado, 10h), os inquilinos com aluguel em aberto passam a receber avisos do BID pelo WhatsApp (ou e-mail), no modelo <strong>{rotuloDe(pendente)}</strong>. Ligar?
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" disabled={salvando} onClick={() => salvar(pendente)}
              className="min-h-[40px] rounded-lg bg-[var(--bid-primary)] px-4 text-[14px] font-semibold text-white disabled:opacity-50">
              {salvando ? 'Salvando…' : atual ? 'Trocar modelo' : 'Ligar'}
            </button>
            <button type="button" disabled={salvando} onClick={() => setPendente(null)}
              className="min-h-[40px] rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] px-4 text-[14px] font-semibold text-[var(--bid-text)]">
              Cancelar
            </button>
          </div>
        </div>
      )}

      {avisoCanal && <p className="mt-2 text-[13px] text-[var(--color-amber,#b45309)]">{avisoCanal}</p>}
      {erro && <p role="alert" className="mt-2 text-[13px] text-destructive">{erro}</p>}

      <button type="button" onClick={() => setVerExemplo((v) => !v)} className="mt-2 text-[13px] font-medium text-[var(--bid-primary)] underline-offset-2 hover:underline">
        {verExemplo ? 'Esconder exemplo' : 'Ver exemplo da mensagem'}
      </button>
      {verExemplo && (
        <div className="mt-2 space-y-2 text-[13px] text-[var(--bid-text-2)]">
          <p className="rounded-md bg-[var(--bid-surface-3)] px-3 py-2"><strong>Antes ou no dia:</strong> {renderizarModelo('cobranca_lembrete', [...MODELOS.cobranca_lembrete.exemplo])}</p>
          <p className="rounded-md bg-[var(--bid-surface-3)] px-3 py-2"><strong>Depois do vencimento:</strong> {renderizarModelo('cobranca_atraso', [...MODELOS.cobranca_atraso.exemplo])}</p>
          <p className="rounded-md bg-[var(--bid-surface-3)] px-3 py-2"><strong>Parcela de acordo (antes ou no dia):</strong> {renderizarModelo('cobranca_acordo_lembrete', [...MODELOS.cobranca_acordo_lembrete.exemplo])}</p>
          <p className="rounded-md bg-[var(--bid-surface-3)] px-3 py-2"><strong>Parcela de acordo atrasada:</strong> {renderizarModelo('cobranca_acordo_atraso', [...MODELOS.cobranca_acordo_atraso.exemplo])}</p>
          <p>Não envia para cobrança paga ou isenta, para contrato encerrado, para cobrança criada há menos de 3 dias, nem para quem respondeu SAIR.</p>
        </div>
      )}
    </section>
  )
}
