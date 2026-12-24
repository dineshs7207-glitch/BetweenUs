"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { drinks } from "@/lib/drinks";
import { itemBySlug, priceLabel } from "@/lib/menu";
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from "@/lib/gsap";
import { withBase } from "@/lib/base";
import { playOnce } from "@/lib/sound";
import { scrollToTarget } from "./SmoothScroll";
import OrderButtons from "./OrderButtons";

/**
 * Choose your drink (POUR / PLAY reference).
 * Each drink floats, slightly tilted, in front of its giant name. The clips are shot
 * on pure white and blended with `multiply`, so the white becomes the page tint and
 * the name shows through around (and through the clear glass of) the drink.
 * Scrolling splits the drink into its layers (Higgsfield clip, public/video/drink-<slug>.mp4),
 * the page tint slides to the next drink's colour, and the next drink pulls itself
 * together from its own pieces (its clip played backwards).
 */

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => x * x * (3 - 2 * x);
const shortName = (name: string) => name.replace(/ (Cold Brew|Latte)$/, "");

export default function SignaturePours({ clips = [] }: { clips?: string[] }) {
  const n = drinks.length;
  const section = useRef<HTMLElement>(null);
  const trigger = useRef<ScrollTrigger | null>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const names = useRef<(HTMLSpanElement | null)[]>([]);
  const target = useRef<number[]>(drinks.map(() => 0));
  const lastActive = useRef(0);
  const [active, setActive] = useState(0);
  const drink = drinks[active];

  const tintAt = useRef(gsap.utils.interpolate(drinks.map((d) => d.tint)));

  // p runs 0 … n-1. Between drink i and i+1: i splits apart (first half),
  // then i+1 assembles (second half). A short hold keeps each drink whole.
  const render = (p: number) => {
    const i = Math.min(Math.floor(p), n - 2);
    const f = p - i;
    const out = ease(clamp((f - 0.08) / 0.42));
    const inn = ease(clamp((0.92 - f) / 0.42));
    const swap = clamp((f - 0.44) / 0.12);

    drinks.forEach((d, k) => {
      const el = layers.current[k];
      if (!el) return;
      let o = 0;
      let split = 0;
      if (k === i) { o = 1 - swap; split = out; }
      else if (k === i + 1) { o = swap; split = inn; }
      const hasClip = clips.includes(d.slug);
      const lift = hasClip ? 0 : split * -6;
      const scale = hasClip ? 1 : 1 - split * 0.08;
      el.style.opacity = String(o);
      el.style.visibility = o > 0.01 ? "visible" : "hidden";
      el.style.transform = `translate3d(0, ${lift}vh, 0) scale(${scale})`;
      target.current[k] = split;

      // Giant name: only the current pair is visible, sliding in step with the swap
      const nm = names.current[k];
      if (nm) {
        // Outgoing name is gone before the next one arrives, so they never overlap
        const x = k === i ? -out * 22 : k === i + 1 ? inn * 22 : 0;
        const no = k === i ? 1 - clamp((f - 0.3) / 0.16) : k === i + 1 ? clamp((f - 0.54) / 0.16) : 0;
        nm.style.opacity = String(no);
        nm.style.visibility = no > 0.01 ? "visible" : "hidden";
        nm.style.transform = `translate3d(calc(-50% + ${x}vw), -50%, 0)`;
      }
    });

    // Page tint glides between the two drinks' colours
    if (section.current) section.current.style.backgroundColor = tintAt.current(p / (n - 1));
  };

  // Load clips lazily: nothing until the section is within a screen of view, then only
  // the current drink and its neighbours, each fetched once as a Blob (seekable, and no
  // repeated range requests while scrubbing). Until a clip arrives its poster shows.
  const [near, setNear] = useState(false);
  const loaded = useRef<Set<number>>(new Set());
  const objectUrls = useRef<string[]>([]);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "100% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    [active, active + 1, active - 1].forEach((k) => {
      const d = drinks[k];
      const v = videos.current[k];
      if (!d || !v || loaded.current.has(k) || !clips.includes(d.slug)) return;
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
  }, [near, active, clips]);
  useEffect(() => () => objectUrls.current.forEach((o) => URL.revokeObjectURL(o)), []);

  // Scrub each clip toward its target without queueing seeks
  useEffect(() => {
    let raf = 0;
    const cur = drinks.map(() => 0);
    const tick = () => {
      raf = requestAnimationFrame(tick);
      videos.current.forEach((v, k) => {
        if (!v || !v.duration || v.seeking || v.readyState < 1) return;
        cur[k] += (target.current[k] - cur[k]) * 0.25;
        const t = Math.min(cur[k], 0.995) * v.duration;
        if (Math.abs(v.currentTime - t) > 0.015) {
          try { v.currentTime = t; } catch {}
        }
      });
    };
    raf = requestAnimationFrame(tick);
    const prime = () =>
      videos.current.forEach((v) => {
        try { v?.play().then(() => v.pause()).catch(() => {}); } catch {}
      });
    window.addEventListener("touchstart", prime, { once: true, passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("touchstart", prime);
    };
  }, []);

  useGSAP(
    () => {
      render(0);
      if (prefersReducedMotion()) return;
      trigger.current = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        // Phase 2: 150% of the screen for all six drinks (was 450%)
        end: () => `+=${window.innerHeight * 1.5}`,
        pin: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const p = self.progress * (n - 1);
          render(p);
          const k = Math.round(p);
          if (k !== lastActive.current) {
            lastActive.current = k;
            playOnce("ice", 0.35);
          }
          setActive((prev) => (prev === k ? prev : k));
        },
      });
    },
    { scope: section },
  );

  const goTo = (k: number) => {
    const st = trigger.current;
    if (!st) {
      setActive(k);
      render(Math.min(k, n - 1));
      return;
    }
    scrollToTarget(st.start + ((st.end - st.start) * k) / (n - 1));
  };

  return (
    <section
      ref={section}
      id="signature"
      aria-labelledby="signature-title"
      className="fixed-palette relative h-[100svh] overflow-hidden text-ink"
      style={{ backgroundColor: drinks[0].tint }}
    >
      {/* Giant bold drink name behind the drink: one at a time, sized to always fit */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-[31%] h-0 md:top-1/2">
        {drinks.map((d, k) => {
          const label = shortName(d.name);
          return (
            <span
              key={d.slug}
              ref={(el) => {
                names.current[k] = el;
              }}
              className="absolute left-1/2 top-0 whitespace-nowrap font-semibold leading-none tracking-[-0.045em] will-change-transform"
              style={{
                color: d.ink,
                // Fit the longest names inside ~94% of the screen width
                fontSize: `min(clamp(64px, 19vw, 300px), calc(94vw / ${(label.length * 0.56).toFixed(2)}))`,
                opacity: k === 0 ? 1 : 0,
                transform: "translate3d(-50%, -50%, 0)",
              }}
            >
              {label}
            </span>
          );
        })}
      </div>

      {/* The drink: multiplied onto the page so its white backdrop vanishes */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-[57%] aspect-square w-[min(100vw,48svh)] -translate-x-1/2 -translate-y-1/2 mix-blend-multiply md:top-1/2 md:w-[min(48vw,86svh)]"
      >
        <div className="absolute inset-0 animate-[drinkFloat_6s_ease-in-out_infinite]">
          {drinks.map((d, k) => {
            const hasClip = clips.includes(d.slug);
            return (
              <div
                key={d.slug}
                ref={(el) => {
                  layers.current[k] = el;
                }}
                className="absolute inset-0 will-change-transform"
                style={{ opacity: k === 0 ? 1 : 0 }}
              >
                {hasClip ? (
                  <video
                    ref={(el) => {
                      videos.current[k] = el;
                    }}
                    poster={near || k === 0 ? withBase(`/video/drink-${d.slug}.jpg`) : undefined}
                    muted
                    playsInline
                    preload="none"
                    tabIndex={-1}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={withBase(`/drinks/${d.slug}.webp`)} alt="" loading="lazy" className="h-full w-full object-contain p-[12%]" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Copy */}
      <div className="relative z-10 mx-auto flex h-full max-w-site flex-col justify-between px-5 pb-6 pt-[92px] md:flex-row md:items-end md:px-8 md:pb-14">
        <div className="max-w-[360px]">
          <h2 id="signature-title" className="text-[15px]" style={{ color: drink.ink }}>
            Choose your drink
          </h2>
          <div aria-live="polite">
            <p key={drink.slug} className="mt-1 flex animate-[sigIn_.35s_ease-out] items-baseline gap-3 text-[clamp(26px,2.6vw,38px)] font-light leading-[1.08] tracking-[-0.01em]">
              {drink.name}
              {/* Price only when the café has set one in menu.json */}
              {priceLabel(itemBySlug(drink.slug)) && <span className="text-[17px] font-normal text-ink/75">{priceLabel(itemBySlug(drink.slug))}</span>}
            </p>
            <p className="mt-2 line-clamp-2 max-w-[34ch] text-[14px] leading-relaxed text-ink/75 md:mt-3 md:line-clamp-none md:text-[15px]">{drink.description}</p>
          </div>
          <OrderButtons className="mt-6 hidden md:flex" context={drink.name} />
        </div>

        <div className="md:max-w-[300px] md:text-right">
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:justify-end" role="group" aria-label="Choose a drink">
            {drinks.map((d, k) => (
              <button
                key={d.slug}
                type="button"
                onClick={() => goTo(k)}
                aria-label={d.name}
                aria-current={k === active ? "true" : undefined}
                className="group flex w-[64px] shrink-0 flex-col items-center gap-1 md:w-[72px]"
              >
                <span
                  className={`relative block h-[60px] w-full overflow-hidden rounded-[14px] border transition-all duration-300 md:h-[76px] ${
                    k === active ? "border-ink/60 bg-white/70" : "border-ink/10 bg-white/30 group-hover:border-ink/30"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={withBase(`/drinks/thumb/${d.slug}.webp`)} alt="" width={160} height={160} loading="lazy" className="absolute inset-1 h-[calc(100%-8px)] w-[calc(100%-8px)] object-contain" />
                </span>
                {/* Visible label, so a thumbnail is never a guess */}
                <span className={`text-center text-[11px] leading-tight ${k === active ? "text-ink" : "text-ink/65"}`}>{shortName(d.name)}</span>
              </button>
            ))}
          </div>
          <Link
            href="/menu?group=coffee"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-full border border-ink/30 px-6 text-[15px] transition-colors hover:bg-white/40"
          >
            See all coffee
          </Link>
        </div>
      </div>
      <style>{`@keyframes drinkFloat { 0%,100% { transform: translateY(-1.2%) rotate(-0.6deg); } 50% { transform: translateY(1.2%) rotate(0.6deg); } }`}</style>
    </section>
  );
}
