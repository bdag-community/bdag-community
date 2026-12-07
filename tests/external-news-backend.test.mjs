import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

test("external News accepts absolute HTTP and HTTPS article links only", async () => {
  const { normalizeExternalNewsUrl } = await import("../src/lib/external-news-input.ts");
  assert.equal(normalizeExternalNewsUrl(" https://News.Example/story?utm_source=bdag "),
    "https://news.example/story?utm_source=bdag");
  assert.equal(normalizeExternalNewsUrl("http://news.example/article"), "http://news.example/article");
  for (const input of [
    "/articles/local", "//news.example/article", "https:news.example/story",
    "javascript:alert(1)", "data:text/html,unsafe", "file:///tmp/news",
    "https://user:pass@news.example/story", "https://news.example\\@elsewhere.example",
    "https://news.example/a\nb", "https://news.example/a b",
  ]) {
    assert.equal(normalizeExternalNewsUrl(input), null, input);
  }
});

test("only generated WebP filenames can be used as external News covers", async () => {
  const { isExternalNewsCoverPath } = await import("../src/lib/external-news-input.ts");
  const file = "80000000-0000-4000-8000-000000000001.webp";
  assert.ok(isExternalNewsCoverPath(file));
  for (const input of [`../${file}`, `${file}.png`, `folder/${file}`, "https://example.com/file.webp", "x.webp"]) {
    assert.equal(isExternalNewsCoverPath(input), false, input);
  }
});

test("News cover links use a fresh URL after the public-cache defect", async () => {
  const { externalNewsCoverUrl } = await import("../src/lib/external-news-input.ts");
  assert.equal(
    externalNewsCoverUrl("80000000-0000-4000-8000-000000000001.webp"),
    "/api/external-news/cover/80000000-0000-4000-8000-000000000001.webp?v=2",
  );
});

test("the cover route scopes its server credential to a published entry and rechecks visibility", () => {
  const route = readFileSync(new URL("../src/app/api/external-news/cover/[file]/route.ts", import.meta.url), "utf8");
  assert.match(route, /\.eq\("cover_path", file\)\.eq\("is_published", true\)/);
  assert.match(route, /if \(published\.data\) \{[\s\S]*?getAdminSupabase\(\);\s*\} else \{[\s\S]*?getAdminSession\(\)[\s\S]*?getServerSupabase\(\)/);
  assert.match(route, /\.download\(file, \{\}, \{ cache: "no-store" \}\)[\s\S]*?current = await findPublished\(\)[\s\S]*?current\.data\?\.id !== published\.data\.id[\s\S]*?status: 404/);
});

test("external News database rules isolate drafts and protect referenced covers", () => {
  const schema = readFileSync(new URL("../supabase/migrations/20261207120000_external_news.sql", import.meta.url), "utf8");
  assert.match(schema, /alter table public\.external_news enable row level security/);
  assert.match(schema, /for select to anon, authenticated\s+using \(is_published\)/);
  assert.match(schema, /for insert to authenticated\s+with check \(\(select public\.is_admin\(\)\)\)/);
  assert.match(schema, /for update to authenticated\s+using \(\(select public\.is_admin\(\)\)\)\s+with check \(\(select public\.is_admin\(\)\)\)/);
  assert.match(schema, /'external-news-covers', 'external-news-covers', false, 768000/);
  assert.match(schema, /storage\.allow_only_operation\('storage\.object\.get_authenticated'\)/);
  assert.doesNotMatch(schema, /'storage\.object\.sign(?:_many)?'/);
  assert.match(schema, /on storage\.objects\s+for select to anon, authenticated[\s\S]*?from public\.external_news as item\s+where item\.cover_path = storage\.objects\.name and item\.is_published/);
  assert.match(schema, /on storage\.objects\s+for delete to authenticated[\s\S]*?and not exists \([\s\S]*?where item\.cover_path = storage\.objects\.name\s*\)/);
});
