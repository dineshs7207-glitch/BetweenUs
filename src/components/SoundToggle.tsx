"use client";

import { useEffect, useState } from "react";
import { getVolume, hasSoundtrack, onSoundChange, setSound, setVolume, soundEnabled } from "@/lib/sound";
import { soundtrack } from "@/lib/site";
import { track } from "@/lib/analytics";

/**
 * Small floating sound switch, bottom-right above the safe area.
 * Off on every visit: the music bed starts only when the visitor presses it.
 * Semi-transparent until hovered or focused so it never competes with content;
 * pages reserve space for it at the bottom (footer padding).
 */
export default function SoundToggle() {
  const [on, setOn] = useState(false);
  const [toast, setToast] = useState(false);
  const [vol, setVol] = useState(0.3);

  useEffect(() => {
    const off = onSoundChange(setOn);
    setOn(soundEnabled());
    setVol(getVolume());
    return () => {
      off();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(false), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  if (!hasSoundtrack()) return null;

  const toggle = () => {
    const next = !on;
    setSound(next);
    setToast(next);
    track("sound_toggle", { on: next });
  };

  return (
    <div
      data-sound-ui
      className="pointer-events-none fixed bottom-[max(12px,calc(env(safe-area-inset-bottom)+8px))] right-[max(12px,env(safe-area-inset-right))] z-[60] flex flex-col items-end gap-2"
    >
      <p
        role="status"
        className={`rounded-full bg-[#3D100C]/90 px-3.5 py-1.5 text-[13px] text-[#FFF6EC] shadow-lg backdrop-blur-md transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
        }`}
      >
        {toast ? `Sound on — ${soundtrack.title.toLowerCase()}` : ""}
      </p>
      <div className="group flex items-center gap-1.5 opacity-70 transition-opacity duration-300 focus-within:opacity-100 hover:opacity-100">
        {on && (
          <label className="pointer-events-auto inline-flex h-[44px] items-center rounded-full border border-maroon/15 bg-[#FFFDF9]/85 px-2.5 shadow-[0_4px_16px_rgba(61,16,12,0.10)] backdrop-blur-md">
            <span className="sr-only">Music volume</span>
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
              className="h-[44px] w-[72px] cursor-pointer accent-[#5A1A14] md:w-[96px]"
            />
          </label>
        )}
        <button
          type="button"
          onClick={toggle}
          aria-pressed={on}
          className="pointer-events-auto inline-flex h-[44px] items-center gap-2 rounded-full border border-maroon/15 bg-[#FFFDF9]/85 px-3.5 text-[13px] text-maroon shadow-[0_4px_16px_rgba(61,16,12,0.10)] backdrop-blur-md transition-colors hover:bg-[#FFFDF9]"
        >
          <span aria-hidden="true" className="flex h-3.5 items-end gap-[2.5px]">
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="w-[2.5px] origin-bottom rounded-full bg-maroon"
                style={{
                  height: on ? "100%" : "25%",
                  animation: on ? `snd-bar 1.4s ease-in-out ${i * 0.2}s infinite alternate` : "none",
                  transition: "height .3s",
                }}
              />
            ))}
          </span>
          {on ? "Sound on" : "Sound off"}
          <style>{`@keyframes snd-bar { from { transform: scaleY(.35); } to { transform: scaleY(1); } }`}</style>
        </button>
      </div>
    </div>
  );
}
