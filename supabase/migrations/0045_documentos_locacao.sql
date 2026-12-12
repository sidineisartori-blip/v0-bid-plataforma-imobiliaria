-- 0045: tipos de documento do contrato de locação (preparação da migração da Superlógica).
-- Só amplia a lista de tipos aceitos; nenhum documento existente muda. A tabela, o gatilho
-- de vínculo e a RLS de documentos (0026) já cobrem contrato_id e ficam como estão.
alter table public.documentos drop constraint documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check check (tipo in (
  'matricula_atualizada', 'certidoes_proprietario', 'docs_comprador', 'contrato_elaborado',
  'contrato_assinado', 'registro_cartorio', 'comprovante', 'outro',
  -- novos (locação)
  'docs_inquilino', 'docs_fiador', 'docs_proprietario', 'apolice_seguro', 'garantia',
  'laudo_vistoria', 'termo_chaves', 'aditivo'
));
