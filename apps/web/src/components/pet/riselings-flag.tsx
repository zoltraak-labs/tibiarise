"use client";

import { createContext, useContext } from "react";

const RiselingsContext = createContext(false);

/** RISELINGS_ENABLED, read on the server and handed to client components. */
export function RiselingsFlag({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  return (
    <RiselingsContext.Provider value={enabled}>
      {children}
    </RiselingsContext.Provider>
  );
}

export function useRiselings(): boolean {
  return useContext(RiselingsContext);
}
