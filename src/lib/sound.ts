"use client";

import { withBase } from "./base";
import { soundtrack } from "./site";

/**
 * One continuous, quiet music bed (Phase 3, owner's decision: "light jazz café", no
 * scroll or section sound effects).
 *
 * - Off on every visit. Only a tap on the sound button starts it (a gesture each visit);
 *   nothing downloads until then. Never autoplays.
 * - One looped file (`soundtrack` in site.ts): Opus/WebM where supported, MP3 otherwise.
 *   It is decoded once and played as a looping AudioBuffer, so the loop point is
 *   sample-accurate (no gap or click; the file is cut on a bar line with its seam
 *   crossfaded when rendered).
 * - Level never follows scroll position, section or drink.
 * - Fade in 1.5 s to a low default (volume 0.3), fade out 0.4 s. Volume is remembered.
 * - Tab hidden: fade out and suspend. Back: resume and fade in, only if it was on.
 * - Gentle safety chain: master → soft low-pass 9 kHz → compressor → limiter.
 */

const MASTER_MAX = 0.5;
const DEFAULT_VOLUME = 0.3;
const FADE_IN = 1.5; // s
const FADE_OUT = 0.4; // s
const VOLUME_KEY = "betwen-volume-v3"; // new key: the old SFX default (0.6) doesn't carry over

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let source: AudioBufferSourceNode | null = null;
let buffer: Promise<AudioBuffer | null> | null = null;
let enabled = false;
let volume = DEFAULT_VOLUME;
let suspendTimer = 0;
const listeners = new Set<(on: boolean) => void>();

export const hasSoundtrack = () => Boolean(soundtrack.webm || soundtrack.mp3);

function pickFile() {
  const a = document.createElement("audio");
  if (soundtrack.webm && a.canPlayType('audio/webm; codecs="opus"')) return soundtrack.webm;
  return soundtrack.mp3 || soundtrack.webm;
}

function loadBuffer(c: AudioContext) {
  if (!buffer) {
    buffer = fetch(withBase(pickFile()))
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((a) => c.decodeAudioData(a))
      .catch(() => {
        buffer = null;
        return null;
      });
  }
  return buffer;
}

function target() {
  return enabled && document.visibilityState === "visible" ? volume * MASTER_MAX : 0;
}

function ramp(to: number, seconds: number) {
  if (!ctx || !master) return;
  const g = master.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(to, now + seconds);
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;

  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 9000;
  soft.Q.value = 0.5;

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -24;
  comp.knee.value = 18;
  comp.ratio.value = 3;
  comp.attack.value = 0.02;
  comp.release.value = 0.4;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;

  master.connect(soft).connect(comp).connect(limiter).connect(ctx.destination);

  document.addEventListener("visibilitychange", () => {
    if (!ctx || !enabled) return;
    window.clearTimeout(suspendTimer);
    if (document.visibilityState === "hidden") {
      ramp(0, FADE_OUT);
      suspendTimer = window.setTimeout(() => ctx?.suspend().catch(() => {}), FADE_OUT * 1000 + 80);
    } else {
      ctx.resume().then(() => ramp(target(), FADE_IN)).catch(() => {});
    }
  });
  return ctx;
}

async function start() {
  const c = ensure();
  if (!c || !master) return;
  window.clearTimeout(suspendTimer);
  await c.resume().catch(() => {});
  const buf = await loadBuffer(c);
  if (!buf || !enabled) return;
  if (!source) {
    source = c.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    source.loopStart = soundtrack.loopStart;
    source.loopEnd = Math.min(soundtrack.loopEnd, buf.duration);
    source.connect(master);
    source.start(0, soundtrack.loopStart);
  }
  ramp(target(), FADE_IN);
}

function stop() {
  if (!ctx) return;
  ramp(0, FADE_OUT);
  window.clearTimeout(suspendTimer);
  // Keep the source, so turning it back on carries on the same groove; just suspend
  suspendTimer = window.setTimeout(() => {
    if (!enabled) ctx?.suspend().catch(() => {});
  }, FADE_OUT * 1000 + 120);
}

export function soundEnabled() {
  return enabled;
}

export function setSound(on: boolean) {
  if (on === enabled) return;
  enabled = on;
  if (on) {
    getVolume();
    void start();
  } else stop();
  listeners.forEach((f) => f(on));
}

export function onSoundChange(f: (on: boolean) => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

export function getVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw !== null) {
      const v = Number(raw);
      if (Number.isFinite(v)) volume = Math.min(1, Math.max(0, v));
    }
  } catch {}
  return volume;
}

export function setVolume(v: number) {
  volume = Math.min(1, Math.max(0, v));
  try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch {}
  if (enabled) ramp(target(), 0.25);
}
