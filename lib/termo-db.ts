import type { clienteAdmin } from '@/lib/supabase/rota'
import { gerarTermoParceria, hashTermo } from '@/lib/termo'

type Admin = ReturnType<typeof clienteAdmin>

/**
 * Gera e congela o termo de uma parceria a partir do que esta no banco.
 * Usado no aceite mutuo e, sob demanda, para parcerias anteriores ao termo.
 * Nao sobrescreve um termo ja gerado (o hash precisa continuar valendo).
 */
export async function salvarTermoParceria(admin: Admin, parceriaId: string): Promise<string | null> {
  const { data: p } = await admin
    .from('parcerias')
    .select('id, match_id, corretor_proponente_id, corretor_receptor_id, comissao_split, responsavel_atendimento, prazo_dias, observacoes, termo_texto, created_at, rodada')
    .eq('id', parceriaId)
    .maybeSingle()
  if (!p) return null
  if (p.termo_texto) return p.termo_texto

  const { data: m } = await admin
    .from('matches')
    .select('id, score, imovel_id, aceite_imovel_em, aceite_solicitacao_em, property_corretor_id')
    .eq('id', p.match_id)
    .maybeSingle()

  const [{ data: cors }, { data: im }] = await Promise.all([
    admin.from('corretores').select('id, full_name, creci').in('id', [p.corretor_proponente_id, p.corretor_receptor_id]),
    m?.imovel_id
      ? admin.from('imoveis').select('titulo, tipo_imovel, bairro, cidade, tipo_negocio').eq('id', m.imovel_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ])

  const cor = (id: string) => (cors || []).find((c) => c.id === id)
  // Data do aceite de cada lado; parcerias antigas nao tem, usa a criacao
  const aceiteDe = (id: string) =>
    (id === m?.property_corretor_id ? m?.aceite_imovel_em : m?.aceite_solicitacao_em) || p.created_at

  const geradoEm = new Date().toISOString()
  const texto = gerarTermoParceria({
    parceriaId: p.id,
    matchId: p.match_id,
    score: m?.score ?? 0,
    proponente: { nome: cor(p.corretor_proponente_id)?.full_name || 'Corretor', creci: cor(p.corretor_proponente_id)?.creci || null, aceiteEm: aceiteDe(p.corretor_proponente_id) },
    receptor: { nome: cor(p.corretor_receptor_id)?.full_name || 'Corretor', creci: cor(p.corretor_receptor_id)?.creci || null, aceiteEm: aceiteDe(p.corretor_receptor_id) },
    imovel: { titulo: im?.titulo || null, tipo: im?.tipo_imovel || null, bairro: im?.bairro || null, cidade: im?.cidade || null, negocio: im?.tipo_negocio || null },
    comissaoSplit: p.comissao_split || '50/50',
    responsavel: p.responsavel_atendimento || 'Proponente',
    prazoDias: p.prazo_dias || 30,
    observacoes: p.observacoes || null,
    geradoEm,
    rodadas: p.rodada || 0,
  })

  await admin
    .from('parcerias')
    .update({
      termo_texto: texto,
      term_hash: hashTermo(texto),
      term_generated_at: geradoEm,
      proponente_assinou_em: aceiteDe(p.corretor_proponente_id),
      receptor_assinou_em: aceiteDe(p.corretor_receptor_id),
    })
    .eq('id', p.id)
    .is('termo_texto', null)

  return texto
}
