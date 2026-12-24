"use client";

/**
 * Calls `onPainted` once the video shows a real (non-black) frame. Until then the
 * caller keeps its poster image visible, so a slow, blocked or badly decoded film can
 * never show up as a black rectangle. Same-origin/Blob sources are checked on a 16×16
 * canvas; if the canvas can't be read (cross-origin), the frame is trusted.
 */
export function whenPainted(v: HTMLVideoElement, onPainted: () => void) {
  let done = false;
  let tries = 0;
  const bright = () => {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 16;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return true;
      g.drawImage(v, 0, 0, 16, 16);
      const d = g.getImageData(0, 0, 16, 16).data;
      let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
      return s / ((d.length / 4) * 3) > 24;
    } catch {
      return true;
    }
  };
  const check = () => {
    if (done || v.readyState < 2) return;
    if (bright()) {
      done = true;
      cleanup();
      onPainted();
    } else if (++tries < 6) {
      window.setTimeout(check, 250);
    }
  };
  const cleanup = () => {
    v.removeEventListener("loadeddata", check);
    v.removeEventListener("seeked", check);
  };
  v.addEventListener("loadeddata", check);
  v.addEventListener("seeked", check);
  if (v.readyState >= 2) check();
  return () => {
    done = true;
    cleanup();
  };
}
