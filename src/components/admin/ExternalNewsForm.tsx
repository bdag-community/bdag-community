"use client";

import { useActionState, useState } from "react";
import {
  createExternalNewsAction,
  updateExternalNewsAction,
  type NewsActionState,
} from "@/app/(admin)/admin/external-news/actions";
import { Button } from "@/components/ui/Button";
import { FIELD_BASE, Input, Textarea } from "@/components/ui/Input";
import type { ExternalNewsItem } from "@/lib/external-news";
import { EXTERNAL_NEWS_COVER_MAX_BYTES } from "@/lib/external-news-input";

const labelClass = "block text-sm text-on-surface-variant";
const helpClass = "text-xs text-on-surface-variant";

export function ExternalNewsForm({ item }: { item?: ExternalNewsItem }) {
  const action = item ? updateExternalNewsAction.bind(null, item.id) : createExternalNewsAction;
  const [state, submit, pending] = useActionState<NewsActionState, FormData>(action, null);
  const [title, setTitle] = useState(item?.title ?? "");
  const [url, setUrl] = useState(item?.article_url ?? "");
  const [summary, setSummary] = useState(item?.summary ?? "");
  const [alt, setAlt] = useState(item?.cover_alt ?? "");
  const [status, setStatus] = useState(item?.is_published ? "on" : "off");
  const [coverTooLarge, setCoverTooLarge] = useState(false);

  return (
    <form action={submit} className="max-w-2xl space-y-5">
      <div className="space-y-1.5">
        <label htmlFor="external-news-title" className={labelClass}>Title</label>
        <Input
          id="external-news-title"
          name="title"
          required
          maxLength={200}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="external-news-url" className={labelClass}>Article URL</label>
        <Input
          id="external-news-url"
          name="article_url"
          type="url"
          required
          maxLength={2048}
          placeholder="https://"
          mono
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="external-news-summary" className={labelClass}>Summary (optional)</label>
        <Textarea
          id="external-news-summary"
          name="summary"
          rows={3}
          maxLength={1200}
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="external-news-cover" className={labelClass}>Cover image (optional)</label>
        {item?.cover_path && (
          // The server route serves the validated cover from the same origin.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/external-news/cover/${encodeURIComponent(item.cover_path)}`}
            alt={item.cover_alt ?? "Current cover"}
            className="max-h-48 max-w-full rounded-lg border border-border object-contain"
          />
        )}
        <Input
          id="external-news-cover"
          name="cover"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-invalid={coverTooLarge}
          aria-describedby={coverTooLarge ? "external-news-cover-limit" : "external-news-cover-help"}
          onChange={(event) =>
            setCoverTooLarge((event.target.files?.[0]?.size ?? 0) > EXTERNAL_NEWS_COVER_MAX_BYTES)
          }
        />
        <p id="external-news-cover-help" className={helpClass}>
          JPEG, PNG, or WebP up to 750 KiB.
          {item?.cover_path && " Leave empty to keep the current cover."}
        </p>
        {coverTooLarge && (
          <p id="external-news-cover-limit" role="alert" className="text-sm text-error">
            Choose a cover image no larger than 750 KiB.
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="external-news-cover-alt" className={labelClass}>Image description</label>
        <Input
          id="external-news-cover-alt"
          name="cover_alt"
          maxLength={300}
          required={Boolean(item?.cover_path)}
          aria-describedby="external-news-cover-alt-help"
          value={alt}
          onChange={(event) => setAlt(event.target.value)}
        />
        <p id="external-news-cover-alt-help" className={helpClass}>
          Required for a cover image. Describe what it shows for screen reader users.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="external-news-status" className={labelClass}>Status</label>
        <select
          id="external-news-status"
          name="is_published"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className={FIELD_BASE}
        >
          <option value="off">Draft</option>
          <option value="on">Published</option>
        </select>
      </div>

      {state && (
        <p role="alert" className="text-sm text-error">{state.error}</p>
      )}

      <Button type="submit" disabled={pending || coverTooLarge}>
        {pending ? "Saving…" : "Save news link"}
      </Button>
    </form>
  );
}
