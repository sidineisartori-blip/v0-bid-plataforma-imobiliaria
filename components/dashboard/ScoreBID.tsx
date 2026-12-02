// Score BID do proprio corretor (PRD 6): Score = A*0,50 + V*0,25 + Q*0,25
interface DadosScore {
  score?: number | null
  score_a?: number | null
  score_v?: number | null
  score_q?: number | null
  strikes?: number | null
  leads_bloqueados_ate?: string | null
  score_calculado_em?: string | null
}

const COMPONENTES = [
  { k: 'score_a', nome: 'Aproveitamento', peso: '50%', dica: 'Negócios fechados ÷ matches aceitos (conta a partir de 5 matches).' },
  { k: 'score_v', nome: 'Volume', peso: '25%', dica: 'Imóveis e pedidos ativos + leads da sua página, comparado ao maior da cidade.' },
  { k: 'score_q', nome: 'Qualidade', peso: '25%', dica: 'Nota de 1 a 5 dos seus clientes após o fechamento.' },
] as const

export default function ScoreBID({ dados }: { dados: DadosScore }) {
  const score = Math.round(Number(dados.score ?? 50))
  const bloqueado = !!dados.leads_bloqueados_ate && new Date(dados.leads_bloqueados_ate) > new Date()
  const strikes = dados.strikes || 0

  const faixa = score >= 80 ? { t: 'Excelente', c: '#15803D' } : score >= 60 ? { t: 'Bom', c: '#1D4ED8' } : score >= 40 ? { t: 'Regular', c: '#B45309' } : { t: 'Baixo', c: '#DC2626' }

  return (
    <section aria-label="Score BID" className="rounded-xl border border-[var(--bid-border)] bg-[var(--bid-surface)] shadow-[var(--bid-shadow-sm)]">
      <div className="flex items-start justify-between gap-3 border-b border-[var(--bid-border)] px-5 py-4">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--bid-text)]">Seu Score BID</h2>
          <p className="mt-0.5 text-[13px] text-[var(--bid-muted)]">Define a prioridade na distribuição de leads</p>
        </div>
        <p className="text-[12px] text-[var(--bid-muted)]">
          {dados.score_calculado_em ? `Atualizado em ${new Date(dados.score_calculado_em).toLocaleDateString('pt-BR')}` : 'Calculado diariamente'}
        </p>
      </div>
      <div className="grid items-center gap-6 p-5 sm:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-4 sm:flex-col sm:items-start sm:gap-1">
          <p className="text-[48px] font-bold leading-none tracking-tight tabular-nums" style={{ color: bloqueado ? '#DC2626' : faixa.c }}>{score}</p>
          <span className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ring-inset" style={{ color: bloqueado ? '#DC2626' : faixa.c, background: '#F8FAFC' }}>
            {bloqueado ? 'Leads suspensos' : faixa.t}
          </span>
        </div>
        <div className="grid gap-3">
          {COMPONENTES.map((c) => {
            const v = Math.round(Number(dados[c.k] ?? 50))
            return (
              <div key={c.k} title={c.dica}>
                <div className="flex justify-between text-[13px]">
                  <span className="font-medium text-[var(--bid-text)]">{c.nome} <span className="font-normal text-[var(--bid-muted)]">· peso {c.peso}</span></span>
                  <span className="font-semibold tabular-nums text-[var(--bid-text)]">{v}</span>
                </div>
                <div aria-hidden className="mt-1.5 h-2 rounded-full bg-[var(--bid-surface-3)]">
                  <div className="h-full rounded-full bg-[var(--bid-primary)]" style={{ width: `${v}%` }} />
                </div>
                <p className="mt-1 text-[12px] text-[var(--bid-muted)]">{c.dica}</p>
              </div>
            )
          })}
          {(strikes > 0 || bloqueado) && (
            <p role="alert" className="rounded-lg bg-[var(--bid-danger-soft)] px-3 py-2 text-[13px] text-[var(--bid-danger)]">
              {bloqueado
                ? `Leads orgânicos suspensos até ${new Date(dados.leads_bloqueados_ate!).toLocaleDateString('pt-BR')} (2ª falha).`
                : '1 falha registrada: score reduzido em 30%. Mantenha o inventário atualizado: uma nova falha suspende os leads por 30 dias.'}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
