import { createHash } from 'crypto'

/**
 * Autorizacao de Venda (PRD 3.2). Obrigatorio: endereco completo, matricula,
 * valor, percentual de honorarios e prazo de validade, alem do proprietario.
 * O texto e congelado ao enviar o link; o aceite registra nome, data, IP e
 * o SHA-256 do texto + aceite (assinatura eletronica simples, Lei 14.063/2020).
 */

export interface ImovelAutorizacao {
  tipo_negocio: string | null
  tipo_imovel: string | null
  logradouro: string | null
  numero: string | null
  complemento: string | null
  endereco: string | null
  bairro: string | null
  cidade: string | null
  estado: string | null
  cep: string | null
  prop_matricula: string | null
  cartorio_registro: string | null
  valor: number | null
  valor_aluguel: number | null
  percentual_comissao: string | null
  validade_autorizacao: string | null
  exclusividade: string | null
  formas_pagamento: string[] | null
  prop_nome: string | null
  prop_cpf_cnpj: string | null
  area_total: number | null
  quartos: number | null
  banheiros: number | null
  vagas: number | null
}

export function enderecoCompleto(im: ImovelAutorizacao): string {
  const rua = im.logradouro
    ? [im.logradouro, im.numero || 's/n', im.complemento].filter(Boolean).join(', ')
    : im.endereco || ''
  return [rua, im.bairro, im.cidade && `${im.cidade}${im.estado ? `/${im.estado}` : ''}`, im.cep && `CEP ${im.cep}`]
    .filter(Boolean).join(' — ')
}

/** Campos obrigatorios que faltam para emitir a autorizacao. */
export function camposFaltando(im: ImovelAutorizacao): string[] {
  const f: string[] = []
  if (!im.prop_nome?.trim()) f.push('nome do proprietário')
  if (!(im.logradouro?.trim() || im.endereco?.trim()) || !im.cidade?.trim()) f.push('endereço completo')
  if (!im.prop_matricula?.trim()) f.push('matrícula do imóvel')
  if (!(Number(im.valor) > 0 || Number(im.valor_aluguel) > 0)) f.push('valor')
  if (!im.percentual_comissao?.trim()) f.push('percentual de honorários')
  if (!im.validade_autorizacao?.trim()) f.push('prazo de validade')
  return f
}

export function diasValidade(v: string | null): number {
  const n = parseInt(String(v || '').replace(/\D/g, ''), 10)
  return Number.isFinite(n) && n > 0 ? n : 90
}

const brl = (n: number | null) => `R$ ${Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
const dataBR = (d: Date) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' })

export function gerarTextoAutorizacao(
  im: ImovelAutorizacao,
  corretor: { nome: string; creci: string | null },
  emitidaEm: Date
): string {
  const locacao = /loca/i.test(im.tipo_negocio || '')
  const valor = locacao && im.valor_aluguel ? im.valor_aluguel : im.valor
  const vence = new Date(emitidaEm.getTime() + diasValidade(im.validade_autorizacao) * 86400000)
  const negocio = locacao ? 'LOCAÇÃO' : 'VENDA'

  return `AUTORIZAÇÃO DE ${negocio} DE IMÓVEL — B.I.D. Balcão Imobiliário Digital

1. PARTES
Proprietário(a): ${im.prop_nome}${im.prop_cpf_cnpj ? `, CPF/CNPJ ${im.prop_cpf_cnpj}` : ''}.
Corretor(a) autorizado(a): ${corretor.nome}${corretor.creci ? `, CRECI ${corretor.creci}` : ''}.

2. IMÓVEL
Tipo: ${im.tipo_imovel || '—'}
Endereço completo: ${enderecoCompleto(im)}
Matrícula: ${im.prop_matricula}${im.cartorio_registro ? ` — ${im.cartorio_registro}` : ''}
${[im.area_total ? `Área: ${im.area_total} m²` : '', im.quartos ? `${im.quartos} quarto(s)` : '', im.banheiros ? `${im.banheiros} banheiro(s)` : '', im.vagas ? `${im.vagas} vaga(s)` : ''].filter(Boolean).join(' · ')}

3. CONDIÇÕES
Valor de ${locacao ? 'locação' : 'venda'}: ${brl(valor)}
Honorários do corretor: ${im.percentual_comissao}${locacao ? '' : ' sobre o valor da venda'}, devidos na concretização do negócio.
${im.formas_pagamento?.length ? `Formas de pagamento aceitas: ${im.formas_pagamento.join(', ')}.` : ''}

4. PRAZO
Validade: de ${dataBR(emitidaEm)} até ${dataBR(vence)} (${diasValidade(im.validade_autorizacao)} dias).
Exclusividade: ${im.exclusividade || 'não exclusiva'}.

5. DECLARAÇÕES
O(A) proprietário(a) declara ser legítimo(a) proprietário(a) ou representante com poderes sobre o imóvel acima,
autoriza o(a) corretor(a) a divulgá-lo — inclusive na plataforma B.I.D., portais e redes sociais — e a intermediar
a ${locacao ? 'locação' : 'venda'} nas condições acima, nos termos dos arts. 722 a 729 do Código Civil.
Os dados pessoais do proprietário só serão compartilhados com outro corretor após aceite mútuo na plataforma.`
}

export function hashAceite(texto: string, nome: string, quando: string): string {
  return createHash('sha256').update(`${texto}\n---\nAUTORIZADO POR: ${nome}\nEM: ${quando}`, 'utf8').digest('hex')
}
