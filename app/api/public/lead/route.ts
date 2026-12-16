import { NextRequest, NextResponse, after } from 'next/server'
import { z } from 'zod'
import { randomUUID } from 'crypto'
import { candidatosParaLead, alertarRedirecionamento } from '@/lib/distribuicao'
import { notificarWhatsApp } from '@/lib/whatsapp-envio'
import { gerarMatchesAutomaticos } from '@/lib/match-auto'
import { sendEmail, emailNovoLead, emailConfirmacaoLead, emailNovaCapitacao, emailConfirmacaoProprietario } from '@/lib/email'
import { SITE_URL } from '@/lib/site-url'
import { clienteAdmin } from '@/shared/supabase/admin'

// Rate limit em memoria (5 envios por IP por hora)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const entry = rateLimitMap.get(ip)

  if (!entry || entry.resetAt < now) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60 * 60 * 1000 }) // 1 hora
    return true
  }

  if (entry.count >= 5) {
    return false
  }

  entry.count++
  return true
}

// Schemas de validacao
const baseSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  whatsapp: z.string().regex(/^\d{10,11}$/, 'WhatsApp deve ter 10 ou 11 digitos'),
  email: z.string().email('Email invalido').optional().or(z.literal('')),
  cidade: z.string().min(2, 'Cidade obrigatoria'),
  // Consentimento explicito para avisos automaticos por WhatsApp (Meta / LGPD)
  whatsapp_optin: z.boolean().optional(),
})

const imovelSchema = baseSchema.extend({
  tipo_negocio: z.enum(['Venda', 'Locação']),
  tipo_imovel: z.string().min(2, 'Tipo de imovel obrigatorio'),
  bairro: z.string().optional(),
  valor: z.number().positive('Valor deve ser positivo'),
  observacoes: z.string().optional(),
  // Roteiro do PRD 3.3
  endereco: z.string().optional(),
  quartos: z.number().int().nonnegative().optional(),
  banheiros: z.number().int().nonnegative().optional(),
  vagas: z.number().int().nonnegative().optional(),
  piscina: z.boolean().optional(),
  mobiliado: z.boolean().optional(),
  quintal: z.boolean().optional(),
  // Oferta feita a partir de um pedido em aberto mostrado no site (0049)
  pedido_id: z.string().uuid().optional(),
})

const buscaSchema = baseSchema.extend({
  tipo_negocio: z.enum(['Comprar', 'Alugar']),
  tipo_imovel: z.string().min(2, 'Tipo de imovel obrigatorio'),
  bairro_desejado: z.string().optional(),
  valor_min: z.number().nonnegative().optional(),
  valor_max: z.number().positive('Valor maximo deve ser positivo').optional(),
  quartos: z.number().int().nonnegative().optional(),
  tem_animal: z.boolean().optional(),
  // Roteiro do PRD 3.3
  bairros_desejados: z.array(z.string()).optional(),
  banheiros: z.number().int().nonnegative().optional(),
  vagas: z.number().int().nonnegative().optional(),
  prazo: z.string().optional(),
  quer_piscina: z.boolean().optional(),
  quer_mobiliado: z.boolean().optional(),
  quer_quintal: z.boolean().optional(),
  observacoes: z.string().optional(),
  // Interesse em um imóvel da vitrine do site (S-5)
  imovel_interesse_id: z.string().uuid().optional(),
})

const requestSchema = z.object({
  tipo: z.enum(['imovel', 'busca']),
  // Sem corretorId = cadastro na home do BID: atribui pelo cookie da slug
  // (PRD 3.1) ou distribui organicamente (PRD 5.1 / 6.0.1)
  corretorId: z.string().uuid('ID de corretor invalido').optional(),
  dados: z.record(z.unknown()),
})

