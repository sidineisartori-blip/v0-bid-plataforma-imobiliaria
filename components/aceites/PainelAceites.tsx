'use client'

import { useCallback, useEffect, useState } from 'react'

type Situacao = 'aceito' | 'recusado' | 'aguardando' | 'vencido' | 'sem_link'
interface ParteTela {
  parte: string
  rotulo: string
  situacao: Situacao
  nome: string | null
  quando: string | null
  versaoAntiga: boolean
  faltaNome: boolean
  temFone: boolean
}

const SITUACAO: Record<Situacao, { texto: string; classe: string }> = {
  aceito: { texto: 'Aceito', classe: 'bg-green-100 text-green-800' },
  recusado: { texto: 'Recusado', classe: 'bg-red-100 text-red-800' },
  aguardando: { texto: 'Aguardando', classe: 'bg-amber-100 text-amber-800' },
  vencido: { texto: 'Link vencido', classe: 'bg-gray-100 text-gray-700' },
  sem_link: { texto: 'Não enviado', classe: 'bg-gray-100 text-gray-700' },
}

const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '')

/**
 * Aceite eletronico de um documento (0027): situacao de cada parte e o botao
 * que gera o link e abre o WhatsApp com a mensagem pronta. No termo de
 * parceria, o corretor aceita o proprio lado e envia o link ao parceiro.
 */
export default function PainelAceites({ documentoTipo, documentoId }: { documentoTipo: 'termo_parceria' | 'contrato'; documentoId: string }) {
  const [partes, setPartes] = useState<ParteTela[] | null>(null)
  const [meuLado, setMeuLado] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [link, setLink] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const r = await fetch(`/api/aceites?documento_tipo=${documentoTipo}&documento_id=${documentoId}`)
    if (!r.ok) { setErro('Não foi possível carregar os aceites.'); return }
    const j = await r.json()
    setPartes(j.partes)
    setMeuLado(j.meuLado)
  }, [documentoTipo, documentoId])

  useEffect(() => { void carregar() }, [carregar])

  async function gerar(p: ParteTela) {
    setErro(null); setLink(null)
    const eu = documentoTipo === 'termo_parceria' && p.parte === meuLado
    // Abre a aba ja no clique (senao o navegador bloqueia a janela aberta depois do await)
    const aba = window.open('', '_blank')
    setOcupado(p.parte)
    try {
      const parte = documentoTipo === 'termo_parceria' ? (eu ? 'eu' : 'parceiro') : p.parte
      const r = await fetch('/api/aceites', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documento_tipo: documentoTipo, documento_id: documentoId, parte }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { aba?.close(); setErro(j.error || 'Não foi possível gerar o link.'); return }
      const destino = eu ? j.link : j.whatsappUrl
      if (aba && destino) aba.location.href = destino
      else if (destino) window.location.href = destino
      if (!eu) setLink(j.link)
      await carregar()
    } catch {
      aba?.close()
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setOcupado(null)
    }
  }

  if (!partes) return erro ? <p role="alert" className="text-[13px] text-red-700">{erro}</p> : null

  return (
    <div className="flex flex-col gap-2">
      {partes.map((p) => {
        const s = SITUACAO[p.situacao]
        const eu = documentoTipo === 'termo_parceria' && p.parte === meuLado
        const pode = p.situacao !== 'aceito' || p.versaoAntiga
        const rotuloBotao = eu
          ? 'Aceitar agora'
          : p.situacao === 'sem_link' ? 'Enviar pelo WhatsApp' : 'Reenviar pelo WhatsApp'
        return (
          <div key={p.parte} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--bid-border)] px-3 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[14px] text-[var(--bid-text)]">
                <span className="font-medium">{eu ? 'Você' : p.rotulo}</span>
                <span className={`rounded-full px-2 py-0.5 text-[12px] font-medium ${s.classe}`}>{s.texto}</span>
              </div>
              <div className="text-[12px] text-[var(--bid-muted)]">
                {p.situacao === 'aceito' && `${p.nome} em ${quando(p.quando)}`}
                {p.situacao === 'aguardando' && `Link enviado em ${quando(p.quando)}`}
                {p.situacao === 'recusado' && `Em ${quando(p.quando)}`}
                {p.versaoAntiga && ' · o documento mudou depois: envie de novo'}
                {p.faltaNome && 'Falta o nome no cadastro'}
              </div>
            </div>
            {pode && (
              <button
                type="button"
                onClick={() => gerar(p)}
                disabled={!!ocupado || p.faltaNome}
                className="min-h-[36px] shrink-0 rounded-md border border-[var(--bid-primary)] px-3 text-[13px] font-semibold text-[var(--bid-primary)] disabled:opacity-40"
              >
                {ocupado === p.parte ? 'Gerando…' : rotuloBotao}
              </button>
            )}
          </div>
        )
      })}
      {link && (
        <p className="break-all text-[12px] text-[var(--bid-muted)]">
          Link gerado (vale 30 dias): <a href={link} target="_blank" rel="noopener noreferrer" className="underline">{link}</a>
        </p>
      )}
      {erro && <p role="alert" className="text-[13px] text-red-700">{erro}</p>}
    </div>
  )
}
