'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'

export interface Mensagem {
  id: string
  negociacao_id: string | null
  parceria_id: string | null
  remetente_id: string
  conteudo: string
  fixada: boolean
  lida: boolean
  lida_em: string | null
  created_at: string
  remetente?: {
    id: string
    full_name: string
    avatar_url: string | null
  }
}

// Cada corretor tem sua propria linha em negociacoes, entao a conversa e
// identificada pela parceria (chave oficial desde a 0021, compartilhada pelos
// dois lados). Sem parceria, cai para a negociacao. O banco preenche
// parceria_id pela negociacao e so aceita o proprio usuario como remetente.
export function useChat(negociacaoId: string | null, corretorId: string, parceriaId?: string | null) {
  const chave: [string, string] | null = parceriaId
    ? ['parceria_id', parceriaId]
    : negociacaoId ? ['negociacao_id', negociacaoId] : null
  const [mensagens, setMensagens] = useState<Mensagem[]>([])
  // RSK-40: o envio e otimista; se o banco recusar, a mensagem sai da tela e o aviso aparece
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const supabase = createClient()
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [mensagens])

  useEffect(() => {
    if (!negociacaoId || !chave) return
    const [campo, valor] = chave
    setLoading(true)
    setMensagens([])

    const load = async () => {
      const { data } = await supabase
        .from('mensagens')
        .select('*, remetente:corretores(id, full_name, avatar_url)')
        .eq(campo, valor)
        .order('created_at', { ascending: true })

      setMensagens((data as Mensagem[]) || [])
      setLoading(false)

      await supabase
        .from('mensagens')
        .update({ lida: true, lida_em: new Date().toISOString() })
        .eq(campo, valor)
        .neq('remetente_id', corretorId)
        .eq('lida', false)
    }

    load()

    const channel = supabase
      .channel('chat:' + valor)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mensagens',
          filter: `${campo}=eq.${valor}`,
        },
        (payload) => {
          setMensagens((prev) => {
            // evitar duplicata do optimistic update
            const existe = prev.some((m) => m.id === payload.new.id)
            if (existe) return prev
            const isTempOptimistic = prev.some(
              (m) =>
                m.id.startsWith('temp-') &&
                m.remetente_id === payload.new.remetente_id &&
                m.conteudo === payload.new.conteudo
            )
            if (isTempOptimistic) {
              return prev.map((m) =>
                m.id.startsWith('temp-') &&
                m.remetente_id === payload.new.remetente_id &&
                m.conteudo === payload.new.conteudo
                  ? (payload.new as Mensagem)
                  : m
              )
            }
            return [...prev, payload.new as Mensagem]
          })
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [negociacaoId, corretorId, parceriaId])

  const enviar = useCallback(
    async (conteudo: string, parceriaId: string) => {
      if (!negociacaoId || !conteudo.trim()) return

      const tempId = 'temp-' + Date.now()
      const msg: Mensagem = {
        id: tempId,
        negociacao_id: negociacaoId,
        parceria_id: parceriaId,
        remetente_id: corretorId,
        conteudo: conteudo.trim(),
        fixada: false,
        lida: false,
        lida_em: null,
        created_at: new Date().toISOString(),
      }

      setErroEnvio(null)
      setMensagens((prev) => [...prev, msg])

      const { error } = await supabase.from('mensagens').insert({
        negociacao_id: negociacaoId,
        parceria_id: parceriaId,
        remetente_id: corretorId,
        conteudo: conteudo.trim(),
      })
      if (error) {
        setMensagens((prev) => prev.filter((m) => m.id !== tempId))
        setErroEnvio('A mensagem não foi enviada. Esta conversa pode estar encerrada; tente de novo ou recarregue a página.')
      }
    },
    [negociacaoId, corretorId, supabase]
  )

  const fixar = useCallback(
    async (mensagemId: string, fixada: boolean) => {
      await supabase.from('mensagens').update({ fixada }).eq('id', mensagemId)
      setMensagens((prev) => prev.map((m) => (m.id === mensagemId ? { ...m, fixada } : m)))
    },
    [supabase]
  )

  return { mensagens, loading, enviar, fixar, endRef, erroEnvio }
}
