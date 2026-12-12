-- Reverte 0045. Só funciona se nenhum documento usar os tipos novos (trocar para 'outro' antes, com cópia).
alter table public.documentos drop constraint documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check check (tipo in (
  'matricula_atualizada', 'certidoes_proprietario', 'docs_comprador', 'contrato_elaborado',
  'contrato_assinado', 'registro_cartorio', 'comprovante', 'outro'));
