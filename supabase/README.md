# Banco de dados (Supabase)

## Migrações — `supabase/migrations/`
- Arquivos numerados: `0002_organizacoes.sql`, `0003_org_id.sql`, ... Um arquivo por mudança.
- Toda migração é **aditiva** e acompanha um arquivo de reversão `NNNN_..._reverter.sql`.
- Cabeçalho obrigatório: objetivo, data em que foi aplicada e por quem autorizada.
- `0001_baseline.sql`: esquema `public` antes da Fase 1 (43 tabelas, 55 políticas, 12 funções, 7 gatilhos, 65 índices), exportado em 2026-12-02 pelo **MCP do Supabase** (`.mcp.json` na pasta do projeto, OAuth, restrito ao projeto). Documental: não reexecutar. Os SQLs avulsos na raiz documentam o histórico até aqui.

## Tipos — `shared/supabase/database.types.ts`
Gerados pelo MCP (`generate_typescript_types`). Regenerar a cada migração que mude o esquema; não editar à mão.

## Testes de banco — `supabase/tests/`
- Scripts SQL que rodam **no próprio banco, dentro de `begin ... rollback`**: aplicam a migração,
  simulam usuários (`set local role authenticated` + `request.jwt.claims`) e conferem o isolamento.
  Nada persiste. Só depois de passar a migração é aplicada de verdade (com backup lógico antes).
- Cada teste termina com uma linha de resultado `ok`/`FALHOU` por cenário.

## Backup lógico
Antes de cada migração: exportação de todas as tabelas `public` em JSON para uma pasta local
fora do git (`PROJETO BALCAO IMOBILIARIO/backups/AAAA-MM-DD/`). Contém dados pessoais: não versionar.
