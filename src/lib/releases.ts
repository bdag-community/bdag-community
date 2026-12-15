const ORGANISATION = "bdag-community";
const REPOSITORY = "bdag-stack-releases";
const GITHUB_RELEASES = `https://api.github.com/repos/${ORGANISATION}/${REPOSITORY}/releases`;

export const COMMUNITY_GITHUB_URL = `https://github.com/${ORGANISATION}`;
export const COMMUNITY_CONTRIBUTING_URL = `${COMMUNITY_GITHUB_URL}/bdag-community/blob/develop/CONTRIBUTING.md`;
export const RELEASE_INDEX_URL = `${COMMUNITY_GITHUB_URL}/${REPOSITORY}/releases`;
export const STACK_SOURCE_URL = `${COMMUNITY_GITHUB_URL}/bdag-stack-source`;
export const RELEASE_REVALIDATE_SECONDS = 600;

type Architecture = "amd64" | "arm64";
type CheckedArchive = {
  kind: Architecture | "source";
  url: string;
  checksumUrl: string;
};

export type ReleaseDownload = CheckedArchive | {
  kind: "source";
  url: string;
  digest: string;
};

export type NodeRelease = {
  tag: string;
  title: string;
  version: string;
  publishedAt: string;
  url: string;
  downloads: ReleaseDownload[];
  qualification: string;
  installer: { url: string; downloads: CheckedArchive[] } | null;
  verification: { manifest: string; signature: string; key: string } | null;
};

type Asset = { url: string; digest?: string };
type Published = {
  tag: string;
  publishedAt: string;
  assets: Map<string, Asset>;
  name: unknown;
  body: unknown;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function readPublished(value: unknown): Published | null {
  const release = asRecord(value);
  if (!release || release.draft !== false || release.prerelease !== false) return null;
  const { tag_name: tag, published_at: publishedAt, name, body } = release;
  if (typeof tag !== "string" || !/^(?:stack|bdagrig)-v\d+\.\d+\.\d+(?:\+[\w.-]+)?$/.test(tag)) return null;
  if (typeof publishedAt !== "string" || !Number.isFinite(Date.parse(publishedAt))) return null;

  const assets = new Map<string, Asset>();
  for (const entry of Array.isArray(release.assets) ? release.assets : []) {
    const asset = asRecord(entry);
    if (!asset || asset.state !== "uploaded" || typeof asset.name !== "string") continue;
    const url = `${RELEASE_INDEX_URL}/download/${tag}/${asset.name}`;
    if (asset.browser_download_url !== url) continue;
    const digest = typeof asset.digest === "string"
      ? /^sha256:((?!0{64}$)[a-f0-9]{64})$/.exec(asset.digest)?.[1]
      : undefined;
    assets.set(asset.name, { url, digest });
  }
  return { tag, publishedAt, assets, name, body };
}

function linuxDownloads(release: Published, installer: boolean): CheckedArchive[] {
  const downloads: CheckedArchive[] = [];
  for (const kind of ["amd64", "arm64"] as const) {
    const file = installer
      ? `${release.tag}-linux-${kind}.tar.gz`
      : `pool-stack-docker-${release.tag}-linux-${kind}.zip`;
    const archive = release.assets.get(file);
    const checksum = release.assets.get(`${file}.sha256`);
    if (archive && checksum) downloads.push({ kind, url: archive.url, checksumUrl: checksum.url });
  }
  return downloads;
}

function readStack(release: Published, entries: Published[]): NodeRelease {
  const { tag, name, publishedAt, assets, body } = release;
  const version = tag.slice("stack-".length);
  const downloads: ReleaseDownload[] = linuxDownloads(release, false);
  const file = `bdag-community-${tag}-source.zip`;
  const source = assets.get(file);
  const checksum = assets.get(`${file}.sha256`);
  // Only the source archive may use GitHub's digest instead of a sidecar.
  if (source && checksum) {
    downloads.push({ kind: "source", url: source.url, checksumUrl: checksum.url });
  } else if (source?.digest) {
    downloads.push({ kind: "source", url: source.url, digest: source.digest });
  }

  const manifest = assets.get("release-auth-manifest.json")?.url;
  const signature = assets.get("release-auth-manifest.json.sig")?.url;
  const key = assets.get("release-key.pem")?.url;
  const cli = entries.find(entry => entry.tag === `bdagrig-${version}`);
  const cliDownloads = cli ? linuxDownloads(cli, true) : [];

  // Show the publisher's qualification beside the downloads. Render it as text.
  const qualification = typeof body === "string"
    ? body.split(/^#{1,6}[ \t]+Qualification[ \t]*\r?$/mi)[1]?.split(/^#{1,6}[ \t]/m)[0]?.trim() ?? ""
    : "";

  return {
    tag,
    title: typeof name === "string" && name.trim() ? name : version,
    version,
    publishedAt,
    url: `${RELEASE_INDEX_URL}/tag/${tag}`,
    downloads,
    qualification,
    installer: cli && cliDownloads.length && manifest && signature && key
      ? { url: `${RELEASE_INDEX_URL}/tag/${cli.tag}`, downloads: cliDownloads }
      : null,
    verification: manifest && signature && key ? { manifest, signature, key } : null,
  };
}

async function readGithub(suffix: string): Promise<unknown> {
  try {
    const response = await fetch(`${GITHUB_RELEASES}${suffix}`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: RELEASE_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(4_000),
      redirect: "error",
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export async function getReleaseCatalog() {
  // GitHub has one "Latest" per repository, shared by Stack and the installer.
  const [preferred, list] = await Promise.all([readGithub("/latest"), readGithub("?per_page=20")]);
  const latest = readPublished(preferred);
  const entries = Array.isArray(list)
    ? list.map(readPublished).filter(entry => entry !== null)
    : [];
  if (latest && !entries.some(entry => entry.tag === latest.tag)) entries.push(latest);
  const stacks = entries.filter(entry => entry.tag.startsWith("stack-"))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const selected = latest?.tag.startsWith("stack-") ? latest : stacks[0];
  return {
    latest: selected ? readStack(selected, entries) : null,
    history: Array.isArray(list) ? stacks.map(stack => readStack(stack, entries)) : null,
  };
}

export async function getLatestRelease(): Promise<NodeRelease | null> {
  return (await getReleaseCatalog()).latest;
}
