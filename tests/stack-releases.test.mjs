import assert from "node:assert/strict";
import test from "node:test";
import * as releases from "../src/lib/releases.ts";
const { getLatestRelease, getReleaseCatalog } = releases;

const repo = "https://github.com/bdag-community/bdag-stack-releases";
const tag = "stack-v0.1.0";
const runtime = "pool-stack-docker-stack-v0.1.0-linux-amd64.zip";
const source = "bdag-community-stack-v0.1.0-source.zip";

function asset(name, overrides = {}) {
  return { name, state: "uploaded", browser_download_url: `${repo}/releases/download/${tag}/${name}`, ...overrides };
}

const published = {
  tag_name: tag,
  name: "BDAG Community Stack v0.1.0",
  draft: false,
  prerelease: false,
  published_at: "2026-11-20T11:39:35Z",
  body: "## Qualification\n\nThe arm64 checks ran under emulation.\n\n## Credits\n\nThank you.",
  assets: [
    asset(runtime), asset(`${runtime}.sha256`),
    asset(source), asset(`${source}.sha256`),
    asset("pool-stack-docker-stack-v0.1.0-linux-arm64.zip", {
      browser_download_url: "https://example.com/arm64.zip",
    }),
  ],
};

test("shows only downloads with a matching checksum and the publisher's qualification", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json(published));
  const release = await getLatestRelease();

  assert.equal(fetch.mock.calls[0].arguments[0], "https://api.github.com/repos/bdag-community/bdag-stack-releases/releases/latest");
  assert.equal(fetch.mock.calls[0].arguments[1].next.revalidate, 600);
  assert.equal(release.version, "v0.1.0");
  assert.equal(release.qualification, "The arm64 checks ran under emulation.");
  assert.deepEqual(release.downloads.map(({ kind }) => kind), ["amd64", "source"]);
  assert.equal(release.downloads[0].checksumUrl, `${repo}/releases/download/${tag}/${runtime}.sha256`);
});

test("release history excludes drafts, prereleases, and ambiguous release tags", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json([
    { ...published, draft: true },
    { ...published, prerelease: true },
    { ...published, tag_name: "../latest" },
    published,
  ]));
  assert.deepEqual((await getReleaseCatalog()).history.map(({ tag }) => tag), [tag]);
});

test("latest release is unavailable when GitHub errors or marks it as a prerelease", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  assert.equal(await getLatestRelease(), null);
  assert.equal((await getReleaseCatalog()).history, null);
  fetch.mock.mockImplementation(async () => Response.json({ ...published, prerelease: true }));
  assert.equal(await getLatestRelease(), null);
});

const stackTag = "stack-v0.2.0";
const cliTag = "bdagrig-v0.2.0";
const sourceName = `bdag-community-${stackTag}-source.zip`;

function releaseFiles(tag, names) {
  return {
    ...published,
    tag_name: tag,
    name: tag,
    published_at: "2026-12-15T00:00:00Z",
    assets: names.map(name => asset(name, { browser_download_url: `${repo}/releases/download/${tag}/${name}` })),
  };
}

const stack = releaseFiles(stackTag, [
  ...["amd64", "arm64"].flatMap(cpu => [".zip", ".zip.sha256"].map(ext => `pool-stack-docker-${stackTag}-linux-${cpu}${ext}`)),
  "bootstrap.sh", "release-key.pem", "release-auth-manifest.json", "release-auth-manifest.json.sig", sourceName,
]);
const installer = releaseFiles(cliTag, ["amd64", "arm64"].flatMap(cpu =>
  [".tar.gz", ".tar.gz.sha256"].map(ext => `${cliTag}-linux-${cpu}${ext}`)));

function github(t, latest, history) {
  return t.mock.method(globalThis, "fetch", async url => Response.json(url.endsWith("/latest") ? latest : history));
}

test("a CLI marked latest cannot hide the latest published stable Stack", async t => {
  const fetch = github(t, installer, [installer, published, { ...stack, tag_name: "stack-v3.0.0", prerelease: true }, stack]);
  const { latest, history } = await getReleaseCatalog();
  assert.equal(fetch.mock.calls.length, 2);
  assert.equal(latest.tag, stackTag);
  assert.deepEqual(latest.installer.downloads.map(f => f.kind), ["amd64", "arm64"]);
  assert.equal(latest.installer.url, `${repo}/releases/tag/${cliTag}`);
  assert.deepEqual(history.map(r => r.tag), [stackTag, tag]);
});

test("pair only the same stable installer, even if another version is newer", async t => {
  const other = { ...installer, tag_name: "bdagrig-v0.3.0" };
  github(t, stack, [stack, other, { ...installer, draft: true }, { ...installer, prerelease: true }]);
  const current = await getLatestRelease();
  assert.equal(current.tag, stackTag);
  assert.equal(current.installer, null);
});

test("a version-mismatched runtime or untrusted installer URL cannot become a download", async t => {
  const misleading = releaseFiles(stackTag, [runtime, runtime + ".sha256", "release-key.pem"]);
  const wrongOrigin = { ...installer, assets: installer.assets.map(a => ({ ...a, browser_download_url: "https://example.org/" + a.name })) };
  const fetch = github(t, misleading, [misleading, installer]);
  const current = await getLatestRelease();
  assert.deepEqual(current.downloads, []);
  assert.equal(current.installer, null);
  assert.equal(current.verification, null);
  fetch.mock.mockImplementation(async url => Response.json(url.endsWith("/latest") ? stack : [stack, wrongOrigin]));
  assert.equal((await getLatestRelease()).installer, null);
});

test("a source ZIP without a checksum file needs an exact GitHub SHA-256 digest", async t => {
  const digest = "1234abcd".repeat(8);
  const saved = { ...stack, assets: stack.assets.map(a => a.name === sourceName ? { ...a, digest: "sha256:" + digest } : a) };
  github(t, saved, [saved, installer]);
  const current = await getLatestRelease();
  assert.deepEqual(current.downloads.map(f => f.kind), ["amd64", "arm64", "source"]);
  assert.equal(current.downloads[2].digest, digest);
  assert.equal(current.verification.signature, `${repo}/releases/download/${stackTag}/release-auth-manifest.json.sig`);
});

test("do not infer a source checksum from a manifest or allow an installer without sidecars", async t => {
  const bad = { ...stack, assets: stack.assets.map(a => ({ ...a, digest: "sha256:abcdef" })) };
  github(t, bad, [bad, { ...installer, assets: installer.assets.filter(a => !a.name.endsWith(".sha256")) }]);
  const current = await getLatestRelease();
  assert.deepEqual(current.downloads.map(f => f.kind), ["amd64", "arm64"]);
  assert.equal(current.installer, null);
});

test("respect GitHub's preferred stable Stack even when another tag has a later date", async t => {
  github(t, published, [stack, installer, published]);
  assert.equal((await getLatestRelease()).tag, tag);
});

test("either public API can still supply a stable Stack if the other fails", async t => {
  const fetch = github(t, null, [installer, published]);
  assert.equal((await getLatestRelease()).tag, tag);
  fetch.mock.mockImplementation(async url => Response.json(url.endsWith("/latest") ? published : null));
  const { latest, history } = await getReleaseCatalog();
  assert.equal(latest.tag, tag);
  assert.equal(history, null);
});
