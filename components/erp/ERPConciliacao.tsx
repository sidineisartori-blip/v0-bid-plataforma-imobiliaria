'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { FileUp } from 'lucide-react'
import { fmtBRLFull } from '@/lib/vencimento'
import { StatusBadge } from '@/components/cockpit/StatusBadge'
import { Escolhas } from '@/components/ui/Escolhas'
import { ListaCarregando } from './NavegadorMes'
import { CATEGORIAS_MANUAIS, rotuloCategoria } from '@/modules/financeiro/regras/razao'
import {
  ROTULO_ORIGEM, acaoDaSugestao, categoriaSugerida, resumoConciliacao, type Sugestao,
} from '@/modules/financeiro/regras/ofx'

interface Conta { id: string; nome: string; principal: boolean }
interface Linha { fitid: string; data: string; valor: number; descricao: string; conferida: string | null; sugestoes: Sugestao[] }
interface Leitura { banco: string | null; conta: string | null; inicio: string | null; fim: string | null; saldo: number | null; linhas: Linha[] }

const dataBR = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const botao = 'inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'
const primario = `${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`
const secundario = `${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]`
const caixaCls = 'rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface)] p-4'
const ROTULO_CONFERIDA: Record<string, string> = { casado: 'Conferida', criado: 'Lançada', ignorado: 'Ignorada' }

