/**
 * Legenda do post e nome do arquivo da arte. Funções puras, a partir das mesmas regras
 * que desenham a arte (regras/arte.ts): o texto sempre bate com a imagem.
 */
import { categoriaDoTipo } from '@/lib/tipos-imovel'
import {
  destaquesDaArte, ehLocacaoArte, faixaDaArte, localDaArte, nomeDoTipoArte, numerosDaArte, partesTelefone,
  seloFechado, textoDoSelo, tituloDaArte, valorDaArte, type NumeroArte,
} from './arte'
import type { DadosArteImovel, FormatoArte, MarcaArte } from '../tipos'

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

function hashtag(s: string): string {
  return semAcento(s).split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('')
}

function emojiDoTipo(tipo: string): string {
  const cat = categoriaDoTipo(tipo)
  if (cat === 'terreno') return '📐'
  if (cat === 'rural') return '🌳'
  if (cat === 'comercial') return '🏬'
  return /^(apartamento|flat|studio|cobertura|kitnet)/i.test(semAcento(tipo)) ? '🏢' : '🏡'
}

function linhaDoNumero(n: NumeroArte): string {
  switch (n.icone) {
    case 'area': return /^área/i.test(n.rotulo) ? `${n.valor} de ${n.rotulo.toLowerCase()}` : `${n.valor} de área ${n.rotulo.toLowerCase()}`
    case 'vaga': return `${n.valor} ${n.rotulo.toLowerCase()} de garagem`
    case 'moeda': return `${n.valor} por m²`
    default: return `${n.valor} ${n.rotulo.toLowerCase()}${n.sufixo ? ` ${n.sufixo}` : ''}`
  }
}

/** Legenda pronta para colar no post (sem endereço e sem dados do proprietário). */
export function legendaDaArte(d: DadosArteImovel, marca: MarcaArte, seloOpcao: string): string {
  const L: string[] = []
  const local = localDaArte(d)
  const selo = textoDoSelo(seloOpcao)
  const nome = nomeDoTipoArte(d.tipo_imovel)
  if (seloFechado(selo)) {
    L.push(`🎉 ${selo}! ${nome}${local ? ` · ${local}` : ''}`, '')
    L.push('Mais um negócio fechado com segurança e transparência. Obrigado pela confiança!', '')
  } else {
    L.push(`${emojiDoTipo(d.tipo_imovel)} ${faixaDaArte(d)}${local ? ` | ${local}` : ''}`, '')
    if (selo) L.push(`🔥 ${seloOpcao}!`, '')
    L.push(tituloDaArte(d), '')
    for (const n of numerosDaArte(d)) L.push(`✅ ${linhaDoNumero(n)}`)
    for (const x of destaquesDaArte(d)) L.push(`✅ ${x}`)
    L.push('')
    const v = valorDaArte(d)
    L.push(v.numero ? `💰 R$ ${v.numero}${v.mensal ? ' por mês' : ''}` : '💰 Valor sob consulta', '')
    if (d.link) L.push(`🔗 Veja todas as fotos: ${d.link}`, '')
    L.push('Quer visitar ou saber mais? Me chama no WhatsApp que eu te atendo com todo carinho! 😊', '')
  }
  const tel = partesTelefone(marca.telefone)
  if (tel) L.push(`📲 WhatsApp: ${tel.ddd} ${tel.numero}`)
  if (marca.site) L.push(`🌐 ${marca.site}`)
  L.push('', [marca.nome, marca.creci].filter(Boolean).join(' · '), '')
  const cidade = hashtag(d.cidade || '')
  const tags = [
    `#${hashtag(marca.nome)}`,
    cidade && `#${cidade}`,
    cidade && `#Imoveis${cidade}`,
    `#${hashtag(nome)}${ehLocacaoArte(d.tipo_negocio) ? 'ParaAlugar' : 'AVenda'}`,
    '#Imoveis',
    '#CorretorDeImoveis',
  ].filter((t, i, a) => t && t !== '#' && a.indexOf(t) === i)
  L.push(tags.join(' '))
  return L.join('\n')
}

export function nomeDoArquivoArte(d: Pick<DadosArteImovel, 'tipo_imovel' | 'bairro' | 'cidade'>, marca: Pick<MarcaArte, 'nome'>, formato: FormatoArte): string {
  const limpo = (s: string | null | undefined) => semAcento(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return [limpo(marca.nome).split('-')[0], limpo(nomeDoTipoArte(d.tipo_imovel)), limpo(d.bairro) || limpo(d.cidade), formato]
    .filter(Boolean).join('-') + '.jpg'
}
