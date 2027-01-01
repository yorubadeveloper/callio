"use client";

import { useEffect } from "react";
import { reportCrash } from "@/lib/crash";

/** Sends errors nothing else caught to our own backend. */
export function Crashes() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportCrash(e.error);
    const onRejection = (e: PromiseRejectionEvent) => reportCrash(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