async function postar(corpo: unknown): Promise<string | null> {
  try {
    const r = await fetch('/api/financeiro/conciliacao/resolver', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = await r.json().catch(() => ({}))
    return r.ok ? null : (j.error || 'Não foi possível salvar.')
  } catch {
    return 'Sem conexão. Tente de novo.'
  }
}

/**
 * ERP -> Conferir com o banco (Fase 4, Etapa 6): o financeiro envia o extrato OFX do banco,
 * lido no servidor e descartado. Cada movimento vem com o que ele paga ou recebe (mesmo valor,
 * ate 3 dias): "É este", "Criar lançamento" (categoria em botões) ou "Ignorar".
 * Reenviar o mesmo arquivo mostra o que já foi conferido.
 */
export default function ERPConciliacao() {
  const [contas, setContas] = useState<Conta[] | null>(null)
  const [conta, setConta] = useState<string | null>(null)
  const [podeConciliar, setPodeConciliar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [semAcesso, setSemAcesso] = useState(false)
  const [lendo, setLendo] = useState(false)
  const [leitura, setLeitura] = useState<Leitura | null>(null)
  const [filtro, setFiltro] = useState<'Pendentes' | 'Todas'>('Pendentes')
  const arquivoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let vivo = true
    fetch('/api/financeiro/conciliacao', { cache: 'no-store' })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!vivo) return
        if (!r.ok) { setSemAcesso(!!j.semAcesso); setErro(j.error || 'Não foi possível carregar as contas.'); return }
        setContas(j.contas)
        setPodeConciliar(!!j.podeConciliar)
        setConta((j.contas as Conta[]).find((c) => c.principal)?.id ?? j.contas[0]?.id ?? null)
      })
      .catch(() => { if (vivo) setErro('Sem conexão.') })
    return () => { vivo = false }
  }, [])

  async function enviar(arquivo: File) {
    if (!conta) return
    setErro(null)
    setLendo(true)
    try {
      const fd = new FormData()
      fd.append('arquivo', arquivo)
      fd.append('conta', conta)
      const r = await fetch('/api/financeiro/conciliacao', { method: 'POST', body: fd })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível ler o arquivo.'); setLeitura(null); return }
      setLeitura(j)
      setFiltro('Pendentes')
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setLendo(false)
      if (arquivoRef.current) arquivoRef.current.value = ''
    }
  }

  function marcar(fitid: string, conferida: string | null) {
    setLeitura((l) => l && { ...l, linhas: l.linhas.map((x) => (x.fitid === fitid ? { ...x, conferida } : x)) })
  }

  const resumo = useMemo(() => resumoConciliacao((leitura?.linhas || []).map((l) => ({ conferida: !!l.conferida, sugestoes: l.sugestoes }))), [leitura])
  const visiveis = (leitura?.linhas || []).filter((l) => filtro === 'Todas' || !l.conferida)
  // a mesma sugestao nao aparece em duas linhas depois de usada
  const usados = useMemo(() => new Set<string>(), [leitura]) // eslint-disable-line react-hooks/exhaustive-deps

  if (semAcesso) {
    return <div className="mt-5 rounded-lg border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">{erro}</div>
  }

  return (
    <div className="mt-5">
      <div className={`${caixaCls} mb-5`}>
        <p className="mb-1 text-[15px] font-semibold">Conferir o caixa com o extrato do banco</p>
        <p className="mb-4 text-[13px] text-[var(--bid-text-2)]">
          No app ou site do banco, exporte o extrato no formato <strong>OFX</strong> e envie aqui. O arquivo é lido e descartado: só fica guardado o que você conferir.
        </p>
        {!contas && !erro ? <ListaCarregando linhas={1} /> : contas && (
          <>
            {contas.length > 1 && (
              <div className="mb-4">
                <p className="mb-2 text-[13px] font-medium text-[var(--bid-text-2)]">De qual conta é o extrato?</p>
                <Escolhas rotulo="Conta do extrato" opcoes={contas.map((c) => c.nome)}
                  marcadas={contas.filter((c) => c.id === conta).map((c) => c.nome)}
                  onChange={([n]) => { setConta(contas.find((c) => c.nome === n)?.id ?? conta); setLeitura(null) }} />
              </div>
            )}
            <input ref={arquivoRef} type="file" accept=".ofx,.OFX,application/x-ofx" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) enviar(f) }} />
            <button type="button" className={primario} disabled={lendo || !conta} onClick={() => arquivoRef.current?.click()}>
              <FileUp className="h-4 w-4" aria-hidden /> {lendo ? 'Lendo o arquivo…' : leitura ? 'Enviar outro arquivo' : 'Escolher arquivo OFX'}
            </button>
          </>
        )}
        {erro && <p role="alert" className="mt-3 text-[13px] text-destructive">{erro}</p>}
      </div>

      {leitura && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
            <span className="text-[var(--bid-text-2)]">
              {leitura.inicio && leitura.fim ? `${dataBR(leitura.inicio)} a ${dataBR(leitura.fim)} · ` : ''}{resumo.total} movimentos
            </span>
            <StatusBadge tom="positivo" label={`${resumo.conferidas} conferidos`} />
            <StatusBadge tom="info" label={`${resumo.comSugestao} com sugestão`} />
            {resumo.semPar > 0 && <StatusBadge tom="atencao" label={`${resumo.semPar} sem par`} />}
            <div className="ml-auto">
              <Escolhas rotulo="Mostrar" opcoes={['Pendentes', 'Todas']} marcadas={[filtro]} onChange={([f]) => setFiltro(f as 'Pendentes' | 'Todas')} />
            </div>
          </div>
          {!podeConciliar && (
            <p className="mb-3 text-[13px] text-[var(--bid-text-2)]">Você vê a conferência; quem confirma é o dono ou o financeiro.</p>
          )}
          {visiveis.length === 0 ? (
            <div className="rounded-lg border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">
              Tudo conferido neste arquivo.
            </div>
          ) : (
            <div className="space-y-3">
              {visiveis.map((l) => (
                <LinhaExtrato key={l.fitid} linha={l} conta={conta as string} podeConciliar={podeConciliar} usados={usados} onFeito={marcar} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function LinhaExtrato({ linha, conta, podeConciliar, usados, onFeito }: {
  linha: Linha; conta: string; podeConciliar: boolean; usados: Set<string>; onFeito: (fitid: string, conferida: string | null) => void
}) {
  const tipo = linha.valor > 0 ? 'entrada' : 'saida'
  const sugestoes = linha.sugestoes.filter((s) => !usados.has(s.id))
  const [escolhida, setEscolhida] = useState<string | null>(sugestoes[0]?.id ?? null)
  const [painel, setPainel] = useState<'criar' | null>(null)
  const [categoria, setCategoria] = useState(categoriaSugerida(tipo, linha.descricao))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const base = { conta, fitid: linha.fitid, data: linha.data, valor: linha.valor, descricao: linha.descricao }

  async function agir(corpo: Record<string, unknown>, resultado: string | null, alvo?: string) {
    setSalvando(true)
    setErro(null)
    const e = await postar({ ...base, ...corpo })
    setSalvando(false)
    if (e) { setErro(e); return }
    if (alvo) usados.add(alvo)
    setPainel(null)
    onFeito(linha.fitid, resultado)
  }

  const sug = sugestoes.find((s) => s.id === escolhida) ?? null
  const rotuloSug = (s: Sugestao) => `${ROTULO_ORIGEM[s.origem]}: ${s.descricao} (${dataBR(s.data)})`

  return (
    <div className={caixaCls}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] text-[var(--bid-text-2)]">{dataBR(linha.data)}</p>
          <p className="truncate text-[14px] font-medium">{linha.descricao}</p>
        </div>
        <div className="flex items-center gap-2">
          {linha.conferida && <StatusBadge tom={linha.conferida === 'ignorado' ? 'neutro' : 'positivo'} label={ROTULO_CONFERIDA[linha.conferida] ?? 'Conferida'} />}
          <span className={`text-[15px] font-semibold tabular-nums ${linha.valor > 0 ? 'text-[var(--color-green)]' : 'text-[var(--color-red)]'}`}>
            {linha.valor > 0 ? '+' : '−'} {fmtBRLFull(Math.abs(linha.valor))}
          </span>
        </div>
      </div>

      {linha.conferida ? (
        linha.conferida === 'ignorado' && podeConciliar && (
          <div className="mt-3">
            <button type="button" className={secundario} disabled={salvando} onClick={() => agir({ acao: 'desfazer' }, null)}>Desfazer</button>
          </div>
        )
      ) : (
        <div className="mt-3">
          {sugestoes.length > 0 ? (
            <div className="mb-3">
              <p className="mb-2 text-[13px] text-[var(--bid-text-2)]">{sugestoes.length === 1 ? 'Parece ser:' : 'Pode ser um destes:'}</p>
              {sugestoes.length === 1 ? (
                <p className="text-[14px]">{rotuloSug(sugestoes[0])}</p>
              ) : (
                <Escolhas rotulo="Lançamento correspondente" opcoes={sugestoes.map(rotuloSug)}
                  marcadas={sug ? [rotuloSug(sug)] : []}
                  onChange={([r]) => setEscolhida(sugestoes.find((s) => rotuloSug(s) === r)?.id ?? null)} />
              )}
              {sug && <p className="mt-1 text-[12px] text-[var(--bid-text-2)]">&quot;É este&quot; {acaoDaSugestao(sug.origem)}.</p>}
            </div>
          ) : (
            <p className="mb-3 text-[13px] text-[var(--bid-text-2)]">Nada no caixa com esse valor perto dessa data.</p>
          )}

          {painel === 'criar' && (
            <div className="mb-3 rounded-lg border border-[var(--bid-border)] p-3">
              <p className="mb-2 text-[13px] font-medium">Categoria</p>
              <Escolhas rotulo="Categoria do lançamento" opcoes={CATEGORIAS_MANUAIS[tipo].map(rotuloCategoria)}
                marcadas={[rotuloCategoria(categoria)]}
                onChange={([r]) => setCategoria(CATEGORIAS_MANUAIS[tipo].find((c) => rotuloCategoria(c) === r) ?? categoria)} />
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={primario} disabled={salvando} onClick={() => agir({ acao: 'criar', categoria }, 'criado')}>
                  {salvando ? 'Lançando…' : `Lançar ${tipo === 'entrada' ? 'entrada' : 'saída'} no caixa`}
                </button>
                <button type="button" className={secundario} disabled={salvando} onClick={() => setPainel(null)}>Voltar</button>
              </div>
            </div>
          )}

          {erro && <p role="alert" className="mb-2 text-[13px] text-destructive">{erro}</p>}

          {podeConciliar && painel !== 'criar' && (
            <div className="flex flex-wrap gap-2">
              {sug && (
                <button type="button" className={primario} disabled={salvando}
                  onClick={() => agir({ acao: 'casar', origem: sug.origem, alvo: sug.id }, 'casado', sug.id)}>
                  {salvando ? 'Salvando…' : 'É este'}
                </button>
              )}
              <button type="button" className={sug ? secundario : primario} disabled={salvando} onClick={() => setPainel('criar')}>Criar lançamento</button>
              <button type="button" className={secundario} disabled={salvando} onClick={() => agir({ acao: 'ignorar' }, 'ignorado')}>Ignorar</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
