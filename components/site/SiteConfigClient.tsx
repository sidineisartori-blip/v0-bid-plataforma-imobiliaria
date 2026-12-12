'use client'

import React, { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { areasDoCorretor, type AreaAtuacao } from '@/lib/areas'
import { useRouter } from 'next/navigation'
import GerenciarBanners from './GerenciarBanners'

interface CorretorConfig {
  id: string
  full_name: string
  creci: string | null
  city: string | null
  bio: string | null
  avatar_url: string | null
  nota_media: number
  total_avaliacoes: number
  deals_closed: number
  plano: string
  phone: string | null
  site_ativo: boolean
  site_boas_vindas: string | null
  site_modelo: string | null
  slug: string
  instagram: string | null
  linkedin: string | null
  facebook: string | null
  bairros_atuacao?: string[] | null
  areas_atuacao?: AreaAtuacao[] | null
}

interface ImovelPrevia {
  id: string
  titulo: string
  bairro: string | null
  cidade: string
  valor: number
  quartos: number
  banheiros: number
  vagas: number
  tipo_imovel: string
  tipo_negocio: 'Venda' | 'Locacao'
  image_urls: string[]
  lancamento: boolean
  aceita_animal: boolean
}

const MODELOS = [
  { value: '01', label: 'Noir Luxo' },
  { value: '02', label: 'Branco Premium' },
  { value: '03', label: 'Urbano Bold' },
]

export default function SiteConfigClient({
  corretor: corretorInicial,
}: {
  corretor: CorretorConfig
  imoveisPrevia: ImovelPrevia[]
}) {
  const supabase = createClient()
  const router = useRouter()

  const [slug, setSlug] = useState(corretorInicial.slug || '')
  const [modelo, setModelo] = useState(corretorInicial.site_modelo || '01')
  const [boasVindas, setBoasVindas] = useState(corretorInicial.site_boas_vindas || '')
  const [status, setStatus] = useState(corretorInicial.site_ativo ? 'Ativa' : 'Pausada')
  const [salvando, setSalvando] = useState(false)

  // Perfil
  const [bio, setBio] = useState(corretorInicial.bio || '')
  const [city, setCity] = useState(corretorInicial.city || '')
  // Areas de atuacao (PRD 6.0.1): varias cidades, cada uma "cidade toda" ou bairros
  const [areas, setAreas] = useState<{ cidade: string; toda: boolean; bairros: string }[]>(() => {
    const a = areasDoCorretor(corretorInicial)
    return a.length ? a.map((x) => ({ cidade: x.cidade, toda: x.toda, bairros: x.bairros.join(', ') })) : [{ cidade: '', toda: true, bairros: '' }]
  })
  const mudarArea = (i: number, campo: 'cidade' | 'toda' | 'bairros', valor: string | boolean) =>
    setAreas((l) => l.map((a, k) => (k === i ? { ...a, [campo]: valor } : a)))
  const [phone, setPhone] = useState(corretorInicial.phone || '')
  const [avatarUrl, setAvatarUrl] = useState(corretorInicial.avatar_url || '')
  const [instagram, setInstagram] = useState(corretorInicial.instagram || '')
  const [linkedin, setLinkedin] = useState(corretorInicial.linkedin || '')
  const [facebook, setFacebook] = useState(corretorInicial.facebook || '')
  const [salvandoPerfil, setSalvandoPerfil] = useState(false)
  const [erroPerfil, setErroPerfil] = useState('')
  const [perfilSalvo, setPerfilSalvo] = useState(false)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [abaAtiva, setAbaAtiva] = useState<'config' | 'banners' | 'share' | 'embed' | 'perfil'>('config')

  const [origin, setOrigin] = useState('')
  React.useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin)
  }, [])
  const baseUrl =
    origin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    ''
  const linkPublico = `${baseUrl}/corretor/${slug}`
  const embedCode = `<iframe src="${linkPublico}?embed=true" width="100%" height="600" frameborder="0" style="border-radius:8px;"></iframe>`

  async function handleSalvar() {
    if (!slug.trim()) { setErro('O slug não pode ser vazio.'); return }
    if (!/^[a-z0-9-]{3,50}$/.test(slug)) {
      setErro('O slug deve ter entre 3 e 50 caracteres e conter apenas letras minúsculas, números e hífens.')
      return
    }
    setSalvando(true)
    setErro('')

    const { error } = await supabase
      .from('corretores')
      .update({
        slug: slug,
        site_slug_custom: slug,
        site_ativo: status === 'Ativa',
        site_boas_vindas: boasVindas,
        site_modelo: modelo,
      })
      .eq('id', corretorInicial.id)

    setSalvando(false)
    if (error) {
      setErro('Erro ao salvar: ' + error.message)
    } else {
      router.refresh()
    }
  }

  async function handleSalvarPerfil() {
    setSalvandoPerfil(true)
    setErroPerfil('')
    setPerfilSalvo(false)
    const { error } = await supabase
      .from('corretores')
      .update({
        bio: bio || null,
        ...(() => {
          const limpas = areas
            .map((a) => ({ cidade: a.cidade.trim(), bairros: a.toda ? [] : a.bairros.split(/[,;]/).map((b) => b.trim()).filter(Boolean) }))
            .filter((a) => a.cidade)
            .map((a) => ({ ...a, toda: a.bairros.length === 0 }))
          // city e bairros_atuacao continuam com a cidade principal (compatibilidade)
          return { areas_atuacao: limpas, city: limpas[0]?.cidade || city || null, bairros_atuacao: limpas[0]?.bairros || [] }
        })(),
        phone: phone || null,
        avatar_url: avatarUrl || null,
        instagram: instagram || null,
        linkedin: linkedin || null,
        facebook: facebook || null,
      })
      .eq('id', corretorInicial.id)
    setSalvandoPerfil(false)
    if (error) { setErroPerfil('Erro ao salvar: ' + error.message) }
    else { setPerfilSalvo(true); setTimeout(() => setPerfilSalvo(false), 3000); router.refresh() }
  }

  function handleCopiar(texto: string, tipo: string) {
    navigator.clipboard.writeText(texto)
    setCopiado(tipo)
    setTimeout(() => setCopiado(null), 2500)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%',
    backgroundColor: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: '8px',
    padding: '12px 14px',
    fontSize: '14px',
    color: '#0F172A',
    outline: 'none',
    boxSizing: 'border-box',
  }

  const labelStyle: React.CSSProperties = {
    fontSize: '12px',
    color: '#64748B',
    letterSpacing: '0.04em',
    textTransform: 'uppercase' as const,
    marginBottom: '8px',
    display: 'block',
    fontWeight: 500,
  }

  const tabStyle = (active: boolean): React.CSSProperties => ({
    flex: 1,
    padding: '12px 8px',
    backgroundColor: active ? 'rgba(29,78,216,0.1)' : 'transparent',
    border: 'none',
    borderBottom: active ? '2px solid #1D4ED8' : '2px solid transparent',
    color: active ? '#1D4ED8' : '#64748B',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
    letterSpacing: '0.03em',
  })

  return (
    <div className="bid-pagina" style={{
      padding: '16px',
      minHeight: '100%',
      maxWidth: '760px',
      margin: '0 auto',
    }}>
      {/* Header */}
      <div style={{ marginBottom: '20px' }}>
        <h1 style={{
          fontFamily: 'var(--font-display)',
          fontSize: '22px',
          fontWeight: 700,
          color: '#0F172A',
          margin: '0 0 6px'
        }}>
          Meu Site
        </h1>
        <p style={{ fontSize: '13px', color: '#64748B', margin: 0, lineHeight: 1.5 }}>
          Configure e compartilhe sua página publica de corretor.
        </p>
      </div>

      {/* Status Card */}
      <div style={{
        backgroundColor: status === 'Ativa' ? 'rgba(21,128,61,0.08)' : 'rgba(220,38,38,0.08)',
        border: `1px solid ${status === 'Ativa' ? 'rgba(21,128,61,0.25)' : 'rgba(220,38,38,0.25)'}`,
        borderRadius: '8px',
        padding: '14px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '20px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '10px', height: '10px', borderRadius: '50%',
            backgroundColor: status === 'Ativa' ? '#15803D' : '#DC2626',
          }} />
          <div>
            <p style={{ fontSize: '14px', fontWeight: 600, color: '#0F172A', margin: 0 }}>
              {status === 'Ativa' ? 'Site ativo' : 'Site pausado'}
            </p>
          </div>
        </div>
        <a
          href={`/corretor/${slug}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: '12px',
            color: '#1D4ED8',
            textDecoration: 'none',
            fontWeight: 500,
          }}
        >
          Visualizar
        </a>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        borderBottom: '1px solid #E2E8F0',
        marginBottom: '20px',
      }}>
        <button style={tabStyle(abaAtiva === 'config')} onClick={() => setAbaAtiva('config')}>
          Configurações
        </button>
        <button style={tabStyle(abaAtiva === 'banners')} onClick={() => setAbaAtiva('banners')}>
          Banners e vídeos
        </button>
        <button style={tabStyle(abaAtiva === 'share')} onClick={() => setAbaAtiva('share')}>
          Compartilhar
        </button>
        <button style={tabStyle(abaAtiva === 'embed')} onClick={() => setAbaAtiva('embed')}>
          Incorporar
        </button>
        <button style={tabStyle(abaAtiva === 'perfil')} onClick={() => setAbaAtiva('perfil')}>
          Perfil
        </button>
      </div>

      {/* Tab: Configuracoes */}
      {abaAtiva === 'config' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Slug */}
          <div>
            <label style={labelStyle}>Link publico</label>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '8px',
              overflow: 'hidden',
            }}>
              <span style={{
                padding: '12px',
                fontSize: '13px',
                color: '#64748B',
                backgroundColor: '#FFFFFF',
                borderRight: '1px solid #E2E8F0',
                whiteSpace: 'nowrap',
              }}>
                {baseUrl.replace('https://', '')}/corretor/
              </span>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                style={{
                  ...inputStyle,
                  border: 'none',
                  borderRadius: 0,
                }}
                placeholder="seu-nome"
              />
            </div>
          </div>

          {/* Modelo */}
          <div>
            <label style={labelStyle}>Modelo visual</label>
            <select
              value={modelo}
              onChange={(e) => setModelo(e.target.value)}
              style={{ ...inputStyle, cursor: 'pointer' }}
            >
              {MODELOS.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>

          {/* Boas-vindas */}
          <div>
            <label style={labelStyle}>Texto de apresentacao</label>
            <textarea
              value={boasVindas}
              onChange={(e) => setBoasVindas(e.target.value)}
              rows={4}
              placeholder="Ex: Ola! Sou especialista em imoveis de alto padrao na regiao..."
              style={{ ...inputStyle, resize: 'vertical', minHeight: '100px' }}
            />
          </div>

          {/* Status */}
          <div>
            <label style={labelStyle}>Status da página</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              style={{ ...inputStyle, cursor: 'pointer' }}
            >
              <option value="Ativa">Ativa - visivel para todos</option>
              <option value="Pausada">Pausada - apenas previa</option>
            </select>
          </div>

          {erro && (
            <p style={{
              fontSize: '13px',
              color: '#DC2626',
              backgroundColor: 'rgba(220,38,38,0.08)',
              padding: '12px 14px',
              borderRadius: '8px',
              margin: 0
            }}>
              {erro}
            </p>
          )}

          {/* Botao Salvar */}
          <button
            onClick={handleSalvar}
            disabled={salvando}
            style={{
              backgroundColor: salvando ? '#1E40AF' : '#1D4ED8',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '14px',
              fontSize: '14px',
              fontWeight: 600,
              cursor: salvando ? 'not-allowed' : 'pointer',
              width: '100%',
              marginTop: '8px',
            }}
          >
            {salvando ? 'Salvando...' : 'Salvar alteracoes'}
          </button>
        </div>
      )}

      {/* Tab: Compartilhar */}
      {abaAtiva === 'share' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Link */}
          <div>
            <label style={labelStyle}>Link do seu site</label>
            <div style={{
              display: 'flex',
              gap: '8px',
              flexDirection: 'column',
            }}>
              <input
                value={linkPublico}
                readOnly
                style={{ ...inputStyle, backgroundColor: '#FFFFFF', color: '#64748B' }}
              />
              <button
                onClick={() => handleCopiar(linkPublico, 'link')}
                style={{
                  backgroundColor: copiado === 'link' ? 'rgba(21,128,61,0.15)' : 'rgba(29,78,216,0.1)',
                  color: copiado === 'link' ? '#15803D' : '#1D4ED8',
                  border: `1px solid ${copiado === 'link' ? 'rgba(21,128,61,0.3)' : 'rgba(29,78,216,0.3)'}`,
                  borderRadius: '8px',
                  padding: '12px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                {copiado === 'link' ? 'Link copiado!' : 'Copiar link'}
              </button>
            </div>
          </div>

          {/* QR Code placeholder */}
          <div style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            padding: '24px',
            textAlign: 'center',
          }}>
            <div style={{
              width: '140px',
              height: '140px',
              backgroundColor: '#0F172A',
              margin: '0 auto 16px',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              color: '#FFFFFF',
              fontWeight: 600,
            }}>
              QR CODE
            </div>
            <p style={{ fontSize: '12px', color: '#64748B', margin: 0 }}>
              Escaneie para acessar seu site
            </p>
          </div>

          {/* Redes Sociais */}
          <div>
            <label style={labelStyle}>Compartilhar nas redes</label>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {[
                { nome: 'WhatsApp', cor: '#25D366', url: `https://wa.me/?text=${encodeURIComponent(`Confira meu catalogo de imoveis: ${linkPublico}`)}` },
                { nome: 'Facebook', cor: '#1877F2', url: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(linkPublico)}` },
                { nome: 'LinkedIn', cor: '#0A66C2', url: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(linkPublico)}` },
                { nome: 'X', cor: '#000000', url: `https://twitter.com/intent/tweet?url=${encodeURIComponent(linkPublico)}&text=${encodeURIComponent('Confira meu catalogo de imoveis!')}` },
              ].map((rede) => (
                <a
                  key={rede.nome}
                  href={rede.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    flex: '1 1 calc(50% - 5px)',
                    minWidth: '120px',
                    padding: '12px',
                    backgroundColor: rede.cor,
                    color: '#fff',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 600,
                    textAlign: 'center',
                    textDecoration: 'none',
                  }}
                >
                  {rede.nome}
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Incorporar */}
      {abaAtiva === 'embed' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{
            backgroundColor: 'rgba(29,78,216,0.05)',
            border: '1px solid rgba(29,78,216,0.15)',
            borderRadius: '8px',
            padding: '14px 16px',
          }}>
            <p style={{ fontSize: '13px', color: '#0F172A', margin: '0 0 4px', fontWeight: 500 }}>
              Incorpore seu catalogo em outros sites
            </p>
            <p style={{ fontSize: '12px', color: '#64748B', margin: 0, lineHeight: 1.5 }}>
              Cole o código abaixo no HTML de qualquer página para exibir seu catalogo de imóveis.
            </p>
          </div>

          {/* Codigo iframe */}
          <div>
            <label style={labelStyle}>Codigo HTML (iframe)</label>
            <textarea
              value={embedCode}
              readOnly
              rows={4}
              style={{
                ...inputStyle,
                backgroundColor: '#FFFFFF',
                color: '#64748B',
                fontFamily: 'monospace',
                fontSize: '12px',
                lineHeight: 1.5,
              }}
            />
            <button
              onClick={() => handleCopiar(embedCode, 'iframe')}
              style={{
                backgroundColor: copiado === 'iframe' ? 'rgba(21,128,61,0.15)' : 'rgba(29,78,216,0.1)',
                color: copiado === 'iframe' ? '#15803D' : '#1D4ED8',
                border: `1px solid ${copiado === 'iframe' ? 'rgba(21,128,61,0.3)' : 'rgba(29,78,216,0.3)'}`,
                borderRadius: '8px',
                padding: '12px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                width: '100%',
                marginTop: '10px',
              }}
            >
              {copiado === 'iframe' ? 'Codigo copiado!' : 'Copiar codigo'}
            </button>
          </div>

          {/* Link direto */}
          <div>
            <label style={labelStyle}>Link direto para catalogo</label>
            <input
              value={`${linkPublico}?embed=true`}
              readOnly
              style={{ ...inputStyle, backgroundColor: '#FFFFFF', color: '#64748B', fontSize: '13px' }}
            />
            <button
              onClick={() => handleCopiar(`${linkPublico}?embed=true`, 'embedlink')}
              style={{
                backgroundColor: copiado === 'embedlink' ? 'rgba(21,128,61,0.15)' : 'transparent',
                color: copiado === 'embedlink' ? '#15803D' : '#64748B',
                border: '1px solid rgba(100,116,139,0.2)',
                borderRadius: '8px',
                padding: '12px',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer',
                width: '100%',
                marginTop: '10px',
              }}
            >
              {copiado === 'embedlink' ? 'Link copiado!' : 'Copiar link'}
            </button>
          </div>

          {/* Instrucoes */}
          <div style={{
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            padding: '16px',
          }}>
            <p style={{ fontSize: '12px', fontWeight: 600, color: '#1D4ED8', margin: '0 0 10px' }}>
              Como usar
            </p>
            <ol style={{
              fontSize: '12px',
              color: '#64748B',
              margin: 0,
              paddingLeft: '18px',
              lineHeight: 1.7
            }}>
              <li>Copie o código HTML acima</li>
              <li>Cole no editor HTML do seu site ou landing page</li>
              <li>Ajuste width e height conforme necessario</li>
              <li>Publique e pronto!</li>
            </ol>
          </div>
        </div>
      )}

      {abaAtiva === 'banners' && <GerenciarBanners corretorId={corretorInicial.id} slug={slug} />}

      {/* Tab: Perfil */}
      {abaAtiva === 'perfil' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Foto de perfil */}
          <div>
            <label style={labelStyle}>Foto de perfil (URL)</label>
            <input
              value={avatarUrl}
              onChange={e => setAvatarUrl(e.target.value)}
              style={inputStyle}
              placeholder="https://exemplo.com/sua-foto.jpg"
            />
            {avatarUrl && (
               
              <img
                src={avatarUrl}
                alt="Preview"
                style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', marginTop: 10, border: '2px solid #E2E8F0' }}
                onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
              />
            )}
            <p style={{ fontSize: 11, color: '#64748B', marginTop: 6 }}>Cole a URL de uma foto hospedada (Google Drive, Imgur, LinkedIn, etc.)</p>
          </div>

          {/* Bio */}
          <div>
            <label style={labelStyle}>Biografia</label>
            <textarea
              value={bio}
              onChange={e => setBio(e.target.value)}
              rows={4}
              maxLength={500}
              placeholder="Apresentacao profissional exibida no seu site publico..."
              style={{ ...inputStyle, resize: 'vertical', minHeight: 90 }}
            />
            <p style={{ fontSize: 11, color: '#64748B', marginTop: 4 }}>{bio.length}/500 caracteres</p>
          </div>

          {/* Cidade e WhatsApp */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Cidades de atuação</label>
              <div style={{ display: 'grid', gap: 10 }}>
                {areas.map((a, i) => (
                  <div key={i} style={{ border: '1px solid #E2E8F0', borderRadius: 8, padding: 10, display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <input aria-label={`Cidade ${i + 1}`} value={a.cidade} onChange={e => mudarArea(i, 'cidade', e.target.value)} style={{ ...inputStyle, flex: '1 1 180px' }} placeholder="Ex: Jacarezinho" />
                      <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: '#0F172A', cursor: 'pointer' }}>
                        <input type="checkbox" checked={a.toda} onChange={e => mudarArea(i, 'toda', e.target.checked)} /> Atuo em toda a cidade
                      </label>
                      {areas.length > 1 && (
                        <button type="button" onClick={() => setAreas((l) => l.filter((_, k) => k !== i))} aria-label={`Remover cidade ${i + 1}`}
                          style={{ background: 'transparent', border: '1px solid #E2E8F0', color: '#64748B', borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontSize: 12 }}>Remover</button>
                      )}
                    </div>
                    {!a.toda && (
                      <input aria-label={`Bairros em ${a.cidade || 'cidade ' + (i + 1)}`} value={a.bairros} onChange={e => mudarArea(i, 'bairros', e.target.value)} style={inputStyle} placeholder="Bairros, separados por vírgula. Ex: Centro, Vila São Pedro" />
                    )}
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setAreas((l) => [...l, { cidade: '', toda: true, bairros: '' }])}
                style={{ marginTop: 8, background: 'transparent', border: '1px dashed #1D4ED8', color: '#1D4ED8', borderRadius: 8, padding: '8px 12px', cursor: 'pointer', fontSize: 12 }}>+ Adicionar cidade</button>
              <p style={{ fontSize: 11, color: '#64748B', marginTop: 6, lineHeight: 1.5 }}>
                A primeira cidade é a principal. Leads e imóveis de proprietários dessas cidades chegam a você; quem declarou o bairro exato tem prioridade sobre quem atua na cidade toda, e o empate é decidido pelo Score BID.
              </p>
            </div>
            <div>
              <label style={labelStyle}>WhatsApp (com DDD)</label>
              <input value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g, ''))} style={inputStyle} placeholder="12999999999" maxLength={11} />
            </div>
          </div>

          {/* Redes sociais */}
          <div>
            <label style={labelStyle}>Redes sociais</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 90, fontSize: 13, color: '#64748B', flexShrink: 0 }}>Instagram</span>
                <input value={instagram} onChange={e => setInstagram(e.target.value)} style={inputStyle} placeholder="@seu.perfil ou URL completa" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 90, fontSize: 13, color: '#64748B', flexShrink: 0 }}>LinkedIn</span>
                <input value={linkedin} onChange={e => setLinkedin(e.target.value)} style={inputStyle} placeholder="linkedin.com/in/seu-perfil" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 90, fontSize: 13, color: '#64748B', flexShrink: 0 }}>Facebook</span>
                <input value={facebook} onChange={e => setFacebook(e.target.value)} style={inputStyle} placeholder="facebook.com/seu-perfil" />
              </div>
            </div>
          </div>

          {erroPerfil && <p style={{ fontSize: 13, color: '#DC2626', backgroundColor: 'rgba(220,38,38,0.08)', padding: '12px 14px', borderRadius: 8, margin: 0 }}>{erroPerfil}</p>}
          {perfilSalvo && <p style={{ fontSize: 13, color: '#15803D', backgroundColor: 'rgba(21,128,61,0.08)', padding: '12px 14px', borderRadius: 8, margin: 0 }}>Perfil atualizado com sucesso!</p>}

          <button
            onClick={handleSalvarPerfil}
            disabled={salvandoPerfil}
            style={{ padding: '14px', backgroundColor: salvandoPerfil ? '#1E40AF' : '#1D4ED8', border: 'none', borderRadius: 8, color: '#FFFFFF', fontSize: 14, fontWeight: 700, cursor: salvandoPerfil ? 'not-allowed' : 'pointer', opacity: salvandoPerfil ? 0.7 : 1 }}
          >
            {salvandoPerfil ? 'Salvando...' : 'Salvar Perfil'}
          </button>
        </div>
      )}

      {/* Rodape Info */}
      <div style={{
        backgroundColor: 'rgba(29,78,216,0.04)',
        border: '1px solid rgba(29,78,216,0.1)',
        borderRadius: '8px',
        padding: '16px',
        marginTop: '28px',
      }}>
        <p style={{ fontSize: '12px', fontWeight: 600, color: '#1D4ED8', margin: '0 0 10px' }}>
          O que os visitantes podem fazer?
        </p>
        <ul style={{ fontSize: '12px', color: '#64748B', margin: 0, paddingLeft: '16px', lineHeight: 1.7 }}>
          <li>Ver seu catalogo completo de imóveis</li>
          <li>Enviar solicitações de busca personalizadas</li>
          <li>Proprietarios podem cadastrar imóveis para você vender</li>
          <li>Contato direto via WhatsApp</li>
        </ul>
      </div>
    </div>
  )
}
