/** Conta visualização/contato do imóvel para o relatório do proprietário (sem cookie). */
export function registrarMetrica(imovelId: string, tipo: 'visualizacao' | 'contato') {
  try {
    const k = `bid-m-${tipo}-${imovelId}`
    if (sessionStorage.getItem(k)) return
    sessionStorage.setItem(k, '1')
  } catch {
    /* navegação privada sem sessionStorage: conta mesmo assim */
  }
  fetch('/api/site/metrica', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imovel_id: imovelId, tipo }),
    keepalive: true,
  }).catch(() => undefined)
}
