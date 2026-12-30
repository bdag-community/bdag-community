import {
  isAssetStorageEnvironment,
  type AssetStorageEnvironment,
} from "./article-asset-policy.ts";

export const ASSET_SITE_ORIGINS = {
  development: "http://localhost:3011",
  production: "https://bdag.community",
} as const;

export const ASSET_UPLOAD_ORIGINS = {
  "eu-central-1": "https://s3.eu-central-1.amazonaws.com",
  "eu-north-1": "https://s3.eu-north-1.amazonaws.com",
} as const;

export type AssetStorageLocation = {
  storageEnvironment: AssetStorageEnvironment;
  region: keyof typeof ASSET_UPLOAD_ORIGINS;
  bucket: string;
};

// Match the entire bucket name before using any of its fields for routing.
export function parseAssetBucket(bucket: string): AssetStorageLocation | null {
  const match = /^bdag-community-assets-([a-z]+)-[0-9]{12}-([a-z0-9-]+)$/.exec(bucket);
  if (!match) return null;
  const [, storageEnvironment, region] = match;
  if (
    !isAssetStorageEnvironment(storageEnvironment) ||
    (region !== "eu-central-1" && region !== "eu-north-1")
  ) {
    return null;
  }
  return { storageEnvironment, region, bucket };
}

export function resolveAssetStorageLocation(
  storageEnvironment: string,
  region: string,
  bucket: string,
): AssetStorageLocation | null {
  const location = parseAssetBucket(bucket);
  if (
    !location ||
    location.storageEnvironment !== storageEnvironment ||
    location.region !== region
  ) {
    return null;
  }
  return location;
}
