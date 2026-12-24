"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from "@/lib/gsap";
import { site, links, areaLine } from "@/lib/site";
import { playOnce, scrubLoop } from "@/lib/sound";
import OpenStatus from "./OpenStatus";
import RatingBadge from "./RatingBadge";

const FEATHER =
  "linear-gradient(to bottom, transparent, #000 10%, #000 88%, transparent), linear-gradient(to right, transparent, #000 5%, #000 95%, transparent)";
const MASK = { WebkitMaskImage: FEATHER, maskImage: FEATHER, WebkitMaskComposite: "source-in", maskComposite: "intersect" } as const;

/**
 * Hero: a Higgsfield film on cream (Kling 3.0 between two GPT Image keyframes).
 * The giant BETWĒN US wordmark is part of the film; beans swirl down into the
 * BB cup and become a latte as you scroll.
 *
 * Content never waits for the film: the poster is a real <img> painted first,
 * and the headline, location, hours and buttons are plain HTML. The film fades
 * in over the poster only once it has decoded a frame; if it's slow or blocked,
 * the poster simply stays.
 */
type Props = {
  src: string; // desktop film, 1440px, keyframe every 4 frames
  srcMobile: string; // phone film, 800px, every frame a keyframe (smoothest scrub, ~0.8 MB)
  poster: string; // WebP
  posterMobile: string; // WebP, 800px
  posterFallback: string; // JPEG for browsers without WebP
};

