'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { calcVencimento, formatarMes, fmtBRLFull } from '@/lib/vencimento'
import NavegadorMes, { ListaCarregando } from './NavegadorMes'
import CardRegua from './CardRegua'
import PainelAcordo from './PainelAcordo'
import { rotuloEtapa } from '@/modules/financeiro/regras/regua'
import { cn } from '@/lib/utils'
import { StatCard } from '@/components/cockpit/StatCard'
import { StatusBadge } from '@/components/cockpit/StatusBadge'
import { Escolhas } from '@/components/ui/Escolhas'
import { lerValor } from '@/modules/comissoes/regras/comissoes'
import { linkWhatsApp } from '@/modules/core/equipe/regras/equipe'
import {
  FORMAS_RECEBIMENTO, MOTIVOS_ISENCAO, emAberto, mensagemLembrete, resumoCobrancas, rotuloForma, rotuloIsencao, valorDoDia,
  type CobrancaTela, type FormaRecebimento, type MotivoIsencao,
} from '@/modules/financeiro/regras/cobrancas'

interface Dados { mes: string; cobrancas: CobrancaTela[]; podeReceber: boolean }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hojeIso = () => iso(new Date())
const ontemIso = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d) }
const dataBR = (s: string) => new Date(s + 'T00:00:00').toLocaleDateString('pt-BR')

const botao = 'min-h-[40px] rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'
const primario = `${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`
const secundario = `${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]`
const campo = 'min-h-[40px] rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] px-3 text-[15px] text-[var(--bid-text)]'

async function postar(id: string, corpo: unknown): Promise<{ erro: string | null; resultado?: Record<string, number | string> }> {
  try {
    const r = await fetch(`/api/financeiro/cobrancas/${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    const j = await r.json().catch(() => ({}))
    return r.ok ? { erro: null, resultado: j.resultado || undefined } : { erro: j.error || 'Não foi possível salvar.' }
  } catch {
    return { erro: 'Sem conexão. Tente de novo.' }
  }
}

const plural = (n: number) => (n === 1 ? '1 cobrança' : `${n} cobranças`)

/**
 * ERP -> Cobranças (Fase 4, Etapa 2). As cobranças de aluguel nascem sozinhas de cada
 * locação ativa. O corretor vê as dele e lembra o inquilino pelo WhatsApp; dono e
 * financeiro registram o recebimento (multa e juros calculados), isentam ou desfazem.
 */
export default function ERPCobrancas({ mesInicial }: { mesInicial: string }) {
  const router = useRouter()
  const [mes, setMes] = useState(mesInicial)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(`/api/financeiro/cobrancas?mes=${mes}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível carregar as cobranças.'); return }
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    } finally {
      setCarregando(false)
    }
  }, [mes])

  useEffect(() => { carregar() }, [carregar])

  const lista = useMemo(() => (dados && dados.mes === mes ? dados.cobrancas : []), [dados, mes])
  const k = useMemo(() => resumoCobrancas(lista), [lista])

  async function feito(msg: string) {
    setAviso(msg)
    await carregar()
    router.refresh() // badge de atrasadas da aba
  }

  return (
    <div className="mt-5">
      <NavegadorMes mes={mes} onChange={(m) => { setAviso(null); setMes(m) }} />

      <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <StatCard rotulo="Recebido no mês" valor={fmtBRLFull(k.recebido)} apoio={plural(k.qtdRecebidas)} tom="positivo" />
        <StatCard rotulo="A receber" valor={fmtBRLFull(k.aReceber)} apoio={plural(k.qtdAReceber)} tom="atencao" />
        <StatCard rotulo="Em atraso" valor={fmtBRLFull(k.atrasado)} apoio={plural(k.qtdAtrasadas)} tom={k.qtdAtrasadas > 0 ? 'critico' : 'neutro'} />
      </div>

      <CardRegua />

      {aviso && (
        <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-[var(--color-green)]/30 bg-[var(--color-green)]/10 px-4 py-3 text-[14px] text-[var(--bid-text)]">
          <span>{aviso}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="text-[var(--bid-text-2)]">×</button>
        </div>
      )}

      {erro ? (
        <div className="rounded-lg border border-border bg-card px-5 py-10 text-center">
          <p className="mb-3 text-sm text-destructive">{erro}</p>
          <button type="button" className={secundario} onClick={carregar}>Tentar de novo</button>
        </div>
      ) : carregando && !lista.length ? (
        <ListaCarregando />
      ) : lista.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-5 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            Nenhuma cobrança de aluguel em <span className="capitalize">{formatarMes(mes)}</span>.
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground">As cobranças são criadas sozinhas quando uma locação fica ativa.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {lista.map((c, i) => (
            <LinhaCobranca key={c.id} c={c} ultima={i === lista.length - 1} podeReceber={!!dados?.podeReceber} onFeito={feito} />
          ))}
        </div>
      )}
    </div>
  )
}

