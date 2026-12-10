'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatarMes, fmtBRLFull } from '@/lib/vencimento'
import NavegadorMes, { ListaCarregando } from './NavegadorMes'
import { cn } from '@/lib/utils'
import { StatCard } from '@/components/cockpit/StatCard'
import { StatusBadge } from '@/components/cockpit/StatusBadge'
import { Escolhas, DetalheOpcional } from '@/components/ui/Escolhas'
import { lerValor } from '@/modules/comissoes/regras/comissoes'
import { linkWhatsApp } from '@/modules/core/equipe/regras/equipe'
import {
  CATEGORIAS_DESPESA, mensagemExtrato, resumoRepasses, rotuloDespesa, situacaoRepasse,
  type CategoriaDespesa, type ContratoDespesa, type DespesaTela, type RepasseTela,
} from '@/modules/financeiro/regras/repasses'

interface Dados { mes: string; repasses: RepasseTela[]; despesas: DespesaTela[]; contratos: ContratoDespesa[]; podeRepassar: boolean }

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const hojeIso = () => iso(new Date())
const ontemIso = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d) }
const dataBR = (s: string) => new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR')
const mesCurto = (s: string) => new Date(s.slice(0, 10) + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '')

const botao = 'min-h-[40px] rounded-lg px-4 text-[14px] font-semibold disabled:opacity-50'
const primario = `${botao} bg-[var(--bid-primary)] text-white hover:opacity-90`
const secundario = `${botao} border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] text-[var(--bid-text)] hover:bg-[var(--bid-surface-3)]`
const campo = 'min-h-[40px] rounded-lg border border-[var(--bid-border-strong)] bg-[var(--bid-surface)] px-3 text-[15px] text-[var(--bid-text)]'
const caixa = 'mt-3 flex flex-col gap-3 rounded-lg border border-[var(--bid-border)] bg-[var(--bid-surface-3)] p-4'

async function postar(url: string, corpo: unknown): Promise<string | null> {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) })
    if (r.ok) return null
    const j = await r.json().catch(() => ({}))
    return j.error || 'Não foi possível salvar.'
  } catch {
    return 'Sem conexão. Tente de novo.'
  }
}

const qtd = (n: number, um: string, varios: string) => (n === 1 ? `1 ${um}` : `${n} ${varios}`)
const quem = (r: { proprietario: string | null; inquilino: string }) => r.proprietario || `Proprietário (${r.inquilino})`

/**
 * ERP -> Repasses (Fase 4, Etapa 3). O repasse nasce sozinho quando o aluguel é recebido:
 * aluguel − taxa de administração + multa/juros − despesas do proprietário. Dono e
 * financeiro marcam "Repassado" (nunca antes do recebimento) e lançam despesas do
 * proprietário, que são descontadas sozinhas no repasse pendente ou no próximo.
 */
