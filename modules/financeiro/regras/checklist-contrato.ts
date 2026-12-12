/**
 * Checklist do contrato de locação e pendências da ficha (benchmark Superlógica, P1; 0041).
 * Itens fixos, cada um com responsável já definido: o corretor só marca. Puro e testado.
 */
import { calcReajuste, diaSP, diasEntre } from '@/lib/vencimento'
import { situacaoVigencia } from './contrato-cadastro'

export type FaseChecklist = 'entrada' | 'saida'
export type Responsavel = 'inquilino' | 'proprietario' | 'imobiliaria'

export interface ItemChecklist { chave: string; rotulo: string; responsavel: Responsavel }

export const CHECKLIST_ENTRADA: readonly ItemChecklist[] = [
  { chave: 'contrato_assinado_inquilino', rotulo: 'Contrato assinado pelo inquilino', responsavel: 'inquilino' },
  { chave: 'contrato_assinado_proprietario', rotulo: 'Contrato assinado pelo proprietário', responsavel: 'proprietario' },
  { chave: 'documentos_inquilino', rotulo: 'Documentos do inquilino (RG, CPF, renda)', responsavel: 'inquilino' },
  { chave: 'garantia_entregue', rotulo: 'Garantia entregue', responsavel: 'inquilino' },
  { chave: 'seguro_incendio', rotulo: 'Seguro incêndio contratado', responsavel: 'inquilino' },
  { chave: 'vistoria_entrada', rotulo: 'Vistoria de entrada assinada', responsavel: 'imobiliaria' },
  { chave: 'entrega_chaves', rotulo: 'Chaves entregues', responsavel: 'imobiliaria' },
  { chave: 'contas_no_nome', rotulo: 'Água e luz no nome do inquilino', responsavel: 'inquilino' },
  { chave: 'iptu_condominio', rotulo: 'IPTU e condomínio combinados', responsavel: 'imobiliaria' },
  { chave: 'anuncio_pausado', rotulo: 'Anúncio do imóvel pausado', responsavel: 'imobiliaria' },
]

export const CHECKLIST_SAIDA: readonly ItemChecklist[] = [
  { chave: 'aviso_desocupacao', rotulo: 'Aviso de desocupação recebido', responsavel: 'inquilino' },
  { chave: 'vistoria_saida', rotulo: 'Vistoria de saída feita', responsavel: 'imobiliaria' },
  { chave: 'reparos_feitos', rotulo: 'Reparos da vistoria resolvidos', responsavel: 'inquilino' },
  { chave: 'contas_quitadas', rotulo: 'Água, luz e gás quitados', responsavel: 'inquilino' },
  { chave: 'debitos_quitados', rotulo: 'Aluguel, IPTU e condomínio quitados', responsavel: 'inquilino' },
  { chave: 'chaves_devolvidas', rotulo: 'Chaves devolvidas', responsavel: 'inquilino' },
  { chave: 'garantia_liberada', rotulo: 'Garantia liberada', responsavel: 'imobiliaria' },
  { chave: 'proprietario_avisado', rotulo: 'Proprietário avisado da entrega', responsavel: 'imobiliaria' },
  { chave: 'anuncio_reativado', rotulo: 'Imóvel de volta aos anúncios', responsavel: 'imobiliaria' },
]

export const ROTULO_RESPONSAVEL: Record<Responsavel, string> = {
  inquilino: 'Inquilino', proprietario: 'Proprietário', imobiliaria: 'Imobiliária',
}

export const itensDaFase = (f: FaseChecklist) => (f === 'entrada' ? CHECKLIST_ENTRADA : CHECKLIST_SAIDA)

export function ehItemDaFase(fase: unknown, item: unknown): fase is FaseChecklist {
  return (fase === 'entrada' || fase === 'saida') && typeof item === 'string' && itensDaFase(fase).some((i) => i.chave === item)
}

/** Quantos itens válidos da fase estão marcados (ignora chaves que saíram da lista). */
export function feitosNaFase(marcados: readonly { fase: string; item: string }[], fase: FaseChecklist): number {
  const validos = new Set(itensDaFase(fase).map((i) => i.chave))
  return new Set(marcados.filter((m) => m.fase === fase && validos.has(m.item)).map((m) => m.item)).size
}

/** Janela para cobrar o checklist de entrada (contratos antigos importados não viram pendência). */
export const DIAS_CHECKLIST_ENTRADA = 90
/** Avisar fim de contrato com esta antecedência. */
export const DIAS_AVISO_FIM = 60

export interface ContratoPendencia {
  tipo: string
  status: string
  garantia: string | null
  data_inicio: string | null
  data_fim: string | null
  indice_reajuste: string | null
  garantia_fim?: string | null
  seguro_fim?: string | null
  seguro_responsavel?: string | null
}

export type AcaoPendencia = 'cobrancas' | 'reajuste' | 'editar' | 'checklist_entrada' | 'checklist_saida'

