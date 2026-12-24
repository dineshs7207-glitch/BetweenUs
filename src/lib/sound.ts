"use client";

import { withBase } from "./base";

/**
 * Quiet Web Audio texture layer (Higgsfield Mirelo SFX in public/audio, ~200 KB total).
 *
 * - Off on every visit. Only a tap on the sound button starts it (a user gesture each session);
 *   nothing is downloaded until then.
 * - Two kinds of sound: scrub loops (beans, pour, grind) whose level follows scroll speed and
 *   fall silent when you stop, and one-shots (ice clink, cup set down) on a moment.
 * - Signal path per sound:  source → high-pass (rumble) → low-pass (per-sound softening) → trim
 *   → master (fade + volume) → warm low-pass 4.2 kHz → compressor → limiter → speakers.
 * - Master fades in over 0.75 s and out over 0.3 s; the tab going hidden fades out and suspends.
 * - Loops are pre-rendered with an 80 ms equal-power crossfade at the seam, so they never click.
 */

export type SoundName = "beans" | "pour" | "ice" | "grind" | "cup";
const NAMES: SoundName[] = ["beans", "pour", "ice", "grind", "cup"];

/** Loudest the master can go (volume 1). The default volume sits well below it. */
const MASTER_MAX = 0.36;
const DEFAULT_VOLUME = 0.6; // → 0.216, about the level the owner approved in Dec 2026
const FADE_IN = 0.75; // s
const FADE_OUT = 0.3; // s
const LOOP_XFADE = 0.08; // s, equal-power crossfade at the loop seam
const VOLUME_KEY = "betwen-volume";

/**
 * Per-sound shaping. trim: level matching (ice is ~15 dB hotter than the rest).
 * lowpass: rolls off the brittle top of each clip. attack: one-shot fade-in, which takes
 * the edge off sharp transients (ice, cup).
 */
const SHAPE: Record<SoundName, { trim: number; lowpass: number; attack: number }> = {
  beans: { trim: 0.75, lowpass: 3400, attack: 0.06 },
  pour: { trim: 0.85, lowpass: 3800, attack: 0.06 },
  grind: { trim: 0.6, lowpass: 2600, attack: 0.08 },
  ice: { trim: 0.26, lowpass: 2800, attack: 0.05 },
  cup: { trim: 0.6, lowpass: 3000, attack: 0.04 },
};
/** Minimum gap between two one-shots of the same sound, ms. */
const ONESHOT_GAP = 450;
const lastShot = new Map<SoundName, number>();

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = false;
let volume = DEFAULT_VOLUME;
let suspendTimer = 0;
const buffers = new Map<SoundName, AudioBuffer>();
const loopBuffers = new Map<SoundName, AudioBuffer>();
const loading = new Map<SoundName, Promise<AudioBuffer | null>>();
const listeners = new Set<(on: boolean) => void>();
const inputs = new Map<SoundName, AudioNode>();

/** A copy of `buf` whose end is equal-power crossfaded into its start, for seamless looping. */
function makeLoop(c: BaseAudioContext, buf: AudioBuffer) {
  const xf = Math.min(Math.floor(LOOP_XFADE * buf.sampleRate), Math.floor(buf.length / 4));
  const len = buf.length - xf;
  const out = c.createBuffer(buf.numberOfChannels, len, buf.sampleRate);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const src = buf.getChannelData(ch);
    const dst = out.getChannelData(ch);
    dst.set(src.subarray(0, len));
    for (let i = 0; i < xf; i++) {
      const t = i / xf;
      // head fades in (sin), tail fades out (cos): constant power across the seam
      dst[i] = src[i] * Math.sin((t * Math.PI) / 2) + src[len + i] * Math.cos((t * Math.PI) / 2);
    }
  }
  return out;
}

function load(name: SoundName) {
  if (!ctx) return Promise.resolve(null);
  if (!loading.has(name)) {
    const c = ctx;
    loading.set(
      name,
      fetch(withBase(`/audio/${name}.mp3`))
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((b) => c.decodeAudioData(b))
        .then((buf) => {
          buffers.set(name, buf);
          if (name === "beans" || name === "pour" || name === "grind") loopBuffers.set(name, makeLoop(c, buf));
          return buf;
        })
        .catch(() => null),
    );
  }
  return loading.get(name)!;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;

  const warm = ctx.createBiquadFilter();
  warm.type = "lowpass";
  warm.frequency.value = 4200;
  warm.Q.value = 0.5;
  // Gentle bus compression evens out the clips…
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -28;
  comp.knee.value = 20;
  comp.ratio.value = 4;
  comp.attack.value = 0.006;
  comp.release.value = 0.3;
  // …and a fast, hard limiter stops any peak getting through
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.001;
  limiter.release.value = 0.12;
  master.connect(warm).connect(comp).connect(limiter).connect(ctx.destination);

  // Per-sound EQ + trim, built once
  NAMES.forEach((name) => {
    const c = ctx!;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 90;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = SHAPE[name].lowpass;
    lp.Q.value = 0.4;
    const trim = c.createGain();
    trim.gain.value = SHAPE[name].trim;
    hp.connect(lp).connect(trim).connect(master!);
    inputs.set(name, hp);
  });

  NAMES.forEach(load); // only now, after the visitor switched sound on
  document.addEventListener("visibilitychange", onVisibility);
  return ctx;
}

