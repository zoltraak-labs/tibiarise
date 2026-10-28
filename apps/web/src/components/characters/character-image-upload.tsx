"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/routing";
import {
  CHARACTER_IMAGE_LIMITS,
  CHARACTER_IMAGE_TYPES,
  type CharacterImageKind,
} from "@/services/character-images/limits";

type UploadState = {
  /** The signed-in user owns this verified character. */
  owner: boolean;
  /** Kind currently uploading or being removed. */
  busy: CharacterImageKind | null;
  /** Local preview shown while an upload is in flight. */
  preview: Partial<Record<CharacterImageKind, string>>;
  /** Opens the file picker for a slot. */
  pick: (kind: CharacterImageKind) => void;
  /** Validates and uploads a file (picker or drop). */
  upload: (kind: CharacterImageKind, file: File) => Promise<void>;
  remove: (kind: CharacterImageKind) => Promise<void>;
};

const UploadContext = createContext<UploadState | null>(null);

/** Upload state for the profile header; null when the profile isn't verified. */
export function useCharacterImageUpload() {
  return useContext(UploadContext);
}

async function fetchOwnership(name: string): Promise<boolean> {
  const response = await fetch(
    `/api/character/${encodeURIComponent(name)}/image`,
  );
  if (!response.ok) return false;
  const body = (await response.json()) as { owner: boolean };
  return body.owner;
}

/** Catches the common mistakes before the upload: type, weight and size. */
async function precheck(
  kind: CharacterImageKind,
  file: File,
): Promise<string | null> {
  if (!CHARACTER_IMAGE_TYPES.includes(file.type)) return "unsupportedFormat";
  if (file.size > CHARACTER_IMAGE_LIMITS.maxBytes) return "tooLarge";
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    bitmap.close();
    if (kind === "avatar") {
      const min = CHARACTER_IMAGE_LIMITS.avatar.minSide;
      if (width < min || height < min) return "tooSmallAvatar";
    } else if (width < CHARACTER_IMAGE_LIMITS.banner.minWidth) {
      return "tooSmallBanner";
    }
  } catch {
    return "unreadable";
  }
  return null;
}

/**
 * Owns the photo and banner upload for one character: ownership check,
 * hidden file input, browser pre-check, instant preview and removal. The
 * header's banner slot and avatar button read it through the hook.
 */
export function CharacterImageUploadProvider({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("CharacterPage.images");
  const router = useRouter();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const kindRef = useRef<CharacterImageKind>("avatar");
  const [busy, setBusy] = useState<CharacterImageKind | null>(null);
  const [preview, setPreview] = useState<
    Partial<Record<CharacterImageKind, string>>
  >({});
  const { data: owner = false } = useQuery({
    queryKey: ["character-image-owner", name],
    queryFn: () => fetchOwnership(name),
    staleTime: 60_000,
  });

  // Free the object URLs when the header unmounts.
  const previewRef = useRef(preview);
  previewRef.current = preview;
  useEffect(
    () => () => {
      for (const url of Object.values(previewRef.current)) {
        if (url) URL.revokeObjectURL(url);
      }
    },
    [],
  );

  const refresh = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["character", name.toLowerCase()],
    });
    router.refresh();
  };

  const clearPreview = (kind: CharacterImageKind) => {
    setPreview((current) => {
      if (current[kind]) URL.revokeObjectURL(current[kind]);
      const { [kind]: _gone, ...rest } = current;
      return rest;
    });
  };

  const upload = async (kind: CharacterImageKind, file: File) => {
    const problem = await precheck(kind, file);
    if (problem) {
      toast.error(t(`errors.${problem}`));
      return;
    }

    setPreview((current) => {
      if (current[kind]) URL.revokeObjectURL(current[kind]);
      return { ...current, [kind]: URL.createObjectURL(file) };
    });
    setBusy(kind);
    try {
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      const response = await fetch(
        `/api/character/${encodeURIComponent(name)}/image`,
        { method: "POST", body: form },
      );
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        clearPreview(kind);
        toast.error(t(`errors.${body.error ?? "failed"}`));
        return;
      }
      await refresh();
      // The server image is in place now; the local preview can go.
      clearPreview(kind);
      toast.success(t(kind === "avatar" ? "savedAvatar" : "savedBanner"));
    } catch {
      clearPreview(kind);
      toast.error(t("errors.failed"));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (kind: CharacterImageKind) => {
    setBusy(kind);
    try {
      const response = await fetch(
        `/api/character/${encodeURIComponent(name)}/image?kind=${kind}`,
        { method: "DELETE" },
      );
      if (!response.ok) {
        toast.error(t("errors.failed"));
        return;
      }
      await refresh();
      toast.success(t(kind === "avatar" ? "removedAvatar" : "removedBanner"));
    } finally {
      setBusy(null);
    }
  };

  const pick = (kind: CharacterImageKind) => {
    kindRef.current = kind;
    inputRef.current?.click();
  };

  return (
    <UploadContext.Provider
      value={{ owner, busy, preview, pick, upload, remove }}
    >
      {owner && (
        <input
          ref={inputRef}
          type="file"
          accept={CHARACTER_IMAGE_TYPES.join(",")}
          className="sr-only"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(kindRef.current, file);
          }}
        />
      )}
      {children}
    </UploadContext.Provider>
  );
}

/** Drag-and-drop handlers for an upload slot; no-ops for visitors. */
export function useImageDrop(kind: CharacterImageKind) {
  const ctx = useCharacterImageUpload();
  const [over, setOver] = useState(false);
  if (!ctx?.owner) return { over: false, handlers: {} };

  return {
    over,
    handlers: {
      onDragOver: (event: React.DragEvent) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: React.DragEvent) => {
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) void ctx.upload(kind, file);
      },
    },
  };
}
