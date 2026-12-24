"use client";

import { useEffect, useState } from "react";
import { HOURS_PLACEHOLDER, links, openStatus } from "@/lib/site";

/**
 * "Open now · until 11 pm" from the hours in site.ts, computed in the visitor's
 * browser (the site is pre-built, so it can't be decided at build time).
 * With no confirmed hours it says so honestly and offers a call.
 */
export default function OpenStatus({ className = "", tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  const [status, setStatus] = useState<ReturnType<typeof openStatus>>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const update = () => setStatus(openStatus());
    update();
    setReady(true);
    const t = window.setInterval(update, 60_000);
    return () => window.clearInterval(t);
  }, []);

  const dot = status ? (status.open ? "bg-[#2F7D3A]" : "bg-[#B3261E]") : tone === "light" ? "bg-[#FFF6EC]/60" : "bg-maroon/40";

  if (status) {
    return (
      <span className={`inline-flex items-center gap-2 ${className}`} aria-live="polite">
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />
        {status.label}
      </span>
    );
  }
  return (
    <a href={links.phone} className={`inline-flex items-center gap-2 underline-offset-4 hover:underline ${className}`} style={{ visibility: ready ? "visible" : "hidden" }}>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />
      {HOURS_PLACEHOLDER}
    </a>
  );
}
