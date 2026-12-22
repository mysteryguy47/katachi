"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useController, type Control } from "react-hook-form";
import { Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { preparePhoto } from "@/lib/photo";
import { MAX_IMAGES, type ProductDraft, type ProductInput } from "@/lib/products/input";
import { PROBLEM } from "./use-change";

const MAX_VIDEO_MB = 100;

type Props = {
  control: Control<ProductDraft, unknown, ProductInput>;
  canUpload: boolean;
  onBusy: (busy: boolean) => void;
  /** Taken off again, so its file can go once the product is saved. */
  onDiscard: (url: string) => void;
};

export function PhotoPicker({ control, canUpload, onBusy, onDiscard }: Props) {
  const { field } = useController({ control, name: "images" });
  const images = field.value;
  // Uploads finish at their own pace, so they add to whatever is there then.
  const latest = useRef(images);
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState("");
  const [problems, setProblems] = useState<string[]>([]);

  const update = (next: typeof images) => {
    latest.current = next;
    field.onChange(next);
  };

  async function add(files: File[]) {
    const room = MAX_IMAGES - latest.current.length;
    const failed: string[] = files.length > room ? [`There’s room for ${MAX_IMAGES}, so the last ${files.length - room} weren’t added.`] : [];
    setProblems([]);
    onBusy(true);
    const { upload } = await import("@vercel/blob/client");
    const chosen = files.slice(0, room);
    for (const [i, file] of chosen.entries()) {
      const label = chosen.length > 1 ? `${i + 1} of ${chosen.length}` : "";
      const isVideo = /^video\//.test(file.type) || /\.(mp4|mov)$/i.test(file.name);
      try {
        if (isVideo && file.size > MAX_VIDEO_MB * 1024 * 1024) {
          failed.push(`${file.name} is over ${MAX_VIDEO_MB} MB.`);
          continue;
        }
        setProgress(`Getting ${label || file.name} ready…`);
        let body: Blob = file;
        if (!isVideo) {
          try {
            body = await preparePhoto(file);
          } catch {
            failed.push(`${file.name} couldn’t be opened as a photo.`);
            continue;
          }
        }
        const { url } = await upload(isVideo ? "products/video.mp4" : "products/photo.jpg", body, {
          access: "public",
          handleUploadUrl: "/api/admin/upload",
          clientPayload: isVideo ? "video" : "image",
          contentType: isVideo ? file.type || "video/mp4" : "image/jpeg",
          multipart: isVideo,
          onUploadProgress: ({ percentage }) => setProgress(`Uploading ${label || file.name}, ${Math.round(percentage)}%`),
        });
        update([...latest.current, { url, type: isVideo ? "video" : "image" }]);
      } catch (error) {
        console.error("Upload failed:", error);
        failed.push(`${file.name} didn’t upload. Check your connection and try it again.`);
      }
    }
    setProgress("");
    setProblems(failed);
    onBusy(false);
  }

  return (
    <div>
      {images.length > 0 && (
        <ul className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {images.map((image, i) => (
            <li key={image.url}>
              <div className="relative aspect-square overflow-hidden rounded-card bg-paper-soft">
                {image.type === "video" ? (
                  <span className="flex h-full items-center justify-center bg-navy-900 text-paper/75">
                    <Video className="h-7 w-7" strokeWidth={1.5} />
                  </span>
                ) : (
                  <Image src={image.url} alt={`Photo ${i + 1}`} fill sizes="(min-width: 640px) 170px, 45vw" className="object-cover" />
                )}
                <button
                  type="button"
                  aria-label={`Remove ${image.type === "video" ? "video" : "photo"} ${i + 1}`}
                  onClick={() => {
                    onDiscard(image.url);
                    update(images.filter((other) => other !== image));
                  }}
                  className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full bg-paper/90 text-ink hover:bg-paper"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {i === 0 ? (
                <p className="py-2 text-sm text-ink-faint">Shown first</p>
              ) : (
                <button
                  type="button"
                  onClick={() => update([image, ...images.filter((other) => other !== image)])}
                  className="py-2 text-sm text-ink-soft underline underline-offset-4 hover:text-ink"
                >
                  Show first
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!canUpload ? (
        <p className="max-w-lg leading-relaxed text-ink-soft">
          Photos can&rsquo;t be added until storage is connected. The Today page says how.
        </p>
      ) : (
        images.length < MAX_IMAGES && (
          <>
            <input
              ref={input}
              type="file"
              multiple
              accept="image/*,.heic,.heif,video/mp4,video/quicktime"
              className="sr-only"
              tabIndex={-1}
              aria-label="Choose photos or videos"
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = ""; // so the same one can be chosen again
                if (files.length > 0) void add(files);
              }}
            />
            <Button type="button" variant="outline" disabled={progress !== ""} onClick={() => input.current?.click()}>
              {images.length === 0 ? "Add photos or videos" : "Add more"}
            </Button>
            <p role="status" className="mt-3 max-w-lg text-sm leading-relaxed text-ink-faint">
              {progress ||
                `Up to ${MAX_IMAGES}, straight from your phone. Photos are resized and their location removed. Videos go up as they are, up to ${MAX_VIDEO_MB} MB.`}
            </p>
          </>
        )
      )}
      <ul role="alert" className={`mt-3 ${PROBLEM}`}>
        {problems.map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    </div>
  );
}
