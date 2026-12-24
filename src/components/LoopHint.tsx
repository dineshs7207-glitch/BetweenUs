"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { prefersReducedMotion } from "@/lib/gsap";

/** Shown only where the scroll loop is on (home, motion allowed, no keyboard use yet). */
export default function LoopHint() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (pathname !== "/" || prefersReducedMotion()) return setShow(false);
    setShow(true);
    const off = (e: KeyboardEvent) => {
      if (["Tab", "Home", "End", "PageDown", "PageUp", " ", "ArrowDown", "ArrowUp"].includes(e.key)) setShow(false);
    };
    window.addEventListener("keydown", off, true);
    return () => window.removeEventListener("keydown", off, true);
  }, [pathname]);
  if (!show) return null;
  return <p className="mt-10 text-[15px] text-clay" aria-hidden="true">Keep scrolling to return to the top ↑</p>;
}
