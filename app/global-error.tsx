"use client";

import { useEffect } from "react";
import { reportCrash } from "@/lib/crash";

/** The page around everything failed, styles and translations included: plain words and a way back. */
export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => reportCrash(error, true), [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#F3F2EE", color: "#121212", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <div style={{ padding: 24 }}>
          <h1 style={{ fontSize: 26, fontWeight: 600, margin: "0 0 8px" }}>Something went wrong</h1>
          <p style={{ fontSize: 16, margin: "0 0 20px" }}>Your agents and everything they know are safe. Try again in a moment.</p>
          <button type="button" onClick={() => location.reload()} style={{ height: 48, padding: "0 24px", border: 0, borderRadius: 24, background: "#121212", color: "#fff", fontSize: 15, fontWeight: 600, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
