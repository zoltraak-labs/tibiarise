"use client";
import {
  isServer,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { TooltipProvider } from "@tibiarise/ui";
import { MotionConfig } from "framer-motion";
import { SessionProvider } from "next-auth/react";
import { AnalyticsIdentity } from "../analytics-identity";
import { PostHogProvider } from "../posthog";

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient() {
  if (isServer) {
    return makeQueryClient();
  } else {
    if (!browserQueryClient) browserQueryClient = makeQueryClient();
    return browserQueryClient;
  }
}

interface ProvidersProps {
  children: React.ReactNode;
}

export default function Providers({ children }: Readonly<ProvidersProps>) {
  const queryClient = getQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <PostHogProvider>
          <AnalyticsIdentity />
          <TooltipProvider>{children}</TooltipProvider>
        </PostHogProvider>
      </SessionProvider>
    </QueryClientProvider>
  );
}
