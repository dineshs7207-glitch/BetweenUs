"use client";

import { useEffect, useState } from "react";
import { HOURS_PLACEHOLDER, hasHours, hoursSummary, links, openStatus } from "@/lib/site";

/**
 * "Open now · until 11 pm" from the hours in site.ts, worked out in the visitor's
 * browser in Asia/Kolkata time (the site is pre-built, so it can't be decided at
 * build time). Before that runs it shows the plain hours, so nothing jumps.
 * With no hours in site.ts it says so honestly and offers a call.
 */
export default function OpenStatus({
  className = "",
  tone = "dark",
  withSummary = false,
}: {
  className?: string;
  tone?: "dark" | "light";
  /** Also show "Open daily 11 am – 11 pm" after the live status */
  withSummary?: boolean;
}) {
  const [status, setStatus] = useState<ReturnType<typeof openStatus>>(null);

  useEffect(() => {
    const update = () => setStatus(openStatus());
    update();
    const t = window.setInterval(update, 60_000);
    return () => window.clearInterval(t);
  }, []);

  const muted = tone === "light" ? "text-[#FFF6EC]/70" : "text-ink/60";

  if (!hasHours()) {
    return (
      <a href={links.phone} className={`inline-flex items-center gap-2 underline-offset-4 hover:underline ${className}`}>
        <span aria-hidden="true" className={`h-2 w-2 rounded-full ${tone === "light" ? "bg-[#FFF6EC]/60" : "bg-maroon/40"}`} />
        {HOURS_PLACEHOLDER}
      </a>
    );
  }

  const summary = hoursSummary();
  const dot = status ? (status.open ? "bg-[#2F7D3A]" : "bg-[#B3261E]") : tone === "light" ? "bg-[#FFF6EC]/60" : "bg-maroon/40";
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      <span aria-live="polite">{status?.label ?? summary}</span>
      {withSummary && status && summary && <span className={muted}>· {summary.replace("Open daily", "Daily")}</span>}
    </span>
  );
}
