/**
 * Mensagem de retorno e resumo do atendimento (Fase 5, Etapa 4). O contexto do lead vai sem nome,
 * telefone, e-mail ou documento (o gateway corta; aqui o nome nem entra). A mensagem volta com o
 * marcador {nome}, que o servidor troca pelo primeiro nome do cliente so depois da resposta: o nome
 * nunca sai do BID. O envio e sempre pelo wa.me, com o clique do corretor.
 */
import { z } from 'zod'
import { limparDadosPessoais } from '../regras/dados-pessoais'
import { primeiroNome } from '../regras/hoje'

export const OBJETIVOS = ['Retomar contato', 'Confirmar visita', 'Pedir retorno da visita', 'Enviar imóveis novos', 'Lembrar proposta'] as const
export type Objetivo = (typeof OBJETIVOS)[number]

const GUIA_OBJETIVO: Record<Objetivo, string> = {
  'Retomar contato': 'retomar a conversa com quem está há dias sem contato, perguntando se a busca continua e oferecendo ajuda concreta',
  'Confirmar visita': 'confirmar a próxima visita marcada (dia e hora do contexto) e se o horário continua bom',
  'Pedir retorno da visita': 'perguntar o que achou da última visita e se quer ver outras opções',
  'Enviar imóveis novos': 'avisar que há opções novas no perfil procurado e convidar para ver; não invente imóveis, endereço nem preço',
  'Lembrar proposta': 'lembrar com delicadeza da proposta em aberto e do prazo de validade do contexto, sem pressionar',
}

export const MARCADOR_NOME = '{nome}'

export const SISTEMA_MENSAGEM = `Você ajuda corretores de imóveis no Brasil a escrever mensagens de WhatsApp para os clientes.
Escreve em português do Brasil, em tom humano, cordial e direto, como o próprio corretor escreveria.

Regras:
- Comece exatamente com "Olá, {nome}!" — o marcador {nome} será trocado pelo nome do cliente. Não escreva nenhum outro nome.
- No contexto, "o cliente" é a pessoa para quem a mensagem vai: fale com ela por "você".
- Até 70 palavras, no máximo 2 emojis, sem assinatura, sem telefone, sem link.
- Use só fatos do contexto (datas, valores, imóveis). Se faltar um dado, não invente: escreva de forma geral.
- Trechos como [telefone], [e-mail], [documento] ou [endereço] foram removidos de propósito: ignore-os.
- Não prometa aprovação de financiamento, desconto ou valorização.`

export const SISTEMA_RESUMO = `Você ajuda corretores de imóveis no Brasil a se situar num atendimento.
Recebe o histórico de um lead e devolve, em português do Brasil:
- resumo: de 2 a 5 frases curtas sobre o que o cliente procura, o que já aconteceu (contatos, imóveis enviados, visitas, propostas) e como está agora;
- proximo_passo: uma frase com a ação mais útil para o corretor agora.

Regras:
- Use só o que está no histórico; se algo não aparece, não deduza.
- Refira-se à pessoa como "o cliente". Não escreva nomes, telefones nem endereços.
- Trechos como [telefone], [e-mail], [documento] ou [endereço] foram removidos de propósito: ignore-os.`

export interface ContextoLead {
  tipo_negocio: string | null
  tipo_imovel: string | null
  cidade: string | null
  bairros: string[]
  valor_min: number | null
  valor_max: number | null
  quartos: number | null
  etapa: string | null
  perdido: boolean
  criado_em: string
  historico: { quando: string; texto: string }[]
  visitas: { quando: string; status: string; imovel: string | null; interesse: number | null; feedback: string | null }[]
  propostas: { valor: number | null; status: string; validade: string | null; imovel: string | null }[]
}

const reais = (v: number | null) => (v == null ? null : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(v)))
const dataBR = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' })
const dataHoraBR = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const diaBR = (dia: string) => dia.split('-').reverse().join('/')

