"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertLayer } from "./alert-layer";
import {
  OVERLAY_HEIGHT,
  OVERLAY_WIDTH,
  type OverlayData,
  OverlayScene,
} from "./overlay-scene";

async function fetchOverlay(token: string): Promise<OverlayData> {
  const response = await fetch(`/api/overlay/${encodeURIComponent(token)}`);
  if (!response.ok) throw new Error("overlay");
  return response.json() as Promise<OverlayData>;
}

/**
 * Overlay for OBS. Transparent page. The scene is polled every 5 minutes
 * (values only change on a server save); live companion alerts sit on top.
 */
export function OverlayPanel({ token }: { token: string }) {
  const { data } = useQuery({
    queryKey: ["overlay", token],
    queryFn: () => fetchOverlay(token),
    refetchInterval: 5 * 60 * 1000,
    staleTime: 60 * 1000,
    retry: 1,
  });

  if (!data) return null;

  return (
    <div
      className="relative"
      style={{ width: OVERLAY_WIDTH, height: OVERLAY_HEIGHT }}
    >
      <OverlayScene data={data} />
      <AlertLayer token={token} />
    </div>
  );
}
