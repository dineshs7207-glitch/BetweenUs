"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { prefersReducedMotion } from "@/lib/gsap";
import { jumpTo, isNavigating } from "./SmoothScroll";
import { track } from "@/lib/analytics";

/**
 * Seamless loop (owner's idea): keep scrolling past the footer and the page flows back
 * into the hero, like a looping short video.
 *
 * After the real footer: a short "runway" (35% of a screen, the intentional overscroll)
 * and then a visual copy of the hero's first screen, cloned from the real hero's DOM so it
 * is pixel-identical. The copy is aria-hidden and inert (no focus, no clicks, no links,
 * no ids), shows the poster only (no second film decode) and carries no ScrollTriggers.
 * When the copy's top reaches the top of the screen, the page jumps to the same point of
 * the real hero (scrollY − copyTop) with no animation, and on wheel/trackpad the remaining
 * smooth-scroll momentum is carried over.
 *
 * Off for: reduced motion, keyboard use (Tab, Home, End, Page keys, Space, arrows: the
 * loop is removed at once so End lands on the footer), anchor/menu navigation in progress,
 * and every page but home. Footer links stay fully usable: the loop only starts after
 * the footer has been scrolled past by a further 35% of a screen.
 */
const KEYS = new Set(["Tab", "Home", "End", "PageDown", "PageUp", " ", "ArrowDown", "ArrowUp"]);

export default function LoopReturn() {
  const pathname = usePathname();
  const wrap = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    if (pathname !== "/" || prefersReducedMotion()) return;
    setEnabled(true);
  }, [pathname]);

  useEffect(() => {
    const box = wrap.current;
    const holder = slot.current;
    if (!enabled || !box || !holder) return;
    box.setAttribute("inert", ""); // React 18 has no inert prop
    const hero = document.querySelector<HTMLElement>("[data-hero]");
    if (!hero) return;

    // Build the copy from the live hero
    const copy = hero.cloneNode(true) as HTMLElement;
    copy.removeAttribute("style");
    copy.removeAttribute("data-hero");
    copy.removeAttribute("aria-labelledby");
    copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    copy.querySelectorAll("video").forEach((v) => v.remove());
    copy.querySelectorAll<HTMLElement>("[data-cue-label]").forEach((el) => (el.textContent = "Scroll to pour"));
    copy.querySelectorAll<HTMLElement>("[data-cue-bar]").forEach((el) => (el.style.transform = "scaleX(0)"));
    copy.querySelectorAll("a, button, input").forEach((el) => el.setAttribute("tabindex", "-1"));
    holder.replaceChildren(copy);

    let off = false;
    const disable = () => {
      if (off) return;
      off = true;
      box.style.display = "none"; // synchronous, before the key's default scroll runs
      (window as unknown as { __betwenLoopTop?: number }).__betwenLoopTop = undefined;
    };
    const onKey = (e: KeyboardEvent) => {
      if (KEYS.has(e.key)) disable();
    };
    window.addEventListener("keydown", onKey, true);

    let top = 0;
    const measure = () => {
      top = holder.getBoundingClientRect().top + window.scrollY;
      (window as unknown as { __betwenLoopTop?: number }).__betwenLoopTop = top;
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(document.body);

    let busy = false;
    const onScroll = () => {
      if (off || busy || isNavigating()) return;
      const y = window.scrollY;
      if (y < top - 1) return;
      busy = true;
      jumpTo(Math.max(0, y - top));
      track("loop_wrap");
      window.dispatchEvent(new CustomEvent("betwen:loop"));
      requestAnimationFrame(() => {
        measure();
        busy = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll);
      ro.disconnect();
      holder.replaceChildren();
      (window as unknown as { __betwenLoopTop?: number }).__betwenLoopTop = undefined;
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <div ref={wrap} aria-hidden="true" className="select-none">
      {/* Runway: the deliberate extra scroll before the loop starts */}
      <div className="h-[35svh] bg-[linear-gradient(to_bottom,#5A1A14,#F1D9C5_85%)]" />
      <div ref={slot} className="pointer-events-none bg-[#F1D9C5]" style={{ minHeight: "calc(100lvh + 8px)" }} />
    </div>
  );
}
