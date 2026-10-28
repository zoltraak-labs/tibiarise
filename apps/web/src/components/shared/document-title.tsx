"use client";

import { useEffect } from "react";

/**
 * Sets the tab title from the client. Only for not-found states: Next drops
 * page metadata once a route calls notFound(), so they can't set it there.
 */
export function DocumentTitle({ title }: { title: string }) {
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}
