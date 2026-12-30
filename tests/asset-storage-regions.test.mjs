import assert from "node:assert/strict";
import { test } from "node:test";
import nextConfig from "../next.config.ts";
import { createArticleAssetUploadRequest } from "../src/lib/aws/article-asset-presign.ts";
import { isPresignResponse } from "../src/lib/news/article-asset-upload.ts";
import { resolveAssetStorageLocation } from "../src/lib/news/asset-storage-policy.ts";

const key = "news/quarantine/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222/original";
const image = { objectKey: key, contentType: "image/webp", byteSize: 42 };
const credentials = { accessKeyId: "test-access-key", secretAccessKey: "test-secret-key" };
const site = "https://bdag.community";
const local = "http://localhost:3011";
const regions = ["eu-central-1", "eu-north-1"];

test("CSP permits exactly the two regional S3 upload origins", async () => {
  const headers = (await nextConfig.headers()).flatMap((rule) => rule.headers);
  const policy = headers.find(({ key }) => key === "Content-Security-Policy").value;
  const connect = policy.split("; ").find((part) => part.startsWith("connect-src "));
  assert.deepEqual(
    connect.split(" ").filter((source) => source.includes("amazonaws")),
    regions.map((region) => `https://s3.${region}.amazonaws.com`),
  );
});

for (const region of regions) {
  for (const [env, origin] of [["production", site], ["development", local]]) {
    test(`${env} ${region} signs a browser-accepted path-style quarantine PUT only for its site`, async () => {
      const bucket = `bdag-community-assets-${env}-123456789012-${region}`;
      const location = resolveAssetStorageLocation(env, region, bucket);
      assert.deepEqual(location, { storageEnvironment: env, region, bucket });
      const upload = await createArticleAssetUploadRequest(image, { ...location, ...credentials }, 90);
      const url = new URL(upload.url);
      assert.equal(url.origin, `https://s3.${region}.amazonaws.com`);
      assert.equal(url.pathname, `/${bucket}/${key}`);
      assert.equal(url.searchParams.get("X-Amz-Credential").split("/")[2], region);
      const accepted = { ok: true, upload };
      assert.ok(isPresignResponse(accepted, origin));
      assert.equal(isPresignResponse(accepted, origin === site ? local : site), false);
      for (const badUrl of [
        upload.url.replace("https:", "http:"),
        upload.url.replace("amazonaws.com", "amazonaws.com.example.com"),
        upload.url.replace("amazonaws.com", "amazonaws.com:8443"),
        upload.url.replace("https://", "https://user@"),
        upload.url.replace(region, "us-east-1"),
        upload.url.replace(region, regions.find((other) => other !== region)),
        upload.url.replace(bucket, "other-bucket"),
        upload.url.replace("/quarantine/", "/published/"),
        "invalid-url",
      ]) {
        assert.equal(isPresignResponse({ ok: true, upload: { ...upload, url: badUrl } }, origin), false);
      }
      for (const change of [{ method: "POST" }, { byteSize: 43 }, { headers: {} }]) {
        assert.equal(isPresignResponse({ ok: true, upload: { ...upload, ...change } }, origin), false);
      }
    });
  }
}

test("storage config and signer reject cross-region, cross-site and unapproved buckets", async () => {
  const production = "bdag-community-assets-production-123456789012-eu-north-1";
  for (const [storageEnvironment, region, bucket] of [
    ["production", "eu-central-1", production],
    ["development", "eu-north-1", production],
    ["production", "eu-north-1", production.replace("123456789012", "1234")],
    ["production", "eu-west-1", production.replace("eu-north-1", "eu-west-1")],
    ["staging", "eu-north-1", production.replace("production", "staging")],
    ["production", "eu-north-1", production + "-other"],
  ]) {
    assert.equal(resolveAssetStorageLocation(storageEnvironment, region, bucket), null);
    await assert.rejects(
      createArticleAssetUploadRequest(image, { ...credentials, storageEnvironment, region, bucket }, 90),
      /configuration is invalid/,
    );
  }
});
