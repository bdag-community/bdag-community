-- External news links are independent of the community article CMS.
create table if not exists public.external_news (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  article_url text not null unique check (
    octet_length(article_url) <= 2048
    and article_url ~ '^https?://[^/?#@[:space:]]+([/?#][^[:space:]]*)?$'
  ),
  summary text check (char_length(summary) <= 1200),
  cover_path text unique check (
    cover_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$'
  ),
  cover_alt text check (char_length(btrim(cover_alt)) between 1 and 300),
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (is_published = (published_at is not null)),
  check ((cover_path is null) = (cover_alt is null))
);

create index if not exists external_news_published_idx
  on public.external_news (published_at desc, id desc) where is_published;

drop trigger if exists external_news_set_updated_at on public.external_news;
create trigger external_news_set_updated_at
before update on public.external_news
for each row execute function public.set_updated_at();

alter table public.external_news enable row level security;
revoke all on table public.external_news from anon, authenticated, service_role, public;
grant select on table public.external_news to anon, authenticated;
grant insert, update on table public.external_news to authenticated;

drop policy if exists "external news published read" on public.external_news;
create policy "external news published read" on public.external_news
for select to anon, authenticated
using (is_published);

drop policy if exists "external news admin read" on public.external_news;
create policy "external news admin read" on public.external_news
for select to authenticated
using ((select public.is_admin()));

drop policy if exists "external news admin insert" on public.external_news;
create policy "external news admin insert" on public.external_news
for insert to authenticated
with check ((select public.is_admin()));

drop policy if exists "external news admin update" on public.external_news;
create policy "external news admin update" on public.external_news
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('external-news-covers', 'external-news-covers', false, 768000, array['image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "external news published cover read" on storage.objects;
create policy "external news published cover read" on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'external-news-covers'
  and storage.allow_only_operation('storage.object.get_authenticated')
  and exists (
    select 1 from public.external_news as item
    where item.cover_path = storage.objects.name and item.is_published
  )
);

drop policy if exists "external news admin cover read" on storage.objects;
create policy "external news admin cover read" on storage.objects
for select to authenticated
using (
  bucket_id = 'external-news-covers'
  and (select public.is_admin())
  and storage.allow_any_operation(array[
    'storage.object.get_authenticated', 'storage.object.delete', 'storage.object.delete_many'
  ])
);

drop policy if exists "external news admin cover insert" on storage.objects;
create policy "external news admin cover insert" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'external-news-covers'
  and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$'
  and (select public.is_admin())
);

-- A delayed or retried cleanup must never delete a cover still in use.
drop policy if exists "external news admin unused cover delete" on storage.objects;
create policy "external news admin unused cover delete" on storage.objects
for delete to authenticated
using (
  bucket_id = 'external-news-covers' and (select public.is_admin())
  and not exists (
    select 1 from public.external_news as item
    where item.cover_path = storage.objects.name
  )
);
