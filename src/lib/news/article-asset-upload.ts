import {
  isArticleAssetByteSizeAllowed,
  isArticleAssetContentType,
  isArticleAssetObjectKey,
} from "./article-asset-policy.ts";
import {
  ASSET_SITE_ORIGINS,
  ASSET_UPLOAD_ORIGINS,
  parseAssetBucket,
} from "./asset-storage-policy.ts";
import type { ArticleAssetUploadRequest } from "../aws/article-asset-presign.ts";

type PresignResponse = { ok: true; upload: ArticleAssetUploadRequest };

/** All public and administrative cover uploads use the same path-style S3 PUT. */
export function isPresignResponse(
  value: unknown,
  siteOrigin: string = window.location.origin,
): value is PresignResponse {
  if (!value || typeof value !== "object") return false;
  const { ok, upload } = value as Partial<PresignResponse>;
  if (
    ok !== true ||
    upload?.method !== "PUT" ||
    typeof upload.url !== "string" ||
    !isArticleAssetByteSizeAllowed(upload.byteSize) ||
    upload.headers?.["If-None-Match"] !== "*" ||
    !isArticleAssetContentType(upload.headers["Content-Type"]) ||
    upload.headers["Content-Length"] !== String(upload.byteSize)
  ) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(upload.url);
  } catch {
    return false;
  }
  const [, bucket, ...key] = url.pathname.split("/");
  const location = parseAssetBucket(bucket);
  return (
    location !== null &&
    siteOrigin === ASSET_SITE_ORIGINS[location.storageEnvironment] &&
    url.origin === ASSET_UPLOAD_ORIGINS[location.region] &&
    !url.username &&
    !url.password &&
    !url.hash &&
    isArticleAssetObjectKey(key.join("/"))
  );
}
