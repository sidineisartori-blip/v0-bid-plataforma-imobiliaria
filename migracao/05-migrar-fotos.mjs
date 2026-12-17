// ════════════════════════════════════════════════════════════════════
// 05 · FOTOS  ->  Supabase Storage do BID novo (bucket 'imoveis')
//
// As fotos do BID antigo estao em dois lugares fora do banco novo:
//   * Vercel Blob do projeto antigo (https://*.public.blob.vercel-storage.com/...)
//   * texto base64 dentro do banco (data:image/jpeg;base64,...)
//   * Storage do Supabase antigo (https://zdlbgciogphjsbmjudze.supabase.co/storage/...)
//   * CDN da Superlogica/Arbo (https://static.arboimoveis.com.br/...) da importacao
// Se o projeto antigo for desligado, as URLs do Blob param de funcionar.
// Este script copia cada foto para o bucket 'imoveis' e troca a URL no
// imovel. Idempotente: so processa URLs que ainda nao sao do Supabase.
//
// Rodar na maquina do usuario (nunca no navegador / nunca commitar chaves):
//   SUPABASE_URL=https://glybcgawwsmztrkrnajx.supabase.co \
//   SUPABASE_SERVICE_ROLE_KEY=...  node migracao/05-migrar-fotos.mjs --seco
// --seco  so lista o que faria; sem a flag, copia e atualiza.
// NAO FOI EXECUTADO.
// ════════════════════════════════════════════════════════════════════
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !chave) { console.error('Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.'); process.exit(1) }
const seco = process.argv.includes('--seco')
const db = createClient(url, chave, { auth: { persistSession: false } })
const BUCKET = 'imoveis'
// So conta como migrada a foto que ja esta no Storage DESTE projeto. Fotos no
// Storage do Supabase ANTIGO (zdlbgciogphjsbmjudze) tambem precisam ser copiadas:
// param de funcionar quando o projeto antigo for desligado. (Achado no ensaio 2026-12-17.)
const STORAGE_NOVO = new URL(url).origin + '/storage/'
const jaNoNovo = (u) => typeof u === 'string' && u.startsWith(STORAGE_NOVO)

function extensao(tipo) {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[tipo] || 'jpg'
}

async function baixar(src) {
  if (src.startsWith('data:')) {
    const [, tipo, b64] = src.match(/^data:([^;]+);base64,(.*)$/s) || []
    if (!b64) throw new Error('base64 invalido')
    return { corpo: Buffer.from(b64, 'base64'), tipo }
  }
  const r = await fetch(src)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return { corpo: Buffer.from(await r.arrayBuffer()), tipo: r.headers.get('content-type') || 'image/jpeg' }
}

const { data: imoveis, error } = await db.from('imoveis').select('id, image_urls').not('image_urls', 'is', null)
if (error) throw error

let copiadas = 0, falhas = 0
for (const im of imoveis) {
  const urls = im.image_urls || []
  if (!urls.some((u) => u && !jaNoNovo(u))) continue
  const novas = []
  for (const [i, u] of urls.entries()) {
    if (!u || jaNoNovo(u)) { novas.push(u); continue }
    try {
      const { corpo, tipo } = await baixar(u)
      const caminho = `legado/${im.id}/${i + 1}.${extensao(tipo)}`
      if (seco) { console.log('copiaria', im.id, i + 1, (corpo.length / 1024).toFixed(0) + 'KB'); novas.push(u); continue }
      const { error: e1 } = await db.storage.from(BUCKET).upload(caminho, corpo, { contentType: tipo, upsert: true })
      if (e1) throw e1
      novas.push(db.storage.from(BUCKET).getPublicUrl(caminho).data.publicUrl)
      copiadas++
    } catch (e) {
      console.error('FALHA', im.id, i + 1, String(e.message || e))
      novas.push(u)   // mantem a original: nada se perde
      falhas++
    }
  }
  if (!seco) {
    const { error: e2 } = await db.from('imoveis').update({ image_urls: novas }).eq('id', im.id)
    if (e2) { console.error('FALHA update', im.id, e2.message); falhas++ }
  }
}
console.log(`${seco ? '[seco] ' : ''}copiadas: ${copiadas} · falhas: ${falhas}`)
