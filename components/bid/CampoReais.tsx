'use client'

import * as React from 'react'

/**
 * Campo de valor em reais inteiros (preco de imovel, orcamento).
 *
 * Aceita "290.000", "290000" ou "290.000,00" e mostra "290.000" enquanto se
 * digita. O valor entregue no onChange e so digitos ("290000"), pronto para
 * parseFloat. Num <input type="number"> o navegador lia "290.000" como 290.
 */
export default function CampoReais({
  value, onChange, style, required, placeholder = '0', id, 'aria-label': ariaLabel,
}: {
  value: string | number | null | undefined
  onChange: (digitos: string) => void
  style?: React.CSSProperties
  required?: boolean
  placeholder?: string
  id?: string
  'aria-label'?: string
}) {
  // Numero ou decimal vindo do banco ('1500.50') -> parte inteira; texto digitado -> so digitos
  const bruto = typeof value === 'number' ? String(Math.trunc(value)) : String(value ?? '')
  const base = /^\d+\.\d{1,2}$/.test(bruto) ? bruto.split('.')[0] : bruto.split(',')[0]
  const digitos = base.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  const texto = digitos ? Number(digitos).toLocaleString('pt-BR') : ''

  return (
    <div style={{ position: 'relative' }}>
      <span aria-hidden style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', fontSize: 14, color: '#64748B', pointerEvents: 'none' }}>R$</span>
      <input
        id={id}
        aria-label={ariaLabel}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        required={required}
        placeholder={placeholder}
        value={texto}
        // Centavos digitados depois da virgula sao descartados (preco em reais inteiros)
        onChange={(e) => onChange(e.target.value.split(',')[0].replace(/\D/g, '').slice(0, 12))}
        style={{ ...style, paddingLeft: 38 }}
      />
    </div>
  )
}