/** Contexto do lead em texto (sem nome nem contato). O gateway ainda passa o corte por cima. */
export function contextoTexto(c: ContextoLead, agora: Date = new Date()): string {
  const faixa = [reais(c.valor_min), reais(c.valor_max)].filter(Boolean).join(' a ')
  const linhas: (string | null)[] = [
    `HOJE: ${dataBR(agora.toISOString())}`,
    'O QUE O CLIENTE PROCURA',
    `${c.tipo_negocio || 'Negócio não informado'} de ${c.tipo_imovel || 'imóvel'} em ${c.cidade || 'cidade não informada'}${c.bairros.length ? ` (bairros: ${c.bairros.join(', ')})` : ''}`,
    faixa ? `Faixa de valor: ${faixa}` : null,
    c.quartos ? `Quartos: ${c.quartos}` : null,
    `Etapa no funil: ${c.perdido ? 'perdido' : c.etapa || 'novo'} · lead desde ${dataBR(c.criado_em)}`,
    '',
    'HISTÓRICO (mais recente primeiro)',
    ...(c.historico.length ? c.historico.slice(0, 25).map((h) => `- ${dataBR(h.quando)}: ${h.texto}`) : ['- nenhum registro']),
  ]
  if (c.visitas.length) {
    linhas.push('', 'VISITAS')
    for (const v of c.visitas.slice(0, 10)) {
      linhas.push(`- ${dataHoraBR(v.quando)}: ${v.imovel || 'imóvel'} (${v.status}${v.interesse ? `, interesse ${v.interesse} de 5` : ''})${v.feedback ? ` — retorno: ${v.feedback.slice(0, 300)}` : ''}`)
    }
  }
  if (c.propostas.length) {
    linhas.push('', 'PROPOSTAS')
    for (const p of c.propostas.slice(0, 10)) {
      linhas.push(`- ${reais(p.valor) || 'valor não informado'} por ${p.imovel || 'imóvel'} (${p.status}${p.validade ? `, válida até ${diaBR(p.validade)}` : ''})`)
    }
  }
  return linhas.filter((l) => l !== null).join('\n')
}

export function mensagemPedido(c: ContextoLead, objetivo: Objetivo, agora: Date = new Date()): string {
  return `${contextoTexto(c, agora)}\n\nOBJETIVO DA MENSAGEM: ${objetivo} — ${GUIA_OBJETIVO[objetivo]}.`
}

export function resumoPedido(c: ContextoLead, agora: Date = new Date()): string {
  return contextoTexto(c, agora)
}

/** Prompt inteiro para o "Copiar prompt" (ja sem dados pessoais). */
export function promptCopiar(tipo: 'mensagem' | 'resumo', c: ContextoLead, nomes: string[], objetivo: Objetivo = 'Retomar contato', agora: Date = new Date()): string {
  const sistema = tipo === 'mensagem' ? SISTEMA_MENSAGEM : SISTEMA_RESUMO
  const dados = limparDadosPessoais(tipo === 'mensagem' ? mensagemPedido(c, objetivo, agora) : resumoPedido(c, agora), nomes)
  return `${sistema}\n\n${dados}`
}

/** Troca o marcador pelo primeiro nome; garante a saudacao se a IA esqueceu. */
export function personalizar(texto: string, nomeCompleto: string | null | undefined): string {
  const nome = primeiroNome(nomeCompleto, '')
  let t = texto.trim()
  if (!t.includes(MARCADOR_NOME)) t = `Olá, ${MARCADOR_NOME}! ${t}`
  t = t.split(MARCADOR_NOME).join(nome)
  // sem nome cadastrado: "Olá, !" vira "Olá!"
  return t.replace(/Olá,\s*!/g, 'Olá!').replace(/\s+([,!?.])/g, '$1')
}

export const FORMATO_MENSAGEM = {
  type: 'object',
  properties: { mensagem: { type: 'string', description: 'Mensagem de WhatsApp começando com "Olá, {nome}!"' } },
  required: ['mensagem'],
  additionalProperties: false,
} as const
export const MensagemIA = z.object({ mensagem: z.string().trim().min(10).max(1200) })

export const FORMATO_RESUMO = {
  type: 'object',
  properties: {
    resumo: { type: 'string', description: '2 a 5 frases sobre o atendimento' },
    proximo_passo: { type: 'string', description: 'Uma frase com a próxima ação do corretor' },
  },
  required: ['resumo', 'proximo_passo'],
  additionalProperties: false,
} as const
export const ResumoIA = z.object({ resumo: z.string().trim().min(10).max(2000), proximo_passo: z.string().trim().min(5).max(500) })
