begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(14);

insert into storage.objects (bucket_id, name)
values
  ('external-news-covers', '97000000-0000-4000-8000-000000000001.webp'),
  ('external-news-covers', '97000000-0000-4000-8000-000000000002.webp'),
  ('external-news-covers', '97000000-0000-4000-8000-000000000003.webp');

insert into public.external_news (id, title, article_url, cover_path, cover_alt, is_published, published_at)
values
  ('98000000-0000-4000-8000-000000000001', 'Published link', 'https://news.example/public',
   '97000000-0000-4000-8000-000000000001.webp', 'Published cover', true, now()),
  ('98000000-0000-4000-8000-000000000002', 'Draft link', 'https://news.example/draft',
   '97000000-0000-4000-8000-000000000002.webp', 'Draft cover', false, null);

select is((select public from storage.buckets where id = 'external-news-covers'),
  false, 'The cover bucket has no public shortcut');

set local role anon;
set local storage.operation = 'storage.object.get_authenticated';
select is((select count(*)::integer from public.external_news where id::text like '98000000-%'),
  1, 'Anonymous readers see only the published link');
select is((select count(*)::integer from storage.objects
  where bucket_id = 'external-news-covers' and name like '97000000-%'),
  1, 'Anonymous readers see only the published cover');
set local storage.operation = 'storage.object.sign';
select is((select count(*)::integer from storage.objects
  where bucket_id = 'external-news-covers' and name like '97000000-%'),
  0, 'Anonymous readers cannot sign a long-lived cover URL');
select throws_ok(
  $$insert into public.external_news (title, article_url) values ('Denied', 'https://news.example/anon')$$,
  '42501', 'permission denied for table external_news', 'Anonymous readers cannot create links');
reset role;

select set_config('request.jwt.claims', '{"app_metadata":{"admin":false}}', true);
set local role authenticated;
with changed as (
  update public.external_news set title = 'Denied' where id = '98000000-0000-4000-8000-000000000001'
  returning id
)
select is((select count(*)::integer from changed), 0, 'A signed-in reader cannot edit links');
select throws_ok(
  $$insert into public.external_news (title, article_url) values ('Denied', 'https://news.example/non-admin')$$,
  '42501', 'new row violates row-level security policy for table "external_news"',
  'A signed-in reader cannot create links');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('external-news-covers', '97000000-0000-4000-8000-000000000004.webp')$$,
  '42501', 'new row violates row-level security policy for table "objects"',
  'A signed-in reader cannot upload covers');
reset role;

select set_config('request.jwt.claims', '{"app_metadata":{"admin":true}}', true);
set local role authenticated;
select is((select count(*)::integer from public.external_news where id::text like '98000000-%'),
  2, 'An admin can read published and draft links');
select lives_ok(
  $$insert into public.external_news (title, article_url) values ('Admin draft', 'https://news.example/admin')$$,
  'An admin can create a draft');
-- Model the Storage API transaction flags on disposable fixture rows only.
set local storage.operation = 'storage.object.delete_many';
set local storage.allow_delete_query = 'true';
with removed as (
  delete from storage.objects where bucket_id = 'external-news-covers'
  and name = '97000000-0000-4000-8000-000000000001.webp' returning id
)
select is((select count(*)::integer from removed), 0, 'Cleanup cannot remove a referenced cover');
with removed as (
  delete from storage.objects where bucket_id = 'external-news-covers'
  and name = '97000000-0000-4000-8000-000000000003.webp' returning id
)
select is((select count(*)::integer from removed), 1, 'An admin can remove an unreferenced cover');
with changed as (
  update public.external_news set is_published = false, published_at = null
  where id = '98000000-0000-4000-8000-000000000001' returning id
)
select is((select count(*)::integer from changed), 1, 'An admin can unpublish a link');
reset role;

select set_config('request.jwt.claims', '{}', true);
set local role anon;
set local storage.operation = 'storage.object.get_authenticated';
select is((select count(*)::integer from storage.objects
  where bucket_id = 'external-news-covers' and name like '97000000-%'),
  0, 'Unpublishing revokes public cover reads');
reset role;

select * from finish();
rollback;