function LinhaCobranca({ c, ultima, podeReceber, onFeito }: {
  c: CobrancaTela; ultima: boolean; podeReceber: boolean; onFeito: (msg: string) => void
}) {
  const [painel, setPainel] = useState<'receber' | 'isentar' | 'desfazer' | 'acordo' | 'desfazer_acordo' | null>(null)
  const ehAcordo = c.tipo === 'acordo'
  // 0041: cada lembrete aberto fica no histórico da cobrança, sem o corretor digitar nada
  const [lembretes, setLembretes] = useState(c.lembretes ?? { total: 0, ultimoEm: null, porMim: false })
  function registrarLembrete() {
    setLembretes((l) => ({ total: l.total + 1, ultimoEm: new Date().toISOString(), porMim: true }))
    fetch(`/api/financeiro/cobrancas/${c.id}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'lembrete' }), keepalive: true,
    }).catch(() => { /* o WhatsApp abre de qualquer jeito; o histórico é só registro */ })
  }
  const concluir = (msg: string) => { setPainel(null); onFeito(msg) }
  const venc = calcVencimento(c.vencimento)
  const aberta = emAberto(c.status)
  const faixa = c.status === 'atrasado' ? 'border-l-destructive' : c.status === 'pago' ? 'border-l-[var(--color-green)]' : 'border-l-transparent'
  const hoje = hojeIso()
  const doDia = aberta ? valorDoDia(c, hoje) : null
  const portal = c.portalToken && typeof window !== 'undefined' ? `${window.location.origin}/portal/inquilino/${c.portalToken}` : null

  return (
    <div className={cn('border-l-[3px] px-4 py-3', !ultima && 'border-b border-b-border', faixa)}>
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{c.cliente}</span>
            <StatusBadge status={c.status} />
            {aberta && c.vencimento && (
              <StatusBadge label={venc.label} tom={venc.status.startsWith('atrasado') || venc.status === 'vence_hoje' ? 'critico' : 'atencao'} />
            )}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {c.imovel && <span>{c.imovel}</span>}
            <span className="font-semibold tabular-nums text-primary">{ehAcordo ? `Acordo ${c.parcelaNumero ?? ''}/${c.totalParcelas ?? ''}` : 'Aluguel'} {fmtBRLFull(c.valor)}</span>
            {c.vencimento && <span className="tabular-nums">Vence {dataBR(c.vencimento)}</span>}
            {doDia && doDia.dias > 0 && (
              <span className="font-semibold tabular-nums text-destructive">Hoje: {fmtBRLFull(doDia.total)} (com multa e juros)</span>
            )}
            {c.status === 'pago' && c.dataPagamento && (
              <span className="tabular-nums text-[var(--color-green)]">
                Recebido {fmtBRLFull(c.valorPago ?? c.valor)} em {dataBR(c.dataPagamento)}{c.forma ? ` · ${rotuloForma(c.forma)}` : ''}
                {c.multa + c.juros > 0 ? ` · multa e juros ${fmtBRLFull(c.multa + c.juros)}` : ''}
                {c.desconto > 0 ? ` · desconto ${fmtBRLFull(c.desconto)}` : ''}
              </span>
            )}
            {c.status === 'isento' && <span>Isenta: {rotuloIsencao(c.isencaoMotivo)}</span>}
            {c.automatico && (
              <p className="mt-0.5 text-[12px] text-[var(--bid-text-2)]">
                {rotuloEtapa(c.automatico.etapa)} · {new Date(c.automatico.em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}{c.automatico.canal === 'email' ? ' (e-mail)' : c.automatico.canal === 'whatsapp' ? ' (WhatsApp)' : ''}
              </p>
            )}
            {lembretes.total > 0 && lembretes.ultimoEm && (
              <span className="tabular-nums">
                Lembrado {lembretes.total === 1 ? '1 vez' : `${lembretes.total} vezes`} · último em {new Date(lembretes.ultimoEm).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}{lembretes.porMim ? ' por você' : ''}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:justify-end">
          {aberta && (
            <a
              href={linkWhatsApp(mensagemLembrete(c, hoje, portal), c.whatsapp)}
              target="_blank" rel="noopener noreferrer"
              onClick={registrarLembrete}
              className={cn(secundario, 'inline-flex items-center')}
            >
              Lembrar pelo WhatsApp
            </a>
          )}
          {aberta && podeReceber && painel === null && (
            <>
              <button type="button" className={primario} onClick={() => setPainel('receber')}>Recebido</button>
              <button type="button" className={secundario} onClick={() => setPainel('isentar')}>Isentar</button>
              {c.status === 'atrasado' && !ehAcordo && (
                <button type="button" className={secundario} onClick={() => setPainel('acordo')}>Fazer acordo</button>
              )}
              {ehAcordo && c.acordoId && (
                <button type="button" className={secundario} onClick={() => setPainel('desfazer_acordo')}>Desfazer acordo</button>
              )}
            </>
          )}
          {c.status === 'pago' && podeReceber && painel === null && (
            <button type="button" className={secundario} onClick={() => setPainel('desfazer')}>Desfazer recebimento</button>
          )}
        </div>
      </div>

      {painel === 'receber' && <PainelReceber c={c} onFechar={() => setPainel(null)} onFeito={concluir} />}
      {painel === 'isentar' && <PainelIsentar c={c} onFechar={() => setPainel(null)} onFeito={concluir} />}
      {painel === 'desfazer' && <PainelDesfazer c={c} onFechar={() => setPainel(null)} onFeito={concluir} />}
      {painel === 'acordo' && <PainelAcordo contratoId={c.contratoId} onFechar={() => setPainel(null)} onFeito={concluir} />}
      {painel === 'desfazer_acordo' && c.acordoId && <PainelDesfazerAcordo acordoId={c.acordoId} onFechar={() => setPainel(null)} onFeito={concluir} />}
    </div>
  )
}

const caixa = 'mt-3 flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface-3)] p-4'

function PainelReceber({ c, onFechar, onFeito }: { c: CobrancaTela; onFechar: () => void; onFeito: (m: string) => void }) {
  const [quando, setQuando] = useState<'Hoje' | 'Ontem' | 'Escolher'>('Hoje')
  const [dataEscolhida, setDataEscolhida] = useState(hojeIso())
  const [forma, setForma] = useState<FormaRecebimento>('pix')
  const [outroValor, setOutroValor] = useState(false)
  const [valorTxt, setValorTxt] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const data = quando === 'Hoje' ? hojeIso() : quando === 'Ontem' ? ontemIso() : dataEscolhida
  const d = valorDoDia(c, data)
  const valor = outroValor ? lerValor(valorTxt) : null

  async function confirmar() {
    if (outroValor && !valor) { setErro('Digite o valor recebido.'); return }
    if (valor && valor > d.total) { setErro(`O valor recebido pode ser no máximo ${fmtBRLFull(d.total)}.`); return }
    setSalvando(true)
    setErro(null)
    const r = await postar(c.id, { acao: 'receber', forma, data, ...(valor ? { valor } : {}) })
    setSalvando(false)
    if (r.erro) { setErro(r.erro); return }
    const res = r.resultado
    const enc = res ? Number(res.multa) + Number(res.juros) : 0
    const extra = res && enc > 0 ? ` (multa e juros ${fmtBRLFull(enc)}${Number(res.desconto) > 0 ? `, desconto ${fmtBRLFull(Number(res.desconto))}` : ''})` : ''
    const repasse = res && res.repasse !== undefined && res.repasse !== null && res.repasse_em
      ? ` Repasse ao proprietário: ${fmtBRLFull(Number(res.repasse))}, previsto para ${dataBR(String(res.repasse_em))} (aba Repasses${c.vencimento ? `, mês ${formatarMes(c.vencimento.slice(0, 7))}` : ''}).`
      : ''
    onFeito(`Recebimento de ${c.cliente} registrado: ${fmtBRLFull(res ? Number(res.recebido) : (valor ?? d.total))}${extra}. Já está no Extrato.${repasse}`)
  }

  return (
    <div className={caixa}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Quando recebeu?</p>
      <Escolhas rotulo="Data do recebimento" opcoes={['Hoje', 'Ontem', 'Escolher']} marcadas={[quando]} onChange={(m) => setQuando(m[0] as typeof quando)} />
      {quando === 'Escolher' && (
        <input type="date" value={dataEscolhida} max={hojeIso()} onChange={(e) => setDataEscolhida(e.target.value)} aria-label="Data do recebimento" className={cn(campo, 'w-fit')} />
      )}
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Como recebeu?</p>
      <Escolhas rotulo="Forma de recebimento" opcoes={FORMAS_RECEBIMENTO.map((f) => f.rotulo)} marcadas={[rotuloForma(forma)]}
        onChange={(m) => setForma(FORMAS_RECEBIMENTO.find((f) => f.rotulo === m[0])?.valor || 'pix')} />

      <div className="rounded-lg bg-[var(--bid-surface)] p-3 text-[14px] tabular-nums text-[var(--bid-text)]">
        <div className="flex justify-between"><span>Aluguel</span><span>{fmtBRLFull(c.valor)}</span></div>
        {d.dias > 0 && (
          <>
            <div className="flex justify-between text-[var(--bid-text-2)]"><span>Multa ({c.multaPct}%)</span><span>{fmtBRLFull(d.multa)}</span></div>
            <div className="flex justify-between text-[var(--bid-text-2)]"><span>Juros ({d.dias} {d.dias === 1 ? 'dia' : 'dias'})</span><span>{fmtBRLFull(d.juros)}</span></div>
          </>
        )}
        <div className="mt-1 flex justify-between border-t border-[var(--bid-border)] pt-1 font-semibold"><span>Total</span><span>{fmtBRLFull(d.total)}</span></div>
      </div>

      {!outroValor ? (
        <button type="button" onClick={() => setOutroValor(true)} className="self-start text-[12px] font-medium text-[var(--bid-primary)] underline-offset-2 hover:underline">
          + Recebeu outro valor? (desconto)
        </button>
      ) : (
        <input inputMode="decimal" value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} placeholder="Valor recebido" aria-label="Valor recebido" className={cn(campo, 'w-48')} />
      )}

      {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>
          {salvando ? 'Salvando…' : `Confirmar ${fmtBRLFull(valor ?? d.total)}`}
        </button>
        <button type="button" className={secundario} disabled={salvando} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelIsentar({ c, onFechar, onFeito }: { c: CobrancaTela; onFechar: () => void; onFeito: (m: string) => void }) {
  const [motivo, setMotivo] = useState<MotivoIsencao | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  async function confirmar() {
    if (!motivo) { setErro('Escolha o motivo.'); return }
    setSalvando(true)
    setErro(null)
    const r = await postar(c.id, { acao: 'isentar', motivo })
    setSalvando(false)
    if (r.erro) { setErro(r.erro); return }
    onFeito(`Cobrança de ${c.cliente} isenta (${rotuloIsencao(motivo).toLowerCase()}).`)
  }
  return (
    <div className={caixa}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Por que não vai cobrar?</p>
      <Escolhas rotulo="Motivo da isenção" opcoes={MOTIVOS_ISENCAO.map((m) => m.rotulo)} marcadas={motivo ? [rotuloIsencao(motivo)] : []}
        onChange={(m) => setMotivo(MOTIVOS_ISENCAO.find((x) => x.rotulo === m[0])?.valor || null)} />
      {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando || !motivo} onClick={confirmar}>{salvando ? 'Salvando…' : 'Isentar cobrança'}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelDesfazer({ c, onFechar, onFeito }: { c: CobrancaTela; onFechar: () => void; onFeito: (m: string) => void }) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  async function confirmar() {
    setSalvando(true)
    setErro(null)
    const r = await postar(c.id, { acao: 'desfazer' })
    setSalvando(false)
    if (r.erro) { setErro(r.erro); return }
    onFeito(`Recebimento de ${c.cliente} desfeito. O Extrato mostra o estorno e a cobrança voltou a ficar em aberto.`)
  }
  return (
    <div className={caixa}>
      <p className="text-[14px] text-[var(--bid-text)]">
        Desfazer o recebimento de {fmtBRLFull(c.valorPago ?? c.valor)}? O valor sai do caixa com um estorno no Extrato e a cobrança volta a ficar em aberto.
      </p>
      {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>{salvando ? 'Salvando…' : 'Desfazer recebimento'}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelDesfazerAcordo({ acordoId, onFechar, onFeito }: { acordoId: string; onFechar: () => void; onFeito: (m: string) => void }) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  async function confirmar() {
    setSalvando(true)
    setErro(null)
    try {
      const r = await fetch(`/api/financeiro/acordos/${acordoId}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ acao: 'desfazer' }) })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível desfazer o acordo.'); return }
      onFeito('Acordo desfeito. As cobranças originais voltaram a ficar em aberto, com multa e juros do contrato.')
    } catch {
      setErro('Sem conexão. Tente de novo.')
    } finally {
      setSalvando(false)
    }
  }
  return (
    <div className="mt-3 rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface-3)] px-3 py-3">
      <p className="text-[14px] text-[var(--bid-text)]">Desfazer o acordo? Todas as parcelas dele somem da cobrança e as cobranças atrasadas originais voltam. Só funciona se nenhuma parcela do acordo foi recebida.</p>
      {erro && <p role="alert" className="mt-2 text-[13px] text-destructive">{erro}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={salvando} onClick={confirmar} className={primario}>{salvando ? 'Desfazendo…' : 'Desfazer acordo'}</button>
        <button type="button" disabled={salvando} onClick={onFechar} className={secundario}>Cancelar</button>
      </div>
    </div>
  )
}