export interface Pendencia {
  chave: 'cobranca_atrasada' | 'reajuste' | 'fim_contrato' | 'sem_garantia' | 'garantia_vencendo' | 'seguro_vencendo' | 'checklist_entrada' | 'checklist_saida'
  texto: string
  acao: AcaoPendencia
  rotuloAcao: string
  critica: boolean
}

const dataBR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/**
 * Pendências de uma locação, na ordem em que aparecem. Cada uma traz o botão que resolve.
 * Venda e contrato que não está ativo (exceto o checklist de saída do encerrado) não têm pendência.
 */
export function pendenciasContrato(
  c: ContratoPendencia,
  extra: { atrasadas?: number; reajusteAplicado?: boolean; entradaFeitos?: number; saidaFeitos?: number } = {},
  agora: Date = new Date(),
): Pendencia[] {
  if (c.tipo !== 'locacao') return []
  const hoje = diaSP(agora)
  const out: Pendencia[] = []
  const faltaSaida = CHECKLIST_SAIDA.length - (extra.saidaFeitos ?? 0)

  if (c.status === 'encerrado') {
    if (faltaSaida > 0) {
      out.push({ chave: 'checklist_saida', texto: `Checklist de saída: faltam ${plural(faltaSaida, 'item', 'itens')}`, acao: 'checklist_saida', rotuloAcao: 'Abrir checklist', critica: false })
    }
    return out
  }
  if (c.status !== 'ativo') return out

  const atrasadas = extra.atrasadas ?? 0
  if (atrasadas > 0) {
    out.push({ chave: 'cobranca_atrasada', texto: `${plural(atrasadas, 'cobrança atrasada', 'cobranças atrasadas')}`, acao: 'cobrancas', rotuloAcao: 'Ver cobranças', critica: true })
  }

  const reaj = calcReajuste(c.data_inicio, c.indice_reajuste, agora)
  // Contrato com menos de um ano não reajusta (o aniversário é o do primeiro ano).
  const completaAno = c.data_inicio ? diasEntre(c.data_inicio.slice(0, 10), hoje) + reaj.diasParaAniversario >= 365 : false
  if (reaj.precisaReajuste && completaAno && !extra.reajusteAplicado) {
    out.push({ chave: 'reajuste', texto: reaj.label, acao: 'reajuste', rotuloAcao: 'Ver reajuste', critica: reaj.diasParaAniversario <= 7 })
  }

  if (c.data_fim) {
    const dias = diasEntre(hoje, c.data_fim.slice(0, 10))
    if (dias < 0) {
      out.push({ chave: 'fim_contrato', texto: `Contrato terminou em ${dataBR(c.data_fim)}`, acao: 'editar', rotuloAcao: 'Renovar ou encerrar', critica: true })
    } else if (dias <= DIAS_AVISO_FIM) {
      out.push({ chave: 'fim_contrato', texto: dias === 0 ? 'Contrato termina hoje' : `Contrato termina em ${plural(dias, 'dia', 'dias')}`, acao: 'editar', rotuloAcao: 'Renovar', critica: dias <= 15 })
    }
    if (dias <= 30 && faltaSaida > 0) {
      out.push({ chave: 'checklist_saida', texto: `Checklist de saída: faltam ${plural(faltaSaida, 'item', 'itens')}`, acao: 'checklist_saida', rotuloAcao: 'Abrir checklist', critica: false })
    }
  }

  if (!c.garantia) {
    out.push({ chave: 'sem_garantia', texto: 'Sem garantia registrada', acao: 'editar', rotuloAcao: 'Registrar garantia', critica: false })
  } else {
    const g = situacaoVigencia(c.garantia_fim, agora)
    if (g) out.push({ chave: 'garantia_vencendo', texto: `Garantia ${g.texto}`, acao: 'editar', rotuloAcao: 'Atualizar garantia', critica: g.dias <= 15 })
  }
  if (c.seguro_responsavel && c.seguro_responsavel !== 'sem_seguro') {
    const sg = situacaoVigencia(c.seguro_fim, agora)
    if (sg) out.push({ chave: 'seguro_vencendo', texto: `Seguro incêndio ${sg.texto}`, acao: 'editar', rotuloAcao: 'Atualizar seguro', critica: sg.dias <= 15 })
  }

  const faltaEntrada = CHECKLIST_ENTRADA.length - (extra.entradaFeitos ?? 0)
  const recente = !c.data_inicio || diasEntre(c.data_inicio.slice(0, 10), hoje) <= DIAS_CHECKLIST_ENTRADA
  if (faltaEntrada > 0 && recente) {
    out.push({ chave: 'checklist_entrada', texto: `Checklist de entrada: faltam ${plural(faltaEntrada, 'item', 'itens')}`, acao: 'checklist_entrada', rotuloAcao: 'Abrir checklist', critica: false })
  }
  return out
}
