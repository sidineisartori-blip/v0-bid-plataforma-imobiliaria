import { defineConfig } from 'vitest/config'
import path from 'node:path'

// Testes de regras de negocio (lib/, modules/). Os testes de banco/RLS ficam em
// supabase/tests/*.sql e rodam no Supabase dentro de transacao com rollback.
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  test: {
    include: ['lib/**/*.test.ts', 'modules/**/*.test.ts', 'shared/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
  },
})
