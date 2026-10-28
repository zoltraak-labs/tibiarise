"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function InternalError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} area="internal" />;
}
