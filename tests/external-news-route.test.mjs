import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match.js";
import nextConfig from "../next.config.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("News has a navigation entry alongside Articles", () => {
  const content = read("../src/lib/content/site.ts");
  assert.match(content, /label: "News", href: "\/news"/);
  assert.match(content, /label: "Articles", href: "\/articles"/);
});

test("News links readers to the publisher and distinguishes an empty archive from an outage", () => {
  const page = read("../src/app/(public)/news/page.tsx");
  assert.match(page, /getPublishedExternalNews\(\)/);
  assert.match(page, /posts === null/);
  assert.match(page, /posts\.length === 0/);
  assert.match(page, /href=\{post\.article_url\}/);
  assert.match(page, /target="_blank"\s+rel="noopener noreferrer"/);
});

test("News cover responses override the public asset cache policy", async () => {
  const rules = await nextConfig.headers();
  const cacheControl = (pathname) => rules
    .filter(({ source }) => getPathMatch(source)(pathname))
    .flatMap(({ headers }) => headers)
    .findLast(({ key }) => key.toLowerCase() === "cache-control")?.value;

  assert.equal(
    cacheControl("/api/external-news/cover/2277799a-f162-4e53-aba0-9602fddb6b46.webp"),
    "private, no-store, max-age=0",
  );
  assert.match(cacheControl("/logo.svg"), /^public, max-age=86400/);
  assert.match(cacheControl("/guides/assets/cover.png"), /^public, max-age=86400/);
});
