"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import Photo from "./Photo";

export type FieldNote = {
  slug: string;
  name: string;
  no?: number;
  /** From menu.json; shown only when the café has set a price */
  price?: string | null;
  bg: string;
  effects?: string[];
  note?: string;
  src: string | null;
  alt: string;
};

export default function FieldNotes({ notes }: { notes: FieldNote[] }) {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [current, setCurrent] = useState(1);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const el = track.current!;
        const distance = () => Math.max(0, el.scrollWidth - window.innerWidth);
        gsap.to(el, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: section.current,
            start: "top top",
            // The cards travel their full width, but the pin never exceeds 150% of the screen
            end: () => `+=${Math.min(distance(), window.innerHeight * 1.5)}`,
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (bar.current) bar.current.style.transform = `scaleX(${self.progress})`;
              const k = Math.min(notes.length, Math.max(1, Math.round(self.progress * (notes.length - 1)) + 1));
              setCurrent((c) => (c === k ? c : k));
            },
          },
        });
      });
      return () => mm.revert();
    },
    { scope: section },
  );

  return (
    <section ref={section} id="field-notes" aria-labelledby="notes-title" className="relative overflow-hidden bg-porcelain">
      {/* Progress: which note you're on, and how far along */}
      <div aria-hidden="true" className="pointer-events-none absolute bottom-[max(18px,env(safe-area-inset-bottom))] left-5 z-10 flex items-center gap-3 text-[13px] text-ink/60 motion-reduce:hidden md:left-[max(32px,calc((100vw-1280px)/2+32px))]">
        <span className="tabular-nums">Note {current} of {notes.length}</span>
        <span className="block h-[4px] w-24 overflow-hidden rounded-full bg-maroon/15">
          <span ref={bar} className="block h-full w-full origin-left bg-maroon" style={{ transform: "scaleX(0)" }} />
        </span>
      </div>
      <div className="flex min-h-[100svh] items-start pt-[84px] motion-reduce:overflow-x-auto motion-reduce:py-16 md:items-center md:pt-0">
        <div
          ref={track}
          className="flex w-max flex-row items-stretch gap-5 pl-5 pr-[10vw] md:gap-8 md:pl-[max(32px,calc((100vw-1280px)/2+32px))] md:pr-[12vw]"
        >
          <div className="flex w-[78vw] max-w-[360px] shrink-0 flex-col justify-center pr-2 md:w-[400px] md:max-w-none md:pr-8">
            <h2 id="notes-title" className="text-section font-extralight tracking-[-0.02em] text-maroon">
              Field notes
            </h2>
            <p className="mt-6 max-w-[34ch] text-body text-ink/75">
              What our kitchen is proud of this season, and what tends to happen at the table once it
              arrives.
            </p>
            <div className="mt-8">
              <Link
                href="/menu"
                className="inline-flex min-h-[44px] items-center rounded-full bg-maroon px-6 text-[16px] text-on-maroon transition-colors hover:bg-maroon-deep"
              >
                Browse the full menu
              </Link>
            </div>
          </div>

          {notes.map((n) => (
            <article
              key={n.slug}
              className="fixed-palette flex h-[min(70svh,600px)] w-[80vw] max-w-[380px] shrink-0 flex-col rounded-[28px] p-5 text-fixed-maroon md:h-[min(78svh,700px)] md:w-[min(440px,38vw)] md:max-w-none md:p-6"
              style={{ backgroundColor: n.bg }}
              aria-labelledby={`note-${n.slug}`}
            >
              <div className="flex items-baseline justify-between text-[14px] text-fixed-maroon/75">
                <span>Betwēn Us, Field Notes</span>
                {n.no && <span>No. {n.no}</span>}
                {n.price && <span className="text-fixed-maroon">{n.price}</span>}
              </div>
              <h3 id={`note-${n.slug}`} className="mt-4 text-[clamp(30px,3vw,44px)] font-extralight leading-[1.05] tracking-[-0.01em]">
                {n.name}
              </h3>
              {n.note && <p className="mt-2 text-[16px] text-fixed-maroon/75">{n.note}</p>}
              <div className="relative mt-5 min-h-[42svh] flex-1 md:min-h-0">
                <Photo
                  src={n.src}
                  alt={n.alt}
                  label="Photo coming soon"
                  tint="rgba(255,253,249,0.45)"
                  sizes="(min-width: 900px) 440px, 80vw"
                  className="!absolute inset-0 rounded-[20px]"
                />
                {n.effects && (
                  <div className="absolute bottom-3 left-3 right-3 rounded-[16px] bg-fixed-porcelain/95 px-4 py-3 text-fixed-ink shadow-sm md:right-auto md:max-w-[85%]">
                    <p className="text-[13px] text-fixed-ink/60">Observed effects</p>
                    <ul className="mt-1 font-serif text-[19px] italic leading-snug">
                      {n.effects.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
