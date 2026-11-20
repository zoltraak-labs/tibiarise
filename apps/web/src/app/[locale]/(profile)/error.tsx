"use client";

import { ErrorState } from "@/components/shared/error-state";

export default function ProfileError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorState {...props} area="public" />;
}
