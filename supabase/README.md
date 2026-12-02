# Banco de dados (Supabase)

## Migrações — `supabase/migrations/`
- Arquivos numerados: `0002_organizacoes.sql`, `0003_org_id.sql`, ... Um arquivo por mudança.
- Toda migração é **aditiva** e acompanha um arquivo de reversão `NNNN_..._reverter.sql`.
- Cabeçalho obrigatório: objetivo, data em que foi aplicada e por quem autorizada.
- `0001_baseline.sql` (esquema antes da Fase 1): **pendente** — gerado do catálogo em 2026-12-02,
  mas sem forma segura de exportar o arquivo inteiro pelo navegador. Opções: Supabase CLI
  (`supabase db dump --schema public`, exige a senha do banco) ou download autorizado do resultado.
  Os SQLs avulsos na raiz do repositório (`prd-*.sql`, `seguranca-*.sql`, ...) documentam o histórico até aqui.

## Testes de banco — `supabase/tests/`
- Scripts SQL que rodam **no próprio banco, dentro de `begin ... rollback`**: aplicam a migração,
  simulam usuários (`set local role authenticated` + `request.jwt.claims`) e conferem o isolamento.
  Nada persiste. Só depois de passar a migração é aplicada de verdade (com backup lógico antes).
- Cada teste termina com uma linha de resultado `ok`/`FALHOU` por cenário.

## Backup lógico
Antes de cada migração: exportação de todas as tabelas `public` em JSON para uma pasta local
fora do git (`PROJETO BALCAO IMOBILIARIO/backups/AAAA-MM-DD/`). Contém dados pessoais: não versionar.