export async function POST(request: NextRequest) {
  // Extrai IP do request
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : request.headers.get('x-real-ip') || 'unknown'

  // Verifica rate limit
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: 'Muitas tentativas. Aguarde antes de enviar novamente.' },
      { status: 429 }
    )
  }

  // Cliente Supabase com service role para ignorar RLS
  const supabase = clienteAdmin()

  try {
    const body = await request.json()

    // Valida estrutura base do request
    const parsed = requestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Dados invalidos', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      )
    }

    const { tipo, dados } = parsed.data
    let corretorId: string | null = parsed.data.corretorId || null
    let origem: 'slug' | 'organico' = 'slug'

    // PRD 3.1: visitou a slug de um corretor dentro do prazo -> o lead e dele
    if (!corretorId) {
      const ref = request.cookies.get('bid_ref')?.value
      if (ref) {
        const { data: refCor } = await supabase.from('corretores').select('id').eq('slug', ref).eq('is_active', true).maybeSingle()
        if (refCor) corretorId = refCor.id
      }
    }

    // Organico: melhor corretor elegivel (proximidade, score, regra 2x, trava)
    if (!corretorId) {
      origem = 'organico'
      const d0 = dados as { cidade?: string; bairro?: string; bairro_desejado?: string; bairros_desejados?: string[] }
      if (!d0.cidade) return NextResponse.json({ error: 'Cidade obrigatoria' }, { status: 400 })
      const cands = await candidatosParaLead(supabase, {
        tipo, cidade: d0.cidade, bairro: d0.bairro || d0.bairro_desejado || d0.bairros_desejados?.[0] || null,
      })
      corretorId = cands[0]?.id || null
    }

    // Verifica se o corretor existe e esta ativo
    const { data: corretorEncontrado } = corretorId
      ? await supabase.from('corretores').select('id, site_ativo, whatsapp, nome, email').eq('id', corretorId).single()
      : { data: null }

    if (corretorId && !corretorEncontrado) {
      return NextResponse.json({ error: 'Corretor nao encontrado' }, { status: 404 })
    }
    // Sem corretor elegivel o lead e salvo sem dono e vira alerta no admin
    const corretor = corretorEncontrado || { id: null, site_ativo: false, whatsapp: null, nome: null, email: null }
    const atribuidoEm = corretorId ? new Date().toISOString() : null

    if (tipo === 'imovel') {
      // Valida dados do imovel
      const validado = imovelSchema.safeParse(dados)
      if (!validado.success) {
        return NextResponse.json(
          { error: 'Dados invalidos', details: validado.error.flatten().fieldErrors },
          { status: 400 }
        )
      }

      const d = validado.data

      // Oferta para um pedido em aberto: só vale se o pedido for ativo e do mesmo corretor
      let obsPedido: string | null = null
      if (d.pedido_id && corretorId) {
        const { data: ped } = await supabase.from('solicitacoes').select('id, cliente_nome, tipo_imovel, quartos, valor_max')
          .eq('id', d.pedido_id).eq('corretor_id', corretorId).eq('status', 'ativa').maybeSingle()
        if (ped) {
          const resumo = [ped.tipo_imovel, ped.quartos ? `${ped.quartos} quartos` : null, ped.valor_max ? `até R$ ${Number(ped.valor_max).toLocaleString('pt-BR')}` : null]
            .filter(Boolean)
            .join(', ')
          obsPedido = `Oferecido pelo site para o pedido de ${(ped.cliente_nome || '').split(' ')[0]} (${resumo}) — pedido ${ped.id}`
        }
      }
      const descricaoFinal = [obsPedido, d.observacoes].filter(Boolean).join(' — ') || null

      // Insere captacao de imovel
      const gestorToken = randomUUID()
      const { data: imovelCriado, error } = await supabase.from('imoveis').insert({
        corretor_id: corretorId,
        titulo: `Captação - ${d.tipo_imovel} em ${d.cidade}`,
        status: 'aguardando_assinatura',
        matching_ativo: false,
        tipo_negocio: d.tipo_negocio,
        tipo_imovel: d.tipo_imovel,
        cidade: d.cidade,
        bairro: d.bairro || null,
        valor: d.valor,
        prop_nome: d.nome,
        prop_whatsapp: d.whatsapp,
        prop_email: d.email || null,
        quartos: d.quartos ?? 0,
        banheiros: d.banheiros ?? 0,
        vagas: d.vagas ?? 0,
        endereco: d.endereco || null,
        piscina: d.piscina ?? false,
        mobiliado: d.mobiliado ?? false,
        tem_quintal: d.quintal ?? false,
        descricao: descricaoFinal,
        publico_no_site: false,
        source: origem,
        atribuido_em: atribuidoEm,
        whatsapp_optin: d.whatsapp_optin ?? false,
        // PRD 3.2: proprietario direto ve o corretor sugerido e pode trocar
        ...(origem === 'organico' && corretorId ? { gestor_status: 'sugerido', gestor_token: gestorToken } : {}),
      }).select('id').single()

      if (error || !imovelCriado) {
        console.error('[v0] Erro ao inserir imovel:', error)
        return NextResponse.json({ error: 'Erro ao salvar dados' }, { status: 500 })
      }

      const appUrl = SITE_URL

      if (!corretorId) {
        await alertarRedirecionamento(supabase, { tipo: 'imovel', id: imovelCriado.id, cidade: d.cidade, bairro: d.bairro })
        return NextResponse.json({ ok: true, semCorretor: true, message: 'Recebemos seu imóvel. Nossa equipe vai indicar um corretor em breve.' })
      }

      await supabase.from('notificacoes').insert({
        corretor_id: corretorId,
        tipo: origem === 'organico' ? 'lead_organico' : 'landing',
        titulo: origem === 'organico' ? 'Você foi sugerido como gestor de um imóvel' : 'Novo imóvel captado!',
        mensagem: `${d.tipo_imovel} em ${d.cidade}${d.bairro ? ` · ${d.bairro}` : ''}${origem === 'organico' ? ' — aguardando o proprietário confirmar você.' : ''}`,
        imovel_id: imovelCriado.id,
        rota: '/imoveis',
        lida: false,
      })

      // Email para o corretor
      if (corretor.email) {
        after(() => sendEmail({
          to: corretor.email,
          subject: `🏠 Novo imóvel captado: ${d.tipo_imovel} em ${d.cidade}`,
          html: emailNovaCapitacao({ corretorNome: corretor.nome, propNome: d.nome, propPhone: d.whatsapp, tipoNegocio: d.tipo_negocio, tipoImovel: d.tipo_imovel, cidade: d.cidade, bairro: d.bairro || null, valor: d.valor, appUrl }),
        }))
      }

      // Email de confirmação para o proprietário
      if (d.email) {
        const emailProp = d.email
        after(() => sendEmail({
          to: emailProp,
          subject: 'Captação registrada — BID Imobiliário',
          html: emailConfirmacaoProprietario({ propNome: d.nome, corretorNome: corretor.nome ?? 'nosso corretor', corretorPhone: corretor.whatsapp || null, tipoNegocio: d.tipo_negocio, tipoImovel: d.tipo_imovel, cidade: d.cidade, bairro: d.bairro || null }),
          replyTo: corretor.email,
        }))
      }

      // WhatsApp para o corretor (modelo aprovado pela Meta). Depois da resposta (N-19).
      if (corretor.whatsapp) {
        const numero = corretor.whatsapp
        after(() => notificarWhatsApp(supabase, numero, 'novo_lead_corretor',
          [d.nome, `quer anunciar ${d.tipo_imovel} para ${d.tipo_negocio.toLowerCase()}`, d.cidade], { imovel_id: imovelCriado.id }).then(() => undefined))
      }

      return NextResponse.json({
        ok: true,
        message: 'Imovel cadastrado com sucesso',
        ...(origem === 'organico' ? { gestorUrl: `/escolha-corretor/${gestorToken}` } : {}),
      })
    }

    if (tipo === 'busca') {
      // Valida dados da busca
      const validado = buscaSchema.safeParse(dados)
      if (!validado.success) {
        return NextResponse.json(
          { error: 'Dados invalidos', details: validado.error.flatten().fieldErrors },
          { status: 400 }
        )
      }

      const d = validado.data

      // Interesse num imóvel específico: só vale se o imóvel for público e do mesmo corretor
      let imovelInteresse: { id: string; titulo: string | null } | null = null
      if (d.imovel_interesse_id && corretorId) {
        const { data: im } = await supabase.from('imoveis').select('id, titulo')
          .eq('id', d.imovel_interesse_id).eq('corretor_id', corretorId).eq('publico_no_site', true).maybeSingle()
        imovelInteresse = im ?? null
      }
      const obsInteresse = imovelInteresse ? `Interesse no imóvel: ${imovelInteresse.titulo || 'sem título'} (site)` : null
      const observacoesFinal = [obsInteresse, d.observacoes].filter(Boolean).join(' — ') || null

      // Insere solicitacao de busca e retorna o id criado
      const { data: solCriada, error } = await supabase.from('solicitacoes').insert({
        corretor_id: corretorId,
        status: 'ativa',
        cliente_nome: d.nome,
        cliente_phone: d.whatsapp,
        cliente_email: d.email || null,
        tipo_negocio: d.tipo_negocio,
        tipo_imovel: d.tipo_imovel,
        cidade: d.cidade,
        bairro_desejado: d.bairro_desejado || null,
        valor_min: d.valor_min || null,
        valor_max: d.valor_max || null,
        quartos: d.quartos || null,
        tem_animal: d.tem_animal ?? false,
        prazo_fechar: d.prazo || '3 meses',
        vagas: d.vagas ?? 0,
        banheiros: d.banheiros ?? null,
        bairros_desejados: d.bairros_desejados?.length ? d.bairros_desejados : null,
        quer_piscina: d.quer_piscina ?? false,
        quer_mobiliado: d.quer_mobiliado ?? false,
        quer_quintal: d.quer_quintal ?? false,
        observacoes: observacoesFinal,
        source: origem,
        atribuido_em: atribuidoEm,
        whatsapp_optin: d.whatsapp_optin ?? false,
      }).select('id').single()

      if (error) {
        console.error('[v0] Erro ao inserir solicitacao:', error)
        return NextResponse.json({ error: 'Erro ao salvar dados' }, { status: 500 })
      }

      if (solCriada && !corretorId) {
        await alertarRedirecionamento(supabase, { tipo: 'busca', id: solCriada.id, cidade: d.cidade, bairro: d.bairro_desejado })
        return NextResponse.json({ ok: true, semCorretor: true, message: 'Recebemos seu pedido. Nossa equipe vai indicar um corretor em breve.' })
      }

      if (solCriada) {
        // Agenda primeiro follow-up em 2 dias
        const em2dias = new Date()
        em2dias.setDate(em2dias.getDate() + 2)
        const { error: fuErr } = await supabase.from('follow_ups').insert({
          corretor_id: corretorId,
          solicitacao_id: solCriada.id,
          cliente_nome: d.nome,
          cliente_phone: d.whatsapp,
          tipo_negocio: d.tipo_negocio,
          cidade: d.cidade,
          agendado_para: em2dias.toISOString(),
          status: 'pendente',
          contador: 1,
        })
        if (fuErr) console.error('[v0] Erro ao agendar follow-up:', fuErr)

        // Notificação in-app (com solicitacao_id para painel de detalhes)
        await supabase.from('notificacoes').insert({
          corretor_id: corretorId,
          tipo: 'landing',
          titulo: origem === 'organico' ? 'Novo lead orgânico do BID!' : 'Novo lead recebido!',
          mensagem: origem === 'organico' ? `${d.nome} fez um pedido na home do BID e foi distribuído para você.` : imovelInteresse ? `${d.nome} tem interesse no imóvel "${imovelInteresse.titulo || 'sem título'}" do seu site.` : `${d.nome} entrou em contato pela sua página pública.`,
          rota: '/solicitacoes',
          solicitacao_id: solCriada.id,
          ...(imovelInteresse ? { imovel_id: imovelInteresse.id } : {}),
          lida: false,
        })

        // Notifica o corretor por email + WhatsApp
        const appUrl = SITE_URL
        if (corretor.email) {
          after(() => sendEmail({
            to: corretor.email,
            subject: `🔔 Novo lead: ${d.nome} quer ${d.tipo_imovel} em ${d.cidade}`,
            html: emailNovoLead({ corretorNome: corretor.nome, clienteNome: d.nome, clientePhone: d.whatsapp, tipoNegocio: d.tipo_negocio, tipoImovel: d.tipo_imovel, cidade: d.cidade, valorMax: d.valor_max, quartos: d.quartos, appUrl }),
          }))
        }
        if (d.email) {
          const emailCliente = d.email
          after(() => sendEmail({
            to: emailCliente,
            subject: 'Solicitação recebida — BID Imobiliário',
            html: emailConfirmacaoLead({ clienteNome: d.nome, corretorNome: corretor.nome ?? 'nosso corretor', tipoNegocio: d.tipo_negocio, tipoImovel: d.tipo_imovel, cidade: d.cidade }),
            replyTo: corretor.email,
          }))
        }
        if (corretor.whatsapp) {
          const numero = corretor.whatsapp
          after(() => notificarWhatsApp(supabase, numero, 'novo_lead_corretor',
            [d.nome, `procura ${d.tipo_imovel} para ${d.tipo_negocio.toLowerCase()}`, d.cidade], { solicitacao_id: solCriada.id }).then(() => undefined))
        }
      }

      // Matching, avisos e fila de eventos depois da resposta ao cliente (N-19):
      // mesmo trabalho e mesmo algoritmo, so fora do caminho da resposta.
      if (solCriada) {
        const solId = solCriada.id
        after(() => gerarMatchesAutomaticos(supabase, { solicitacaoIds: [solId] })
          .then(() => undefined).catch((e) => console.error('[lead] matching:', e)))
      }

      return NextResponse.json({ ok: true, message: 'Solicitacao cadastrada com sucesso' })
    }

    return NextResponse.json({ error: 'Tipo de lead invalido' }, { status: 400 })

  } catch (err) {
    console.error('[v0] Erro na API de lead:', err)
    return NextResponse.json({ error: 'Erro interno do servidor' }, { status: 500 })
  }
}
