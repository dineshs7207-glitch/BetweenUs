"use client";

import { useEffect, useState } from "react";
import { getVolume, onSoundChange, setSound, setVolume, soundEnabled } from "@/lib/sound";

const HINT_KEY = "betwen-sound-hint";

/**
 * Floating sound switch with a visible label on every screen size.
 * Off on every visit: sound only starts when the visitor presses this button.
 * The first time it's switched on, a hint explains that sound follows scrolling.
 */
export default function SoundToggle() {
  const [on, setOn] = useState(false);
  const [hint, setHint] = useState(false);
  const [vol, setVol] = useState(0.6);

  useEffect(() => {
    const off = onSoundChange(setOn);
    setOn(soundEnabled());
    setVol(getVolume());
    return () => {
      off();
    };
  }, []);

  useEffect(() => {
    if (!hint) return;
    const t = window.setTimeout(() => setHint(false), 4200);
    const dismiss = () => setHint(false);
    window.addEventListener("wheel", dismiss, { once: true, passive: true });
    window.addEventListener("touchmove", dismiss, { once: true, passive: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("wheel", dismiss);
      window.removeEventListener("touchmove", dismiss);
    };
  }, [hint]);

  const toggle = () => {
    const next = !on;
    setSound(next);
    if (next) {
      let seen = false;
      try { seen = localStorage.getItem(HINT_KEY) === "1"; } catch {}
      if (!seen) {
        setHint(true);
        try { localStorage.setItem(HINT_KEY, "1"); } catch {}
      }
    } else {
      setHint(false);
    }
  };

  return (
    <div className="pointer-events-none fixed bottom-[max(16px,env(safe-area-inset-bottom))] right-4 z-[60] flex flex-col items-end gap-2 md:left-6 md:right-auto md:items-start">
      <p
        role="status"
        className={`rounded-full bg-[#3D100C]/90 px-4 py-2 text-[14px] text-[#FFF6EC] shadow-lg backdrop-blur-md transition-all duration-300 ${
          hint ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
        }`}
      >
        {hint ? "Sound on — scroll to hear the pour." : ""}
      </p>
      <div className="flex items-center gap-2">
      {on && (
        <label className="pointer-events-auto inline-flex min-h-[44px] items-center rounded-full border border-maroon/20 bg-[#FFFDF9]/85 px-3 shadow-[0_6px_24px_rgba(61,16,12,0.12)] backdrop-blur-md md:order-last">
          <span className="sr-only">Volume</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(vol * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              setVol(v);
              setVolume(v);
            }}
            aria-valuetext={`${Math.round(vol * 100)}%`}
            className="h-[44px] w-[84px] cursor-pointer accent-[#5A1A14] md:w-[100px]"
          />
        </label>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-maroon/20 bg-[#FFFDF9]/85 px-4 text-[14px] text-maroon shadow-[0_6px_24px_rgba(61,16,12,0.12)] backdrop-blur-md transition-colors hover:bg-[#FFFDF9]"
      >
        <span aria-hidden="true" className="flex h-4 items-end gap-[3px]">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className="w-[3px] origin-bottom rounded-full bg-maroon"
              style={{
                height: on ? "100%" : "25%",
                animation: on ? `snd-bar 0.9s ease-in-out ${i * 0.15}s infinite alternate` : "none",
                transition: "height .3s",
              }}
            />
          ))}
        </span>
        {on ? "Sound on" : "Sound off"}
        <style>{`@keyframes snd-bar { from { transform: scaleY(.3); } to { transform: scaleY(1); } }`}</style>
      </button>
      </div>
    </div>
  );
}
