/**
 * Textos do anuncio (Fase 5, Etapa 2). Texto fixo (SISTEMA_ANUNCIO) separado dos dados do imovel
 * para aproveitar o cache da IA. Os dados vao so com caracteristicas, bairro e cidade (D4): nunca
 * endereco, dados do proprietario ou do corretor. O texto livre do corretor (descricao) passa pelo
 * corte de dados pessoais no gateway; aqui o endereco do proprio imovel tambem sai da descricao.
 */
import { z } from 'zod'
import { limparDadosPessoais } from '../regras/dados-pessoais'

export const TONS = ['Neutro', 'Família', 'Investidor', 'Primeiro imóvel', 'Alto padrão'] as const
export const TAMANHOS = ['Curto', 'Médio'] as const
export type Tom = (typeof TONS)[number]
export type Tamanho = (typeof TAMANHOS)[number]

const GUIA_TOM: Record<Tom, string> = {
  Neutro: 'tom equilibrado, para qualquer comprador',
  Família: 'pensado para famílias: rotina, espaço, segurança, escola e lazer por perto quando os dados permitirem',
  Investidor: 'pensado para investidor: números, potencial de valorização ou renda, sem prometer retorno',
  'Primeiro imóvel': 'pensado para quem compra o primeiro imóvel: acolhedor, simples, sem jargão',
  'Alto padrão': 'pensado para alto padrão: sóbrio, elegante, sem exageros nem superlativos vazios',
}

const LIMITES: Record<Tamanho, { instagram: number; portal: number; whatsapp: number }> = {
  Curto: { instagram: 70, portal: 100, whatsapp: 35 },
  Médio: { instagram: 150, portal: 200, whatsapp: 60 },
}

export const SISTEMA_ANUNCIO = `Você é redator de anúncios imobiliários no Brasil, com linguagem humana e sem clichês.
Escreve em português do Brasil, para o corretor revisar e publicar.

Você recebe as características de um imóvel, o tom e o tamanho pedidos. Gera três textos:
1. instagram: legenda de post. Abre com uma frase que prenda a atenção, evoca o estilo de vida, até 5 emojis, termina com um convite criativo e hashtags relevantes da cidade e do tipo de imóvel.
2. portal: descrição para portal imobiliário. Profissional e humana, destaca o que o imóvel tem de próprio e situa o bairro, termina com um convite direto.
3. whatsapp: mensagem curta, pessoal, como quem conta para um conhecido, sem formatação.

Regras:
- Use só os dados recebidos. Não invente metragem, vagas, condomínio, acabamento, vista, distâncias, nomes de escolas ou comércios. Se um dado não veio, não fale dele.
- Nunca inclua telefone, e-mail, endereço com rua e número, nome de pessoa ou do corretor. Trechos marcados como [telefone], [e-mail], [documento], [endereço] ou "o cliente" foram removidos de propósito: ignore-os.
- Não use: "oportunidade imperdível", "venha realizar seu sonho", "localização privilegiada", "imóvel dos sonhos", "não perca essa chance", "acabamento de qualidade", "amplos ambientes".
- Não prometa valorização, retorno ou financiamento aprovado.
- Respeite os limites de palavras de cada texto.`

export interface ImovelAnuncio {
  titulo: string | null
  tipo_negocio: string | null
  tipo_imovel: string | null
  bairro: string | null
  cidade: string | null
  valor: number | null
  quartos: number | null
  banheiros: number | null
  vagas: number | null
  area_total: number | null
  aceita_animal: boolean | null
  tem_quintal: boolean | null
  piscina: boolean | null
  mobiliado: boolean | null
  lancamento: boolean | null
  descricao: string | null
  // so para o corte; nunca vao no texto
  logradouro?: string | null
  numero?: string | null
  prop_nome?: string | null
  prop_conjuge_nome?: string | null
}

const reais = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v)

