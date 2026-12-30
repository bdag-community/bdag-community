"use client";

import { useState, type ReactNode } from "react";

/** Published derivatives or a same-origin, authenticated moderation preview. */
export function ManagedCover({
  src,
  alt,
  fallback,
  ...image
}: {
  src: string;
  alt: string;
  fallback?: ReactNode;
  srcSet?: string;
  sizes?: string;
  width: number;
  height: number;
  loading?: "eager" | "lazy";
  decoding?: "async";
  referrerPolicy?: "no-referrer";
  className: string;
}) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  if (failedSource === src) return fallback ?? null;

  return (
    // The server supplies the exact variants. Private previews must stay same-origin.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...image}
      src={src}
      alt={alt}
      onError={() => setFailedSource(src)}
      ref={(node) => {
        // The request can finish before React attaches the error handler.
        if (node?.complete && node.naturalWidth === 0) setFailedSource(src);
      }}
    />
  );
}
