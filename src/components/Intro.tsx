"use client";

import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger, useGSAP, prefersReducedMotion } from "@/lib/gsap";
import { whenPainted } from "@/lib/media";

const LINE =
  "A café in Kondapur for slow coffee, food from the wok and the wood fire, and the conversations that happen in betwēn.";

const FEATHER =
  "linear-gradient(to bottom, transparent, #000 12%, #000 88%, transparent), linear-gradient(to right, transparent, #000 12%, #000 88%, transparent)";

const MASK = { WebkitMaskImage: FEATHER, maskImage: FEATHER, WebkitMaskComposite: "source-in", maskComposite: "intersect" } as const;

/**
 * About line. The words light up one by one as it scrolls in (Apple-style), then a short pin
 * while a Higgsfield film of a burr grinder splits apart into its parts.
 */
export default function Intro({ film }: { film?: { src: string; poster: string } | null }) {
  const section = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progress = useRef({ p: 0 });
  const [filmReady, setFilmReady] = useState(false);
  useEffect(() => {
    const v = videoRef.current;
    return v ? whenPainted(v, () => setFilmReady(true)) : undefined;
  }, []);

  // Load the grinder film once, as a Blob, only when the section is near (no range
  // re-requests while scrubbing); the poster shows until then.
  useEffect(() => {
    const v = videoRef.current;
    const el = section.current;
    if (!v || !el || !film) return;
    let url: string | null = null;
    let done = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || done) return;
        done = true;
        io.disconnect();
        fetch(film.src)
          .then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
          .then((b) => {
            url = URL.createObjectURL(b);
            v.src = url;
          })
          .catch(() => {
            v.src = film.src;
          });
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (url) URL.revokeObjectURL(url);
    };
  }, [film]);

  // Scrub the grinder film
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let raf = 0;
    let cur = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!v.duration || v.seeking || v.readyState < 1) return;
      cur += (progress.current.p - cur) * 0.18;
      const t = Math.min(cur, 0.995) * v.duration;
      if (Math.abs(v.currentTime - t) > 0.012) {
        try { v.currentTime = t; } catch {}
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useGSAP(
    () => {
      const q = gsap.utils.selector(section);
      const words = q("[data-w]");
      if (prefersReducedMotion()) {
        gsap.set(words, { opacity: 1 });
        progress.current.p = 1;
        return;
      }
      // Phase 3: the words light up as the section scrolls in (no pin needed for that),
      // then a short pin (60% of a screen) while the grinder film finishes. The film is
      // scrubbed over the whole stretch, so something always moves.
      gsap.fromTo(
        words,
        { opacity: 0.6 }, // readable from the first frame (contrast ≥ 3:1 for large text)
        {
          opacity: 1,
          stagger: 0.04,
          ease: "none",
          scrollTrigger: { trigger: section.current, start: "top 85%", end: "top 15%", scrub: true },
        },
      );
      gsap.fromTo(q("[data-sub]"), { y: 12 }, {
        y: 0,
        ease: "none",
        scrollTrigger: { trigger: section.current, start: "top 45%", end: "top 5%", scrub: true },
      });
      ScrollTrigger.create({
        trigger: section.current,
        start: "top bottom",
        endTrigger: section.current,
        end: () => `top+=${window.innerHeight * 0.6} top`,
        onUpdate: (self) => {
          progress.current.p = self.progress;
        },
      });
      ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "+=60%",
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      });
    },
    { scope: section },
  );

  return (
    <section
      ref={section}
      aria-labelledby="about-title"
      className="fixed-palette relative overflow-hidden bg-[#F1E4D6] md:h-[100svh]"
    >
      <div className="mx-auto grid h-full max-w-site items-center gap-6 px-5 pb-16 pt-24 md:grid-cols-[1fr_1.1fr] md:gap-10 md:px-8 md:py-0">
        <div className="relative z-10">
          <h2
            id="about-title"
            className="max-w-[22ch] text-[clamp(28px,3.6vw,54px)] font-extralight leading-[1.14] tracking-[-0.015em] text-maroon"
          >
            {LINE.split(" ").map((w, i) => (
              <span key={i} data-w className="inline-block whitespace-pre">
                {w}{" "}
              </span>
            ))}
          </h2>
          <p data-sub className="mt-8 max-w-[46ch] text-body text-ink/75">
            Café, Continental, Indo-Chinese and desserts, under one maroon ceiling. Come for a quick
            espresso or stay the whole evening.
          </p>
        </div>

        {film && (
          <div aria-hidden="true" className="relative -mx-5 aspect-[16/11] bg-[#F1E4D6] md:mx-0 md:aspect-auto md:h-[86svh]">
            {/* Poster underneath; the film fades in over it only after painting a real frame */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={film.poster} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" style={MASK} />
            <video
              ref={videoRef}
              muted
              playsInline
              preload="none"
              tabIndex={-1}
              className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
              style={{ ...MASK, opacity: filmReady ? 1 : 0 }}
            />
          </div>
        )}
      </div>
    </section>
  );
}