function fadeTo(target: number, seconds: number) {
  if (!ctx || !master) return;
  const g = master.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(target, now + seconds);
}

function start() {
  const c = ensure();
  if (!c) return;
  window.clearTimeout(suspendTimer);
  c.resume()
    .then(() => fadeTo(MASTER_MAX * volume, FADE_IN))
    .catch(() => {});
}

function stop() {
  if (!ctx) return;
  fadeTo(0, FADE_OUT);
  const c = ctx;
  window.clearTimeout(suspendTimer);
  suspendTimer = window.setTimeout(() => c.suspend().catch(() => {}), FADE_OUT * 1000 + 60);
}

function onVisibility() {
  if (!enabled) return;
  if (document.hidden) stop();
  else start();
}

export function soundEnabled() {
  return enabled;
}

/** Turn sound on/off. Call only from a click: it's the user gesture browsers require. */
export function setSound(on: boolean) {
  enabled = on;
  if (on) start();
  else stop();
  listeners.forEach((f) => f(on));
}

export function onSoundChange(f: (on: boolean) => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}

/** Saved volume 0..1 (the on/off choice is never saved: sound needs a tap each visit). */
export function getVolume() {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY) ?? "");
    if (v >= 0 && v <= 1) volume = v;
  } catch {}
  return volume;
}

export function setVolume(v: number) {
  volume = Math.min(1, Math.max(0, v));
  try { localStorage.setItem(VOLUME_KEY, String(volume)); } catch {}
  if (enabled) fadeTo(MASTER_MAX * volume, 0.12);
}

export function playOnce(name: SoundName, level = 0.6, rate = 1) {
  if (!enabled || !ctx || ctx.state !== "running") return;
  const now = performance.now();
  if (now - (lastShot.get(name) ?? 0) < ONESHOT_GAP) return;
  lastShot.set(name, now);
  const buf = buffers.get(name);
  const input = inputs.get(name);
  if (!buf || !input) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(level, t + SHAPE[name].attack); // softened attack
  // and a short tail fade so the clip never ends abruptly
  g.gain.setValueAtTime(level, t + Math.max(SHAPE[name].attack, buf.duration - 0.12));
  g.gain.linearRampToValueAtTime(0, t + buf.duration);
  src.connect(g).connect(input);
  src.start();
}

/**
 * A seamless looping sample whose loudness follows scroll speed. Call `feed(progress)`
 * from a scroll update; it measures speed itself and eases the volume.
 */
export function scrubLoop(name: SoundName, maxVolume = 0.7) {
  let src: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  let last = 0;
  let lastT = 0;
  let idle = 0;

  const begin = () => {
    if (src || !ctx) return;
    const buf = loopBuffers.get(name);
    const input = inputs.get(name);
    if (!buf || !input) return;
    src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true; // seam is already crossfaded in the buffer
    gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(input);
    src.start(0, Math.random() * buf.duration);
  };

  const end = () => {
    if (!src || !gain || !ctx) return;
    const s = src;
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    window.setTimeout(() => { try { s.stop(); } catch {} }, 500);
    src = null;
    gain = null;
  };

  return {
    /** progress: 0..1 inside the scene; active: whether this sound belongs here */
    feed(progress: number, active = true) {
      if (!enabled || !ctx || ctx.state !== "running") return;
      const now = performance.now();
      const dt = Math.max(16, now - lastT);
      const speed = Math.abs(progress - last) / dt; // progress per ms
      last = progress;
      lastT = now;
      if (!active) { end(); return; }
      begin();
      if (!gain) return;
      // Gentle curve: a normal scroll gives a soft bed, only fast flicks get louder
      const level = Math.min(1, Math.sqrt(speed * 400)) * maxVolume;
      gain.gain.setTargetAtTime(level, ctx.currentTime, level > 0.01 ? 0.15 : 0.3);
      window.clearTimeout(idle);
      idle = window.setTimeout(() => gain && ctx && gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2), 140);
    },
    stop: end,
  };
}
