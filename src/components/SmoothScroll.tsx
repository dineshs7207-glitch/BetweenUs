"use client";

import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, prefersReducedMotion } from "@/lib/gsap";

let lenis: Lenis | null = null;
let locks = 0;

/** Stop/start smooth scrolling (loader, dish sheet, mobile menu). Counted, so nested locks are safe. */
export function lockScroll(locked: boolean) {
  locks = Math.max(0, locks + (locked ? 1 : -1));
  const on = locks > 0;
  if (lenis) {
    if (on) lenis.stop();
    else lenis.start();
  }
  document.documentElement.style.overflow = on ? "hidden" : "";
}

/** Jump straight to the top (every visit starts on the hero). */
export function resetToTop() {
  try {
    history.scrollRestoration = "manual";
    // A #section in the address would make the browser jump past the hero
    if (location.hash && location.pathname.replace(/\/$/, "").split("/").length <= 2) {
      history.replaceState(history.state, "", location.pathname + location.search);
    }
  } catch {}
  lenis?.scrollTo(0, { immediate: true, force: true });
  window.scrollTo(0, 0);
}

let navUntil = 0;
/** True while an anchor/menu jump is animating (the scroll loop waits). */
export const isNavigating = () => performance.now() < navUntil;
const markNav = () => {
  navUntil = performance.now() + 1600;
};

/** Jump to `y` with no animation, carrying over any smooth-scroll momentum still to come. */
export function jumpTo(y: number) {
  if (lenis) {
    const ahead = lenis.targetScroll - lenis.animatedScroll;
    lenis.scrollTo(y, { immediate: true, force: true });
    if (Math.abs(ahead) > 1) lenis.scrollTo(y + ahead, { force: true, lerp: 0.14 });
  } else {
    window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
  }
}

export function scrollToTarget(target: string | HTMLElement | number, offset = 0) {
  markNav();
  if (lenis) {
    lenis.scrollTo(target, { offset, duration: 1.1 });
    return;
  }
  if (typeof target === "number") {
    window.scrollTo({ top: target, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    return;
  }
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (el instanceof HTMLElement) {
    const top = el.getBoundingClientRect().top + window.scrollY + offset;
    window.scrollTo({ top, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }
}

export default function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    resetToTop();
    // Pinned scenes add height as they initialise; settle on the hero once everything has loaded
    // (unless the visitor has already started scrolling on a slow connection)
    let touched = false;
    const mark = () => { touched = true; };
    const opts = { once: true, passive: true } as const;
    window.addEventListener("wheel", mark, opts);
    window.addEventListener("touchstart", mark, opts);
    window.addEventListener("keydown", mark, { once: true });
    const onLoad = () => { if (!touched) resetToTop(); };
    if (document.readyState === "complete") window.setTimeout(onLoad, 0);
    else window.addEventListener("load", onLoad, { once: true });
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href*='#']");
      if (a) markNav();
    };
    document.addEventListener("click", onClick, true);
    // Home / End always work (the scroll loop removes itself first, so End lands on the footer)
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "Home" && e.key !== "End") || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      markNav();
      const y = e.key === "Home" ? 0 : document.documentElement.scrollHeight - window.innerHeight;
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    };
    window.addEventListener("keydown", onKey);
    const cleanupLoad = () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("load", onLoad);
      window.removeEventListener("wheel", mark);
      window.removeEventListener("touchstart", mark);
      window.removeEventListener("keydown", mark);
    };
    if (prefersReducedMotion()) return cleanupLoad;

    const instance = new Lenis({ lerp: 0.14, wheelMultiplier: 1.1, touchMultiplier: 1.4, anchors: { offset: -72 } });
    lenis = instance;
    if (locks > 0) instance.stop();

    instance.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => instance.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      cleanupLoad();
      gsap.ticker.remove(tick);
      instance.destroy();
      lenis = null;
    };
  }, []);

  return <>{children}</>;
}
