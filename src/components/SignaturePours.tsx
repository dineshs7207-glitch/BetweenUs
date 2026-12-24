"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { drinks } from "@/lib/drinks";
import { itemBySlug, priceLabel } from "@/lib/menu";
import { prefersReducedMotion } from "@/lib/gsap";
import { withBase } from "@/lib/base";
import { track } from "@/lib/analytics";
import { whenPainted } from "@/lib/media";

/**
 * Choose your drink: an ordinary carousel in a one-screen section (no pinning, no
 * scroll-scrub, so scrolling can never skip a drink or override a tap).
 *
 * One `active` index drives everything: the cup, the giant name, the copy, the dots,
 * the counter and the selected thumbnail. Arrows, swipe (with wrap-around), the
 * thumbnails and the arrow keys all just set it.
 *
 * The cup is a Higgsfield clip shot on pure white and blended with `multiply`. When a
 * drink arrives, its clip runs from "in pieces" back to whole (scrubbed backwards), so
 * each change has a little motion. Posters for all six load once the section is near;
 * clips only for the current drink and its neighbours.
 */

const shortName = (name: string) => name.replace(/ (Cold Brew|Latte)$/, "");
const ASSEMBLE_FROM = 0.42; // fraction of the clip where the drink is in pieces

export default function SignaturePours({ clips = [] }: { clips?: string[] }) {
  const n = drinks.length;
  const section = useRef<HTMLElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const [active, setActive] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const drink = drinks[active];
  const price = priceLabel(itemBySlug(drink.slug));

  const go = useCallback(
    (k: number, how: string) => {
      const next = ((k % n) + n) % n;
      setDir(k > active ? 1 : -1);
      setActive(next);
      track("drink_select", { drink: drinks[next].slug, how });
    },
    [active, n],
  );

  // Second pass of the scroll loop starts fresh
  useEffect(() => {
    const reset = () => setActive(0);
    window.addEventListener("betwen:loop", reset);
    return () => window.removeEventListener("betwen:loop", reset);
  }, []);

  // Keep the selected thumbnail in view inside its row (without scrolling the page)
  useEffect(() => {
    const b = thumbs.current[active];
    const row = b?.parentElement;
    if (!b || !row || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  // Lazy media: nothing until the section is within a screen, then all six posters
  // (~55 KB each) and the clips for the current drink ± 1, each fetched once as a Blob.
  const [near, setNear] = useState(false);
  const loaded = useRef<Set<number>>(new Set());
  const objectUrls = useRef<string[]>([]);
  // Clips appear only after painting a real frame (never a black square)
  const [painted, setPainted] = useState<number[]>([]);
  useEffect(() => {
    const stops = videos.current.map((v, k) => (v ? whenPainted(v, () => setPainted((p) => (p.includes(k) ? p : [...p, k]))) : () => {}));
    return () => stops.forEach((f) => f());
  }, []);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    [active, (active + 1) % n, (active + n - 1) % n].forEach((k) => {
      const d = drinks[k];
      const v = videos.current[k];
      if (!v || loaded.current.has(k) || !clips.includes(d.slug)) return;
      loaded.current.add(k);
      const url = withBase(`/video/drink-${d.slug}.mp4`);
      fetch(url)
        .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
        .then((b) => {
          const o = URL.createObjectURL(b);
          objectUrls.current.push(o);
          v.src = o;
        })
        .catch(() => {
          v.src = url;
        });
    });
  }, [near, active, clips, n]);
  useEffect(() => () => objectUrls.current.forEach((o) => URL.revokeObjectURL(o)), []);

  // The arriving drink assembles itself: scrub its clip from ASSEMBLE_FROM back to 0.
  useEffect(() => {
    const v = videos.current[active];
    if (!v || prefersReducedMotion()) return;
    let raf = 0;
    let t0 = 0;
    const run = () => {
      if (!v.duration) return;
      const start = performance.now();
      t0 = ASSEMBLE_FROM;
      const step = (now: number) => {
        const f = Math.min(1, (now - start) / 900);
        const e = 1 - Math.pow(1 - f, 3);
        const target = t0 * (1 - e) * v.duration;
        if (!v.seeking) {
          try { v.currentTime = target; } catch {}
        }
        if (f < 1) raf = requestAnimationFrame(step);
        else try { v.currentTime = 0; } catch {}
      };
      raf = requestAnimationFrame(step);
    };
    if (v.readyState >= 1) run();
    else v.addEventListener("loadedmetadata", run, { once: true });
    return () => {
      cancelAnimationFrame(raf);
      v.removeEventListener("loadedmetadata", run);
    };
  }, [active]);

  // Swipe on the cup (horizontal only; vertical drags keep scrolling the page)
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) go(active + (dx < 0 ? 1 : -1), "swipe");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const from = thumbs.current.findIndex((t) => t === document.activeElement);
      const k = ((from >= 0 ? from : active) + (e.key === "ArrowRight" ? 1 : n - 1)) % n;
      go(k, "keyboard");
      thumbs.current[k]?.focus();
    }
  };

  const arrow = (side: "prev" | "next") => {
    const k = (active + (side === "next" ? 1 : n - 1)) % n;
    return (
      <button
        type="button"
        onClick={() => go(side === "next" ? active + 1 : active - 1, "arrow")}
        aria-label={`${side === "next" ? "Next" : "Previous"} drink: ${drinks[k].name}`}
        className="pointer-events-auto grid h-11 w-11 place-items-center rounded-full border border-ink/20 bg-white/70 text-ink shadow-[0_6px_20px_rgba(42,23,20,.08)] backdrop-blur transition-colors hover:bg-white"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={side === "prev" ? "rotate-180" : ""}>
          <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  };

  return (
    <section
      ref={section}
      id="signature"
      aria-labelledby="signature-title"
      aria-roledescription="carousel"
      className="fixed-palette relative scroll-mt-[64px] overflow-hidden text-ink transition-colors duration-500 md:h-[100svh] md:min-h-[640px]"
      style={{ backgroundColor: drink.tint }}
    >
      <div className="relative mx-auto flex max-w-site flex-col px-5 pb-8 pt-[76px] md:h-full md:flex-row md:items-center md:gap-8 md:px-8 md:pb-10 md:pt-[96px]">
        {/* Heading + counter */}
        <div className="flex items-baseline justify-between md:absolute md:left-8 md:right-8 md:top-[92px]">
          <h2 id="signature-title" className="text-[15px] text-ink/85">
            Choose your drink
          </h2>
          <p className="text-[14px] tabular-nums text-ink/70" aria-hidden="true">
            {active + 1} of {n}
          </p>
        </div>

        {/* Stage: giant name behind, the cup, arrows either side. Swipeable. */}
        <div
          className="relative mx-auto mt-2 aspect-square w-[min(80vw,34svh)] touch-pan-y select-none md:order-2 md:mt-0 md:w-[min(42vw,62svh)] md:flex-none"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (swipe.current = null)}
        >
          <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[44%] h-0 w-[100vw] -translate-x-1/2 md:w-[60vw]">
            {drinks.map((d, k) => {
              const label = shortName(d.name);
              const on = k === active;
              return (
                <span
                  key={d.slug}
                  className="absolute left-1/2 top-0 whitespace-nowrap font-semibold leading-none tracking-[-0.045em]"
                  style={{
                    color: d.ink,
                    fontSize: `min(clamp(52px, 16vw, 220px), calc(min(78vw, 900px) / ${(label.length * 0.56).toFixed(2)}))`,
                    opacity: on ? 1 : 0,
                    visibility: on ? "visible" : "hidden",
                    transform: `translate(calc(-50% + ${on ? 0 : -dir * 6}vw), -50%)`,
                    transition: on
                      ? "opacity .35s ease .12s, transform .5s cubic-bezier(.2,.7,.2,1) .05s, visibility 0s"
                      : "opacity .2s ease, transform .3s ease, visibility 0s linear .2s",
                  }}
                >
                  {label}
                </span>
              );
            })}
          </div>

          <div aria-hidden="true" className="absolute inset-0 mix-blend-multiply">
            <div className="absolute inset-0 animate-[drinkFloat_6s_ease-in-out_infinite] motion-reduce:animate-none">
              {drinks.map((d, k) => {
                const on = k === active;
                const hasClip = clips.includes(d.slug);
                return (
                  <div
                    key={d.slug}
                    className="absolute inset-0"
                    style={{
                      opacity: on ? 1 : 0,
                      visibility: on ? "visible" : "hidden",
                      transform: on ? "translateX(0) scale(1)" : `translateX(${-dir * 8}%) scale(.96)`,
                      transition: on
                        ? "opacity .3s ease .08s, transform .45s cubic-bezier(.2,.7,.2,1), visibility 0s"
                        : "opacity .18s ease, transform .25s ease, visibility 0s linear .18s",
                    }}
                  >
                    {hasClip ? (
                      <>
                        {/* Poster under the clip: all six load once the section is near */}
                        {(near || k === 0) && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={withBase(`/video/drink-${d.slug}.jpg`)} alt="" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                        )}
                        <video
                          ref={(el) => {
                            videos.current[k] = el;
                          }}
                          muted
                          playsInline
                          preload="none"
                          tabIndex={-1}
                          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
                          style={{ opacity: painted.includes(k) ? 1 : 0 }}
                        />
                      </>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={withBase(`/drinks/${d.slug}.webp`)} alt="" loading="lazy" className="h-full w-full object-contain p-[12%]" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-none absolute inset-x-[-14px] top-1/2 flex -translate-y-1/2 justify-between md:inset-x-[-28px]">
            {arrow("prev")}
            {arrow("next")}
          </div>
        </div>

        {/* Copy */}
        <div className="mt-3 text-center md:order-1 md:mt-0 md:w-[min(360px,28vw)] md:flex-none md:text-left">
          <div aria-live="polite" aria-atomic="true">
            <p key={drink.slug} className="flex animate-[sigIn_.35s_ease-out] items-baseline justify-center gap-3 text-[clamp(24px,2.6vw,38px)] font-light leading-[1.08] tracking-[-0.01em] md:justify-start">
              <span className="sr-only">Drink {active + 1} of {n}: </span>
              {drink.name}
              {price && <span className="text-[17px] font-normal text-ink/75">{price}</span>}
            </p>
            <p className="mx-auto mt-2 min-h-[2.8em] max-w-[34ch] text-[14px] leading-[1.4] text-ink/75 md:mx-0 md:text-[15px]">{drink.description}</p>
          </div>
          {/* Dots + hint */}
          <div className="mt-2 flex items-center justify-center gap-3 md:justify-start" aria-hidden="true">
            <span className="flex gap-1.5">
              {drinks.map((d, k) => (
                <span
                  key={d.slug}
                  className="block h-1.5 rounded-full transition-all duration-300"
                  style={{ width: k === active ? 18 : 6, backgroundColor: k === active ? drink.ink : "rgba(42,23,20,.22)" }}
                />
              ))}
            </span>
            <span className="text-[13px] text-ink/75">Swipe or tap</span>
          </div>
        </div>

        {/* Thumbnails: a 3 × 2 grid, every drink and label fully visible */}
        <div className="mt-4 md:order-3 md:mt-0 md:w-[min(300px,24vw)] md:flex-none">
          <div className="grid grid-cols-6 gap-1.5 md:grid-cols-3 md:gap-2" role="group" aria-label="Choose a drink" onKeyDown={onKeyDown}>
            {drinks.map((d, k) => (
              <button
                key={d.slug}
                ref={(el) => {
                  thumbs.current[k] = el;
                }}
                type="button"
                onClick={() => go(k, "thumbnail")}
                aria-pressed={k === active}
                className="group flex min-w-0 flex-col items-center gap-1 rounded-[14px] p-0.5 outline-offset-2"
              >
                <span
                  className={`relative block aspect-square w-full overflow-hidden rounded-[12px] border transition-all duration-300 ${
                    k === active ? "border-ink/60 bg-white/80 shadow-[0_4px_14px_rgba(42,23,20,.12)]" : "border-ink/10 bg-white/35 group-hover:border-ink/30"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={withBase(`/drinks/thumb/${d.slug}.webp`)} alt="" width={160} height={160} loading="lazy" className="absolute inset-1 h-[calc(100%-8px)] w-[calc(100%-8px)] object-contain" />
                </span>
                <span className={`w-full text-center text-[10.5px] leading-[1.15] tracking-[-0.01em] md:text-[11px] ${k === active ? "font-medium text-ink" : "text-ink/70"}`}>{shortName(d.name)}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex justify-center md:justify-start">
            <Link
              href="/menu?group=coffee"
              className="inline-flex min-h-[44px] items-center rounded-full border border-ink/30 px-6 text-[15px] transition-colors hover:bg-white/40"
            >
              See all coffee
            </Link>
          </div>
        </div>
      </div>
      <style>{`@keyframes drinkFloat { 0%,100% { transform: translateY(-1.2%) rotate(-0.6deg); } 50% { transform: translateY(1.2%) rotate(0.6deg); } }`}</style>
    </section>
  );
}