function escapar(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Tira da descricao o endereco do proprio imovel (rua e numero). */
export function tirarEndereco(texto: string, logradouro?: string | null, numero?: string | null): string {
  let t = texto
  const rua = (logradouro || '').trim()
  if (rua.length >= 4) {
    const num = (numero || '').trim()
    if (num) t = t.replace(new RegExp(`${escapar(rua)}[,\\s]*(?:n[º°o.]?\\s*)?${escapar(num)}`, 'giu'), '[endereço]')
    t = t.replace(new RegExp(escapar(rua), 'giu'), '[endereço]')
  }
  return t
}

export function nomesDoImovel(i: ImovelAnuncio): string[] {
  return [i.prop_nome, i.prop_conjuge_nome].filter((n): n is string => !!n && n.trim().length >= 2)
}

/** Dados do imovel para a IA (sem dado pessoal). O gateway ainda passa o corte por cima. */
export function mensagemAnuncio(i: ImovelAnuncio, tom: Tom, tamanho: Tamanho): string {
  const lim = LIMITES[tamanho]
  const negocio = (i.tipo_negocio || '').toLowerCase().startsWith('loca') ? 'Locação' : 'Venda'
  const extras = [
    i.aceita_animal && 'aceita pet',
    i.tem_quintal && 'tem quintal',
    i.piscina && 'tem piscina',
    i.mobiliado && 'mobiliado',
    i.lancamento && 'lançamento',
  ].filter(Boolean)
  const linhas = [
    `Negócio: ${negocio}`,
    `Tipo: ${i.tipo_imovel || 'Imóvel'}`,
    `Local: ${[i.bairro, i.cidade].filter(Boolean).join(', ') || 'não informado'}`,
    i.valor ? `${negocio === 'Locação' ? 'Aluguel' : 'Valor'}: ${reais(Number(i.valor))}` : null,
    i.quartos ? `Quartos: ${i.quartos}` : null,
    i.banheiros ? `Banheiros: ${i.banheiros}` : null,
    i.vagas ? `Vagas: ${i.vagas}` : null,
    i.area_total ? `Área: ${Number(i.area_total)} m²` : null,
    extras.length ? `Destaques: ${extras.join(', ')}` : null,
    i.titulo ? `Título do cadastro: ${i.titulo}` : null,
  ].filter(Boolean)
  const descricao = (i.descricao || '').trim()
  const anotacao = descricao ? tirarEndereco(descricao, i.logradouro, i.numero).slice(0, 1500) : ''
  return [
    'DADOS DO IMÓVEL',
    ...linhas,
    anotacao ? `Anotações do corretor: ${anotacao}` : null,
    '',
    `TOM: ${tom} (${GUIA_TOM[tom]})`,
    `TAMANHO: ${tamanho} — instagram até ${lim.instagram} palavras, portal até ${lim.portal}, whatsapp até ${lim.whatsapp}.`,
  ].filter((l) => l !== null).join('\n')
}

/** Prompt inteiro para o "Copiar prompt" (mesmo conteudo, ja sem dados pessoais). */
export function promptAnuncio(i: ImovelAnuncio, tom: Tom, tamanho: Tamanho): string {
  const dados = limparDadosPessoais(mensagemAnuncio(i, tom, tamanho), nomesDoImovel(i))
  return `${SISTEMA_ANUNCIO}\n\n${dados}\n\nResponda com os três textos, cada um com o título INSTAGRAM, PORTAL e WHATSAPP.`
}

export const FORMATO_ANUNCIO = {
  type: 'object',
  properties: {
    instagram: { type: 'string', description: 'Legenda do post com emojis e hashtags' },
    portal: { type: 'string', description: 'Descrição para portal imobiliário' },
    whatsapp: { type: 'string', description: 'Mensagem curta para WhatsApp' },
  },
  required: ['instagram', 'portal', 'whatsapp'],
  additionalProperties: false,
} as const

export const TextosAnuncio = z.object({
  instagram: z.string().trim().min(10).max(3000),
  portal: z.string().trim().min(10).max(4000),
  whatsapp: z.string().trim().min(5).max(1500),
})
export type TextosAnuncio = z.infer<typeof TextosAnuncio>
