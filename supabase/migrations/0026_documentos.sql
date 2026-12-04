-- 0026 — Fase 3, Etapa 3: documentos do negocio, checklist salvo e arquivos privados
--        (FASE-3-PLANO 1.2, IMP-09, RSK-21, RSK-53)
--
-- * Bucket privado `documentos` (15 MB; PDF e imagens). Ninguem le direto do
--   storage: o servidor confere o acesso pela RLS de `documentos` e gera URL
--   assinada de curta duracao.
-- * Tabela `documentos`: ligada a UMA negociacao ou a UM contrato. Tipo em lista
--   fechada (as chaves do checklist + comprovante/outro). Na parceria, os dois
--   lados leem os documentos da parceria, so com dados liberados.
--   Remover = marcar removido_em (nada e apagado).
-- * Checklist: negociacoes.checklist (jsonb, ja existia e nunca era gravado)
--   passa a ser gravado pela tela (as 6 chaves que ja existem). O item tambem conta como feito quando ha
--   documento daquele tipo (a tela junta os dois).
-- * Buckets `chamados` e `vistorias` viram privados. A politica antiga de leitura
--   (bid_leitura_publica) continua; a nova politica RESTRICTIVE so deixa o proprio
--   autor ler direto. Os demais recebem URL assinada pelo servidor.
-- So aditiva. Reversao: supabase/reversao/0026_documentos.sql

-- 1. Bucket privado ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 15728640,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

update storage.buckets set public = false where id in ('chamados', 'vistorias');

create policy bid_privados_so_autor on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id not in ('chamados', 'vistorias', 'documentos') or owner = (select auth.uid()));
create policy bid_documentos_so_servidor on storage.objects as restrictive for insert to anon, authenticated
  with check (bucket_id <> 'documentos');

-- 2. Documentos ------------------------------------------------------------------
create table public.documentos (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizacoes(id) on delete cascade,
  tipo           text not null check (tipo in ('matricula_atualizada', 'certidoes_proprietario', 'docs_comprador',
                   'contrato_elaborado', 'contrato_assinado', 'registro_cartorio', 'comprovante', 'outro')),
  caminho        text not null unique check (length(caminho) between 10 and 400),
  nome_original  text not null check (length(nome_original) between 1 and 200),
  tamanho        bigint not null check (tamanho > 0 and tamanho <= 15728640),
  mime           text not null,
  hash_sha256    text not null check (hash_sha256 ~ '^[0-9a-f]{64}$'),
  enviado_por    uuid not null default auth.uid() references public.corretores(id) on delete set null,
  negociacao_id  uuid references public.negociacoes(id) on delete cascade,
  contrato_id    uuid references public.contratos(id) on delete cascade,
  parceria_id    uuid references public.parcerias(id) on delete set null,
  created_at     timestamptz not null default now(),
  removido_em    timestamptz,
  removido_por   uuid references public.corretores(id) on delete set null,
  check (num_nonnulls(negociacao_id, contrato_id) = 1)
);
create index documentos_negociacao_idx on public.documentos (negociacao_id) where removido_em is null;
create index documentos_contrato_idx on public.documentos (contrato_id) where removido_em is null;
create index documentos_parceria_idx on public.documentos (parceria_id) where removido_em is null;
create index documentos_org_idx on public.documentos (org_id);

-- org_id e parceria_id vem sempre do registro ligado (nao do cliente).
create function privado.tg_documento_vinculo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.org_id is distinct from old.org_id or new.tipo is distinct from old.tipo
       or new.caminho is distinct from old.caminho or new.nome_original is distinct from old.nome_original
       or new.tamanho is distinct from old.tamanho or new.mime is distinct from old.mime
       or new.hash_sha256 is distinct from old.hash_sha256 or new.enviado_por is distinct from old.enviado_por
       or new.negociacao_id is distinct from old.negociacao_id or new.contrato_id is distinct from old.contrato_id
       or new.parceria_id is distinct from old.parceria_id or new.created_at is distinct from old.created_at
       or (old.removido_em is not null and new.removido_em is distinct from old.removido_em) then
      raise exception 'Documento enviado nao muda; so pode ser removido.' using errcode = '42501';
    end if;
    if new.removido_em is not null and old.removido_em is null then
      new.removido_por := auth.uid();
    end if;
    return new;
  end if;

  if new.negociacao_id is not null then
    select n.org_id, n.parceria_id into new.org_id, new.parceria_id from public.negociacoes n where n.id = new.negociacao_id;
  else
    select c.org_id, c.parceria_id into new.org_id, new.parceria_id from public.contratos c where c.id = new.contrato_id;
  end if;
  if new.org_id is null then
    raise exception 'Registro ligado ao documento nao encontrado.' using errcode = 'P0001';
  end if;
  new.removido_em := null;
  new.removido_por := null;
  return new;
end $$;
revoke execute on function privado.tg_documento_vinculo() from public, anon, authenticated;
create trigger trg_documentos_vinculo before insert or update on public.documentos
  for each row execute function privado.tg_documento_vinculo();

alter table public.documentos enable row level security;
grant select, insert, update on public.documentos to authenticated;

-- Le quem ve o registro ligado (as politicas da negociacao/contrato decidem) ou
-- a outra parte da parceria com dados liberados.
create policy documentos_ler on public.documentos for select to authenticated
  using (
    (negociacao_id is not null and exists (select 1 from public.negociacoes n where n.id = documentos.negociacao_id))
    or (contrato_id is not null and exists (select 1 from public.contratos c where c.id = documentos.contrato_id))
    or privado.sou_parte_da_parceria(parceria_id)
  );
-- Envia quem ve o registro ligado e e membro ativo da organizacao dele.
create policy documentos_enviar on public.documentos for insert to authenticated
  with check (
    enviado_por = (select auth.uid())
    and privado.eh_membro_ativo(org_id, (select auth.uid()))
    and ((negociacao_id is not null and exists (select 1 from public.negociacoes n where n.id = documentos.negociacao_id))
      or (contrato_id is not null and exists (select 1 from public.contratos c where c.id = documentos.contrato_id)))
  );
-- Remove (marca removido_em) quem enviou, ou dono/gestor da organizacao.
create policy documentos_remover on public.documentos for update to authenticated
  using (removido_em is null and (enviado_por = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}')))
  with check (enviado_por = (select auth.uid()) or privado.tenho_papel(org_id, '{dono,gestor}'));

-- D5: ex-membro nao le nem altera (igual as tabelas do CRM na 0025)
create policy d5_ex_membro on public.documentos as restrictive for all to authenticated
  using (not (org_id = any (array(select privado.orgs_que_deixei()))))
  with check (not (org_id = any (array(select privado.orgs_que_deixei()))));

-- 3. Checklist salvo -------------------------------------------------------------
-- negociacoes.checklist ja existe (jsonb, objeto com 6 chaves: matricula_atualizada,
-- certidoes_proprietario, docs_comprador, contrato_elaborado, contrato_assinado,
-- registro_cartorio) e nunca era gravado. Nenhum dado muda aqui: so garante o formato.
alter table public.negociacoes add constraint negociacoes_checklist_objeto
  check (checklist is null or jsonb_typeof(checklist) = 'object');
