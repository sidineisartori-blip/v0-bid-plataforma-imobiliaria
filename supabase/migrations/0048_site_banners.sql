-- 0048 — Banners e vídeos da capa do site da imobiliária (W2). Aditiva.
-- Tabela nova + bucket novo "site". Nenhuma tabela, política ou bucket existente muda.

create table if not exists public.site_banners (
  id uuid primary key default gen_random_uuid(),
  corretor_id uuid not null default auth.uid() references public.corretores(id) on delete cascade,
  tipo text not null check (tipo in ('imagem', 'video')),
  midia_url text not null check (midia_url ~ '^https://'),
  titulo text check (char_length(titulo) <= 80),
  subtitulo text check (char_length(subtitulo) <= 160),
  botao text check (botao in ('ver_imoveis', 'anunciar', 'whatsapp', 'link')),
  link text check (link is null or link ~ '^https://'),
  ordem integer not null default 0,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists site_banners_corretor_idx on public.site_banners (corretor_id, ordem);

alter table public.site_banners enable row level security;
revoke all on public.site_banners from anon;

create policy site_banners_dono_le on public.site_banners
  for select to authenticated using (corretor_id = (select auth.uid()));
create policy site_banners_dono_insere on public.site_banners
  for insert to authenticated with check (corretor_id = (select auth.uid()));
create policy site_banners_dono_altera on public.site_banners
  for update to authenticated using (corretor_id = (select auth.uid())) with check (corretor_id = (select auth.uid()));
create policy site_banners_dono_apaga on public.site_banners
  for delete to authenticated using (corretor_id = (select auth.uid()));

-- Leitura pública só dos banners ativos de um site ligado (mesmo princípio da 0047)
create or replace function public.site_banners_publicos(p_slug text)
returns table (id uuid, tipo text, midia_url text, titulo text, subtitulo text, botao text, link text)
language sql stable security definer set search_path = '' as $$
  select b.id, b.tipo, b.midia_url, b.titulo, b.subtitulo, b.botao, b.link
  from public.site_banners b
  join public.corretores c on c.id = b.corretor_id
  where c.slug = p_slug and c.is_active and c.site_ativo and b.ativo
  order by b.ordem, b.created_at
  limit 8
$$;
revoke all on function public.site_banners_publicos(text) from public;
grant execute on function public.site_banners_publicos(text) to anon, authenticated;

-- Bucket público para as mídias do site (fotos até 25 MB, vídeos MP4/WebM)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'])
on conflict (id) do nothing;

create policy site_midia_leitura on storage.objects
  for select using (bucket_id = 'site');
create policy site_midia_envio on storage.objects
  for insert to authenticated with check (bucket_id = 'site' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy site_midia_apaga on storage.objects
  for delete to authenticated using (bucket_id = 'site' and owner = (select auth.uid()));