export default function ERPRepasses({ mesInicial }: { mesInicial: string }) {
  const router = useRouter()
  const [mes, setMes] = useState(mesInicial)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [aviso, setAviso] = useState<string | null>(null)
  const [novaDespesa, setNovaDespesa] = useState(false)

  const carregar = useCallback(async () => {
    setErro(null)
    setCarregando(true)
    try {
      const r = await fetch(`/api/financeiro/repasses?mes=${mes}`, { cache: 'no-store' })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErro(j.error || 'Não foi possível carregar os repasses.'); return }
      setDados(j)
    } catch {
      setErro('Sem conexão.')
    } finally {
      setCarregando(false)
    }
  }, [mes])

  useEffect(() => { carregar() }, [carregar])

  const atual = dados && dados.mes === mes ? dados : null
  const repasses = useMemo(() => atual?.repasses || [], [atual])
  const despesas = useMemo(() => atual?.despesas || [], [atual])
  const k = useMemo(() => resumoRepasses(repasses), [repasses])
  const podeRepassar = !!atual?.podeRepassar
  const esperando = despesas.filter((d) => !d.repasseId)

  async function feito(msg: string) {
    setAviso(msg)
    setNovaDespesa(false)
    await carregar()
    router.refresh() // badge de repasses pendentes da aba
  }

  return (
    <div className="mt-5">
      <NavegadorMes mes={mes} onChange={(m) => { setAviso(null); setMes(m) }} />

      <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <StatCard rotulo="A repassar" valor={fmtBRLFull(k.aRepassar)} apoio={qtd(k.qtdARepassar, 'repasse', 'repasses')} tom={k.qtdARepassar > 0 ? 'atencao' : 'neutro'} />
        <StatCard rotulo="Repassado" valor={fmtBRLFull(k.repassado)} apoio={qtd(k.qtdRepassado, 'repasse', 'repasses')} tom="positivo" />
        <StatCard rotulo="Taxa de administração" valor={fmtBRLFull(k.taxa)} apoio="receita da imobiliária" />
      </div>

      {aviso && (
        <div role="status" className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-[var(--color-green)]/30 bg-[var(--color-green)]/10 px-4 py-3 text-[14px] text-[var(--bid-text)]">
          <span>{aviso}</span>
          <button type="button" onClick={() => setAviso(null)} aria-label="Fechar aviso" className="text-[var(--bid-text-2)]">×</button>
        </div>
      )}

      {podeRepassar && !erro && (
        <div className="mb-4">
          {novaDespesa
            ? <PainelDespesa contratos={atual?.contratos || []} onFechar={() => setNovaDespesa(false)} onFeito={feito} />
            : <button type="button" className={secundario} onClick={() => setNovaDespesa(true)}>+ Despesa do proprietário</button>}
        </div>
      )}

      {erro ? (
        <div className="rounded-lg border border-border bg-card px-5 py-10 text-center">
          <p className="mb-3 text-sm text-destructive">{erro}</p>
          <button type="button" className={secundario} onClick={carregar}>Tentar de novo</button>
        </div>
      ) : carregando && !atual ? (
        <ListaCarregando />
      ) : repasses.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-5 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            Nenhum repasse em <span className="capitalize">{formatarMes(mes)}</span>.
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground">O repasse aparece aqui sozinho quando o aluguel é recebido em Cobranças.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          {repasses.map((r, i) => (
            <LinhaRepasse key={r.id} r={r} mes={mes} ultima={i === repasses.length - 1} podeRepassar={podeRepassar}
              despesas={despesas.filter((d) => d.repasseId === r.id)} onFeito={feito} />
          ))}
        </div>
      )}

      {!erro && despesas.length > 0 && (
        <div className="mt-6">
          <p className="mb-2 text-[14px] font-semibold text-[var(--bid-text)]">Despesas do proprietário</p>
          {esperando.length > 0 && (
            <p className="mb-2 text-[13px] text-muted-foreground">
              {esperando.length === 1 ? '1 despesa espera o próximo aluguel recebido para ser descontada.' : `${esperando.length} despesas esperam o próximo aluguel recebido para serem descontadas.`}
            </p>
          )}
          <div className="overflow-hidden rounded-lg border border-border bg-card">
            {despesas.map((d, i) => (
              <LinhaDespesa key={d.id} d={d} ultima={i === despesas.length - 1} podeRepassar={podeRepassar} onFeito={feito} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function LinhaRepasse({ r, mes, ultima, podeRepassar, despesas, onFeito }: {
  r: RepasseTela; mes: string; ultima: boolean; podeRepassar: boolean; despesas: DespesaTela[]; onFeito: (msg: string) => void
}) {
  const [painel, setPainel] = useState<'repassar' | 'desfazer' | null>(null)
  const [aberto, setAberto] = useState(false)
  const concluir = (msg: string) => { setPainel(null); onFeito(msg) }
  const hoje = hojeIso()
  const sit = situacaoRepasse(r, hoje)
  const faixa = sit === 'atrasado' ? 'border-l-destructive' : sit === 'feito' ? 'border-l-[var(--color-green)]' : sit === 'hoje' ? 'border-l-[var(--bid-primary)]' : 'border-l-transparent'
  const outroMes = !r.competencia.startsWith(mes)
  const link = r.proprietarioToken && typeof window !== 'undefined' ? `${window.location.origin}/portal/proprietario/extrato/${r.proprietarioToken}` : null

  return (
    <div className={cn('border-l-[3px] px-4 py-3', !ultima && 'border-b border-b-border', faixa)}>
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{quem(r)}</span>
            {sit === 'feito' && <StatusBadge label="Repassado" tom="positivo" />}
            {sit === 'atrasado' && <StatusBadge label="Repasse atrasado" tom="critico" />}
            {sit === 'hoje' && <StatusBadge label="Repassar hoje" tom="atencao" />}
            {sit === 'futuro' && <StatusBadge label="Aguardando a data" tom="neutro" />}
            {outroMes && <StatusBadge label={`Aluguel de ${mesCurto(r.competencia)}`} tom="neutro" />}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>Inquilino: {r.inquilino}</span>
            {r.imovel && <span>{r.imovel}</span>}
            <span className="font-semibold tabular-nums text-primary">Repasse {fmtBRLFull(r.liquido)}</span>
            {r.status === 'pendente' && r.previstoPara && <span className="tabular-nums">Previsto para {dataBR(r.previstoPara)}</span>}
            {r.status === 'realizado' && r.dataRepasse && <span className="tabular-nums text-[var(--color-green)]">Repassado em {dataBR(r.dataRepasse)}</span>}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 sm:justify-end">
          <button type="button" className={secundario} onClick={() => setAberto((v) => !v)}>{aberto ? 'Fechar' : 'Ver contas'}</button>
          {r.proprietarioWhatsapp && (
            <a href={linkWhatsApp(mensagemExtrato(r, despesas, link), r.proprietarioWhatsapp)} target="_blank" rel="noopener noreferrer"
              className={cn(secundario, 'inline-flex items-center')}>
              Enviar extrato pelo WhatsApp
            </a>
          )}
          {r.status === 'pendente' && podeRepassar && painel === null && (
            <button type="button" className={primario} onClick={() => setPainel('repassar')}>Repassado</button>
          )}
          {r.status === 'realizado' && podeRepassar && painel === null && (
            <button type="button" className={secundario} onClick={() => setPainel('desfazer')}>Desfazer repasse</button>
          )}
        </div>
      </div>

      {aberto && (
        <div className="mt-3 max-w-md rounded-lg bg-[var(--bid-surface-3)] p-3 text-[14px] tabular-nums text-[var(--bid-text)]">
          <div className="flex justify-between gap-3"><span>Aluguel recebido{r.recebidoEm ? ` em ${dataBR(r.recebidoEm)}` : ''}</span><span>{fmtBRLFull(r.aluguel)}</span></div>
          {r.encargos > 0 && <div className="flex justify-between gap-3"><span>Multa e juros</span><span>+ {fmtBRLFull(r.encargos)}</span></div>}
          <div className="flex justify-between gap-3 text-[var(--bid-text-2)]">
            <span>Taxa de administração{r.taxaPct ? ` (${String(r.taxaPct).replace('.', ',')}%)` : ''}</span><span>− {fmtBRLFull(r.taxa)}</span>
          </div>
          {despesas.map((d) => (
            <div key={d.id} className="flex justify-between gap-3 text-[var(--bid-text-2)]">
              <span>{rotuloDespesa(d.categoria)}{d.descricao ? ` · ${d.descricao}` : ''}</span><span>− {fmtBRLFull(d.valor)}</span>
            </div>
          ))}
          <div className="mt-1 flex justify-between gap-3 border-t border-[var(--bid-border)] pt-1 font-semibold"><span>Repasse ao proprietário</span><span>{fmtBRLFull(r.liquido)}</span></div>
        </div>
      )}

      {painel === 'repassar' && <PainelRepassar r={r} onFechar={() => setPainel(null)} onFeito={concluir} />}
      {painel === 'desfazer' && <PainelDesfazerRepasse r={r} onFechar={() => setPainel(null)} onFeito={concluir} />}
    </div>
  )
}

function PainelRepassar({ r, onFechar, onFeito }: { r: RepasseTela; onFechar: () => void; onFeito: (m: string) => void }) {
  const [quando, setQuando] = useState<'Hoje' | 'Ontem' | 'Escolher'>('Hoje')
  const [dataEscolhida, setDataEscolhida] = useState(hojeIso())
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const ontemPossivel = !r.recebidoEm || ontemIso() >= r.recebidoEm
  const opcoes = ontemPossivel ? ['Hoje', 'Ontem', 'Escolher'] : ['Hoje', 'Escolher']
  const data = quando === 'Hoje' ? hojeIso() : quando === 'Ontem' ? ontemIso() : dataEscolhida

  async function confirmar() {
    if (r.recebidoEm && data < r.recebidoEm) { setErro(`O repasse não pode ser antes do recebimento do aluguel (${dataBR(r.recebidoEm)}).`); return }
    setSalvando(true)
    setErro(null)
    const e = await postar(`/api/financeiro/repasses/${r.id}`, { acao: 'realizar', data })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`Repasse de ${fmtBRLFull(r.liquido)} para ${quem(r)} registrado. Já está no Extrato.`)
  }

  return (
    <div className={caixa}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Quando repassou {fmtBRLFull(r.liquido)}?</p>
      <Escolhas rotulo="Data do repasse" opcoes={opcoes} marcadas={[quando]} onChange={(m) => setQuando(m[0] as typeof quando)} />
      {quando === 'Escolher' && (
        <input type="date" value={dataEscolhida} min={r.recebidoEm || undefined} max={hojeIso()} onChange={(e) => setDataEscolhida(e.target.value)}
          aria-label="Data do repasse" className={cn(campo, 'w-fit')} />
      )}
      {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>{salvando ? 'Salvando…' : `Confirmar repasse de ${fmtBRLFull(r.liquido)}`}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function PainelDesfazerRepasse({ r, onFechar, onFeito }: { r: RepasseTela; onFechar: () => void; onFeito: (m: string) => void }) {
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  async function confirmar() {
    setSalvando(true)
    setErro(null)
    const e = await postar(`/api/financeiro/repasses/${r.id}`, { acao: 'desfazer' })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`Repasse para ${quem(r)} desfeito. O Extrato mostra o estorno e o repasse voltou a ficar pendente.`)
  }
  return (
    <div className={caixa}>
      <p className="text-[14px] text-[var(--bid-text)]">
        Desfazer o repasse de {fmtBRLFull(r.liquido)}? O valor volta ao caixa com um estorno no Extrato e o repasse fica pendente de novo.
      </p>
      {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={confirmar}>{salvando ? 'Salvando…' : 'Desfazer repasse'}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}

function LinhaDespesa({ d, ultima, podeRepassar, onFeito }: { d: DespesaTela; ultima: boolean; podeRepassar: boolean; onFeito: (m: string) => void }) {
  const [confirmando, setConfirmando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const descontada = d.repasseStatus === 'realizado'
  const situacao = !d.repasseId ? 'Espera o próximo aluguel' : descontada ? 'Descontada no repasse feito' : 'Será descontada no repasse'

  async function cancelar() {
    setSalvando(true)
    setErro(null)
    const e = await postar(`/api/financeiro/despesas/${d.id}`, { acao: 'cancelar' })
    setSalvando(false)
    if (e) { setErro(e); return }
    setConfirmando(false)
    onFeito(`Despesa de ${fmtBRLFull(d.valor)} cancelada. O Extrato mostra o estorno.`)
  }

  return (
    <div className={cn('px-4 py-3', !ultima && 'border-b border-b-border')}>
      <div className="grid grid-cols-[1fr_auto] items-start gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{rotuloDespesa(d.categoria)}{d.descricao ? ` · ${d.descricao}` : ''}</span>
            <StatusBadge label={situacao} tom={!d.repasseId ? 'atencao' : descontada ? 'positivo' : 'info'} />
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{quem(d)}</span>
            <span className="font-semibold tabular-nums text-primary">{fmtBRLFull(d.valor)}</span>
            <span className="tabular-nums">Paga em {dataBR(d.data)}</span>
          </div>
        </div>
        {podeRepassar && !descontada && !confirmando && (
          <button type="button" className={secundario} onClick={() => setConfirmando(true)}>Cancelar</button>
        )}
      </div>
      {confirmando && (
        <div className={caixa}>
          <p className="text-[14px] text-[var(--bid-text)]">Cancelar esta despesa de {fmtBRLFull(d.valor)}? O valor volta ao caixa com um estorno e deixa de ser descontado do proprietário.</p>
          {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={primario} disabled={salvando} onClick={cancelar}>{salvando ? 'Salvando…' : 'Cancelar despesa'}</button>
            <button type="button" className={secundario} disabled={salvando} onClick={() => setConfirmando(false)}>Voltar</button>
          </div>
        </div>
      )}
    </div>
  )
}

function PainelDespesa({ contratos, onFechar, onFeito }: { contratos: ContratoDespesa[]; onFechar: () => void; onFeito: (m: string) => void }) {
  const [contrato, setContrato] = useState(contratos.length === 1 ? contratos[0].id : '')
  const [categoria, setCategoria] = useState<CategoriaDespesa | null>(null)
  const [valorTxt, setValorTxt] = useState('')
  const [quando, setQuando] = useState<'Hoje' | 'Ontem' | 'Escolher'>('Hoje')
  const [dataEscolhida, setDataEscolhida] = useState(hojeIso())
  const [descricao, setDescricao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const data = quando === 'Hoje' ? hojeIso() : quando === 'Ontem' ? ontemIso() : dataEscolhida

  async function salvar() {
    const valor = lerValor(valorTxt)
    if (!contrato) { setErro('Escolha a locação.'); return }
    if (!categoria) { setErro('Escolha o tipo da despesa.'); return }
    if (!valor) { setErro('Digite o valor da despesa.'); return }
    setSalvando(true)
    setErro(null)
    const e = await postar('/api/financeiro/despesas', { contrato, categoria, valor, data, ...(descricao.trim() ? { descricao: descricao.trim() } : {}) })
    setSalvando(false)
    if (e) { setErro(e); return }
    onFeito(`Despesa de ${fmtBRLFull(valor)} lançada. Ela é descontada sozinha do repasse ao proprietário.`)
  }

  if (contratos.length === 0) {
    return (
      <div className={caixa}>
        <p className="text-[14px] text-[var(--bid-text)]">Não há locação ativa para lançar despesa do proprietário.</p>
        <button type="button" className={cn(secundario, 'self-start')} onClick={onFechar}>Voltar</button>
      </div>
    )
  }

  return (
    <div className={caixa}>
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Despesa do proprietário paga pela imobiliária</p>
      <select value={contrato} onChange={(e) => setContrato(e.target.value)} aria-label="Locação" className={cn(campo, 'max-w-md')}>
        <option value="">Escolha a locação…</option>
        {contratos.map((c) => (
          <option key={c.id} value={c.id}>{c.proprietario ? `${c.proprietario} · ` : ''}inquilino {c.inquilino}{c.imovel ? ` · ${c.imovel}` : ''}</option>
        ))}
      </select>
      <Escolhas rotulo="Tipo da despesa" opcoes={CATEGORIAS_DESPESA.map((c) => c.rotulo)} marcadas={categoria ? [rotuloDespesa(categoria)] : []}
        onChange={(m) => setCategoria(CATEGORIAS_DESPESA.find((c) => c.rotulo === m[0])?.valor || null)} />
      <input inputMode="decimal" value={valorTxt} onChange={(e) => setValorTxt(e.target.value)} placeholder="Valor pago" aria-label="Valor da despesa" className={cn(campo, 'w-48')} />
      <p className="text-[14px] font-semibold text-[var(--bid-text)]">Quando pagou?</p>
      <Escolhas rotulo="Data da despesa" opcoes={['Hoje', 'Ontem', 'Escolher']} marcadas={[quando]} onChange={(m) => setQuando(m[0] as typeof quando)} />
      {quando === 'Escolher' && (
        <input type="date" value={dataEscolhida} max={hojeIso()} onChange={(e) => setDataEscolhida(e.target.value)} aria-label="Data da despesa" className={cn(campo, 'w-fit')} />
      )}
      <DetalheOpcional valor={descricao} onChange={setDescricao} rotulo="Adicionar detalhe (opcional)" max={200} />
      {erro && <p role="alert" className="text-[13px] text-destructive">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primario} disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Lançar despesa'}</button>
        <button type="button" className={secundario} disabled={salvando} onClick={onFechar}>Voltar</button>
      </div>
    </div>
  )
}