export default function HeroSwirl({ src, srcMobile, poster, posterMobile, posterFallback }: Props) {
  const section = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const progress = useRef({ p: 0 });
  const [filmReady, setFilmReady] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    let raf = 0;
    let cur = 0;

    const onReady = () => {
      if (cancelled) return;
      try { v.pause(); } catch {}
      if (prefersReducedMotion()) v.currentTime = Math.max(0, v.duration - 0.05);
      setFilmReady(true);
      ScrollTrigger.refresh();
    };
    v.addEventListener("loadeddata", onReady, { once: true });

    // Same breakpoint as the layout: phones get the light all-keyframe film
    const file = window.matchMedia("(max-width: 767px)").matches ? srcMobile : src;
    // Respect data saver: keep the poster, skip the film
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return () => { cancelled = true; };

    (async () => {
      try {
        // Whole file as a Blob so it is always seekable, whatever the host supports
        const res = await fetch(file);
        if (!res.ok) throw new Error(String(res.status));
        const blob = await res.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        v.src = objectUrl;
      } catch {
        if (cancelled) return;
        v.src = file; // last try; on failure the poster just stays
      }
      v.load();
    })();

    // iOS only decodes seeks after a play() inside a gesture
    const prime = () => {
      try {
        const pr = v.play();
        if (pr && pr.then) pr.then(() => v.pause()).catch(() => {});
      } catch {}
    };
    window.addEventListener("touchstart", prime, { once: true, passive: true });

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!v.duration || v.seeking || v.readyState < 1 || prefersReducedMotion()) return;
      cur += (progress.current.p - cur) * 0.14;
      const t = Math.min(cur, 0.995) * v.duration;
      if (Math.abs(v.currentTime - t) > 0.012) {
        try { v.currentTime = t; } catch {}
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("touchstart", prime);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src, srcMobile]);

  useGSAP(
    () => {
      const q = gsap.utils.selector(section);
      if (prefersReducedMotion()) {
        gsap.set(q("[data-cue]"), { autoAlpha: 0 });
        return;
      }

      const beans = scrubLoop("beans", 0.5);
      const pour = scrubLoop("pour", 0.4);
      let cupPlayed = false;
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: section.current,
          start: "top top",
          end: "+=170%",
          scrub: true,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
        },
      });
      tl.to(progress.current, {
        p: 1,
        duration: 1,
        onUpdate: () => {
          const p = progress.current.p;
          if (bar.current) bar.current.style.transform = `scaleX(${p})`;
          // Beans rattle while they swirl, then the pour as the latte forms
          beans.feed(p, p < 0.6);
          pour.feed(p, p > 0.5 && p < 0.96);
          if (p > 0.97 && !cupPlayed) { cupPlayed = true; playOnce("cup", 0.35); }
          if (p < 0.8) cupPlayed = false;
        },
      }, 0);

      return () => {
        beans.stop();
        pour.stop();
      };
    },
    { scope: section },
  );

  const film = (
    <>
      {/* Poster first: painted immediately, stays if the film never arrives */}
      <picture>
        <source media="(max-width: 767px)" srcSet={posterMobile} type="image/webp" />
        <source srcSet={poster} type="image/webp" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterFallback}
          alt=""
          aria-hidden="true"
          width={1600}
          height={894}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          style={MASK}
        />
      </picture>
      <video
        ref={videoRef}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        tabIndex={-1}
        className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
        style={{ ...MASK, opacity: filmReady ? 1 : 0 }}
      />
    </>
  );

  return (
    <section
      ref={section}
      className="fixed-palette relative flex h-[100svh] min-h-[560px] flex-col overflow-hidden bg-[#F1D9C5] md:block"
      aria-labelledby="hero-title"
    >
      {/* Film: a full-width banner under the header on phones, full-bleed from tablet up */}
      <div className="relative mt-[calc(72px+env(safe-area-inset-top))] aspect-video w-full shrink-0 md:absolute md:inset-0 md:mt-0 md:aspect-auto md:-translate-y-[6%]">
        {film}
      </div>

      {/* Information: what, where, when, and how, before any scrolling */}
      <div className="relative z-10 flex flex-1 flex-col justify-center px-5 pb-[max(52px,calc(env(safe-area-inset-bottom)+40px))] pt-2 md:absolute md:bottom-[clamp(20px,3.5vh,44px)] md:left-[max(28px,calc((100vw-1280px)/2+28px))] md:block md:w-[min(520px,38vw)] md:rounded-[24px] md:bg-[#FFF8F0]/90 md:px-6 md:py-5 md:shadow-[0_20px_60px_rgba(90,26,20,0.16)] md:backdrop-blur-md">
        <p className="text-[14px] tracking-[0.02em] text-maroon/80">Café · {areaLine}</p>
        <h1 id="hero-title" className="mt-2 text-[clamp(26px,6.6vw,34px)] font-light leading-[1.12] tracking-[-0.01em] text-maroon md:text-[clamp(22px,1.75vw,28px)]">
          <span className="sr-only">{site.name}, café in {areaLine}. </span>
          {site.valueLine}
        </h1>
        <p className="mt-2 font-serif text-[clamp(18px,4.6vw,22px)] italic leading-snug text-ink/75 md:mt-1 md:text-[18px]">{site.tagline}</p>
        <OpenStatus withSummary className="mt-4 text-[15px] text-ink/80 md:mt-3" />
        <div className="mt-5 flex flex-wrap gap-3 md:mt-4">
          <Link
            href="/menu"
            className="inline-flex min-h-[48px] items-center rounded-full bg-maroon px-6 text-[16px] text-[#FFF6EC] transition-colors hover:bg-maroon-deep"
          >
            See menu
          </Link>
          <a
            href={links.maps}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center rounded-full border border-maroon/35 bg-[#FFF8F0]/60 px-6 text-[16px] text-maroon transition-colors hover:bg-[#FFF8F0]"
          >
            Get directions<span className="sr-only"> in Google Maps, opens in a new tab</span>
          </a>
          <a href={links.phone} className="inline-flex min-h-[48px] items-center px-2 text-[16px] text-maroon underline-offset-4 hover:underline">
            Call
          </a>
        </div>
        <RatingBadge className="mt-1 text-[14px] text-ink/70 md:mt-2" />
      </div>

      {/* Scroll cue with the pour's progress */}
      <div data-cue aria-hidden="true" className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 md:left-auto md:right-[max(32px,calc((100vw-1280px)/2+32px))] md:translate-x-0">
        <span className="text-[13px] text-ink/60">Scroll to pour</span>
        <span className="block h-[2px] w-24 overflow-hidden rounded-full bg-maroon/15">
          <span ref={bar} className="block h-full w-full origin-left bg-maroon/70" style={{ transform: "scaleX(0)" }} />
        </span>
      </div>
    </section>
  );
}
