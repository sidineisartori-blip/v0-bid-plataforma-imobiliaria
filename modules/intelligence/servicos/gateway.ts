/**
 * Gateway unico de IA (Fase 5, Etapa 1 / 0036). Toda chamada a IA do BID passa por aqui:
 *  - so no servidor (a chave ANTHROPIC_API_KEY nunca vai para o navegador);
 *  - desligada sem chave ou com IA_ATIVA=nao (o BID segue no "Copiar prompt");
 *  - confere o limite do mes da imobiliaria (ia_uso_mes) antes de chamar;
 *  - corta dados pessoais do texto (limparDadosPessoais) e recusa se ainda sobrar algum;
 *  - pede resposta em JSON com formato fixo e valida antes de devolver;
 *  - registra quem, quando, caso, modelo, tokens, custo e situacao (ia_registrar), sem o texto (D5).
 * O cliente da IA e injetavel: nos testes entra um cliente falso (sem custo).
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { ZodType } from 'zod'
import { limparDadosPessoais, temDadoPessoal } from '../regras/dados-pessoais'
import { custoUsd, tokensEntrada, type UsoTokens } from '../regras/custo'

export const MODELO_IA = 'claude-opus-5-5'

export type CasoIA = 'anuncio' | 'mensagem' | 'resumo' | 'teste'
export type SituacaoFalha = 'desligada' | 'limite' | 'recusado' | 'erro'
export type ResultadoIA<T> = { situacao: 'ok'; dados: T } | { situacao: SituacaoFalha; mensagem: string }

export interface PedidoIA<T> {
  caso: CasoIA
  /** Instrucoes fixas (sem dados do cliente: ficam iguais entre chamadas e aproveitam o cache). */
  sistema: string
  /** Texto com os dados do caso. Passa pelo corte de dados pessoais. */
  mensagem: string
  /** Nomes a trocar por "o cliente" (cliente, proprietario). */
  nomes?: (string | null | undefined)[]
  /** JSON Schema da resposta (objeto, additionalProperties false). */
  formato: Record<string, unknown>
  /** Validacao da resposta ja convertida. */
  validar: ZodType<T>
  maxTokens?: number
  esforco?: 'low' | 'medium' | 'high'
}

export interface RespostaCliente {
  texto: string | null
  motivoParada: string | null
  modelo: string
  uso: UsoTokens
}

export interface ClienteIA {
  gerar(p: { modelo: string; sistema: string; mensagem: string; formato: Record<string, unknown>; maxTokens: number; esforco: 'low' | 'medium' | 'high' }): Promise<RespostaCliente>
}

type Ambiente = Record<string, string | undefined>

export const MENSAGENS_IA: Record<SituacaoFalha, string> = {
  desligada: 'A IA ainda não está ligada no BID. Use "Copiar prompt" e cole no Claude.',
  limite: 'A imobiliária chegou ao limite de usos de IA deste mês. Use "Copiar prompt" e cole no Claude.',
  recusado: 'A IA não quis gerar este texto. Ajuste o cadastro ou use "Copiar prompt".',
  erro: 'A IA não respondeu agora. Tente de novo em instantes ou use "Copiar prompt".',
}

export function iaAtiva(env: Ambiente = process.env): boolean {
  return !!env.ANTHROPIC_API_KEY && env.IA_ATIVA !== 'nao'
}

export interface UsoMes { usados: number; limite: number; meus: number }

export async function usoDoMes(sb: SupabaseClient): Promise<UsoMes | null> {
  const { data, error } = await sb.rpc('ia_uso_mes')
  const linha = Array.isArray(data) ? data[0] : data
  if (error || !linha) return null
  return { usados: Number(linha.usados) || 0, limite: Number(linha.limite) || 0, meus: Number(linha.meus) || 0 }
}

