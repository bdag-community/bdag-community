import "server-only";

import type { AssetStorageEnvironment } from "@/lib/news/article-asset-policy";
import {
  ASSET_SITE_ORIGINS,
  resolveAssetStorageLocation,
} from "@/lib/news/asset-storage-policy";
import type { ArticleAssetS3Config } from "./article-asset-presign";

export type ArticleAssetRuntimeConfig = {
  storageEnvironment: AssetStorageEnvironment;
  expectedOrigin: string;
  capabilitySecret: string;
  s3: ArticleAssetS3Config;
};

export function loadArticleAssetRuntimeConfig(): ArticleAssetRuntimeConfig | null {
  const location = resolveAssetStorageLocation(
    process.env.ASSET_STORAGE_ENVIRONMENT ?? "",
    process.env.ASSET_S3_REGION ?? "",
    process.env.ASSET_S3_BUCKET ?? "",
  );
  const accessKeyId = process.env.ASSET_S3_ACCESS_KEY_ID ?? "";
  const secretAccessKey = process.env.ASSET_S3_SECRET_ACCESS_KEY ?? "";
  const capabilitySecret =
    process.env.ASSET_CAPABILITY_HMAC_SECRET ?? "";

  if (!location || !accessKeyId || !secretAccessKey || capabilitySecret.length < 32) {
    return null;
  }

  return {
    storageEnvironment: location.storageEnvironment,
    expectedOrigin: ASSET_SITE_ORIGINS[location.storageEnvironment],
    capabilitySecret,
    s3: { ...location, accessKeyId, secretAccessKey },
  };
}
