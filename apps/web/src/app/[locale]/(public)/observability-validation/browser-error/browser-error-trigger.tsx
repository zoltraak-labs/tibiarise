"use client";

import { useState } from "react";

export function BrowserErrorTrigger() {
  const [triggered, setTriggered] = useState(false);

  if (triggered) {
    throw new Error("Observability validation: browser render failure");
  }

  return (
    <main>
      <h1>Observability validation</h1>
      <p>
        This temporary page intentionally exercises the browser error boundary.
      </p>
      <button type="button" onClick={() => setTriggered(true)}>
        Trigger browser render failure
      </button>
    </main>
  );
}