async function registrar(sb: SupabaseClient, caso: CasoIA, modelo: string, uso: UsoTokens, situacao: 'ok' | 'recusado' | 'erro' | 'limite') {
  const { error } = await sb.rpc('ia_registrar', {
    p_caso: caso,
    p_modelo: modelo.slice(0, 80),
    p_tokens_entrada: tokensEntrada(uso),
    p_tokens_saida: uso.output_tokens ?? 0,
    p_custo_usd: custoUsd(modelo, uso),
    p_situacao: situacao,
  })
  // o registro nao derruba a resposta ao usuario, mas fica no log do servidor
  if (error) console.error('[ia] falha ao registrar uso', caso, situacao, error.message)
}

const falha = <T>(situacao: SituacaoFalha): ResultadoIA<T> => ({ situacao, mensagem: MENSAGENS_IA[situacao] })

export async function gerarComIA<T>(
  sb: SupabaseClient,
  pedido: PedidoIA<T>,
  opcoes: { cliente?: ClienteIA; env?: Ambiente } = {},
): Promise<ResultadoIA<T>> {
  const env = opcoes.env ?? process.env
  if (!iaAtiva(env)) return falha('desligada')

  const uso = await usoDoMes(sb)
  if (!uso) return falha('erro')
  if (uso.usados >= uso.limite) {
    await registrar(sb, pedido.caso, MODELO_IA, {}, 'limite')
    return falha('limite')
  }

  const mensagem = limparDadosPessoais(pedido.mensagem, pedido.nomes ?? [])
  if (temDadoPessoal(mensagem)) {
    // nao deveria acontecer depois do corte; se acontecer, nada sai do BID
    console.error('[ia] dado pessoal restante; chamada bloqueada', pedido.caso)
    return falha('erro')
  }

  let resp: RespostaCliente
  try {
    const cliente = opcoes.cliente ?? (await clienteAnthropic())
    resp = await cliente.gerar({
      modelo: MODELO_IA,
      sistema: pedido.sistema,
      mensagem,
      formato: pedido.formato,
      maxTokens: pedido.maxTokens ?? 8000,
      esforco: pedido.esforco ?? 'medium',
    })
  } catch (e) {
    console.error('[ia] chamada falhou', pedido.caso, e instanceof Error ? e.message : e)
    await registrar(sb, pedido.caso, MODELO_IA, {}, 'erro')
    return falha('erro')
  }

  if (resp.motivoParada === 'refusal') {
    await registrar(sb, pedido.caso, resp.modelo, resp.uso, 'recusado')
    return falha('recusado')
  }
  let dados: T | null = null
  if (resp.texto && resp.motivoParada !== 'max_tokens') {
    try {
      const v = pedido.validar.safeParse(JSON.parse(resp.texto))
      if (v.success) dados = v.data
    } catch {
      dados = null
    }
  }
  if (dados === null) {
    await registrar(sb, pedido.caso, resp.modelo, resp.uso, 'erro')
    return falha('erro')
  }
  await registrar(sb, pedido.caso, resp.modelo, resp.uso, 'ok')
  return { situacao: 'ok', dados }
}

/**
 * Cliente real (SDK oficial). Plano B do servidor ligado ("fallbacks: default"): se o modelo
 * recusar, a Anthropic tenta o modelo recomendado na mesma chamada. Carregado sob demanda para
 * os testes nao dependerem da chave.
 */
export async function clienteAnthropic(): Promise<ClienteIA> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  const api = new Anthropic({ timeout: 55_000, maxRetries: 1 })
  return {
    async gerar(p) {
      const r = await api.beta.messages.create({
        model: p.modelo,
        max_tokens: p.maxTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: p.sistema,
        messages: [{ role: 'user', content: p.mensagem }],
        output_config: { effort: p.esforco, format: { type: 'json_schema', schema: p.formato } },
      })
      const texto = r.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('') || null
      return {
        texto,
        motivoParada: r.stop_reason ?? null,
        modelo: r.model,
        uso: {
          input_tokens: r.usage.input_tokens,
          output_tokens: r.usage.output_tokens,
          cache_read_input_tokens: r.usage.cache_read_input_tokens,
          cache_creation_input_tokens: r.usage.cache_creation_input_tokens,
        },
      }
    },
  }
}
