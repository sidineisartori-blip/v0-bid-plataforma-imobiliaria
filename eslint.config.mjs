import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

/**
 * ESLint do BID (Next 16, flat config).
 * Base: regras oficiais do Next (core web vitals + TypeScript).
 */
const config = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Regras do React Compiler (o projeto nao usa o Compiler). Os padroes
      // marcados aqui (sincronizar estado vindo de props/localStorage num
      // effect, Date.now() para "dias parado", soma acumulada num useMemo)
      // estao corretos hoje; ficam como aviso para revisar ao adotar o Compiler.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      // Fotos vem do Supabase Storage com URLs variadas; <img> e intencional
      '@next/next/no-img-element': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    ignores: ['.next/**', 'node_modules/**', 'components/ui/**', 'next-env.d.ts', '*.config.*'],
  },
]

export default config
