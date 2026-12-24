"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Monogram } from "./Monogram";

type Props = {
  /** null when the file is not in /public yet: shows a branded tile instead */
  src: string | null;
  alt: string;
  label?: string;
  tint?: string;
  sizes: string;
  className?: string;
  imgClassName?: string;
  priority?: boolean;
  /**
   * Home-page photos sit in pinned, 3D-transformed or horizontally scrolled scenes,
   * where lazy loading never fires, so they always load, at low fetch priority
   * (the hero film goes first). eager raises the priority to normal.
   */
  eager?: boolean;
};

/** Resolves once the page has loaded (or after 2.5 s), shared by every photo. */
let pageReady: Promise<void> | null = null;
function whenPageReady() {
  if (!pageReady) {
    pageReady = new Promise((resolve) => {
      if (document.readyState === "complete") return resolve();
      window.addEventListener("load", () => resolve(), { once: true });
      window.setTimeout(resolve, 2500);
    });
  }
  return pageReady;
}

/**
 * A photo that degrades to a tinted, branded tile when the real image is missing.
 * Home-page photos wait for the page's load event before they download, so the hero
 * poster and headline paint first; the tile colour holds their place meanwhile.
 */
export default function Photo({ src, alt, label, tint = "#F6EEE3", sizes, className = "", imgClassName = "", priority, eager }: Props) {
  const [ready, setReady] = useState(Boolean(priority));
  useEffect(() => {
    if (priority) return;
    let alive = true;
    whenPageReady().then(() => alive && setReady(true));
    return () => {
      alive = false;
    };
  }, [priority]);
  return (
    <div className={`fixed-palette relative overflow-hidden ${className}`} style={{ backgroundColor: tint }}>
      {src && !ready ? (
        <span className="sr-only">{alt}</span>
      ) : src ? (
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} loading={priority ? undefined : "eager"} fetchPriority={priority ? "high" : eager ? "auto" : "low"} className={`object-cover ${imgClassName}`} />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-fixed-maroon" role="img" aria-label={alt}>
          <Monogram className="h-[38%] max-h-[120px] opacity-[0.12]" />
          {label && <span className="px-4 text-center font-serif text-[20px] italic opacity-70">{label}</span>}
        </div>
      )}
    </div>
  );
}
