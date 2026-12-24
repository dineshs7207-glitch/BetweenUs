/**
 * Analytics, provider-neutral and off by default.
 *
 * Components call `track("event", { ... })`. Nothing is sent anywhere, no cookies are
 * set and no personal data is collected until the owner picks a provider (for example
 * Plausible or GoatCounter, both cookie-free) and wires it in `send` below.
 *
 * Events in use: order_click {platform}, call_click, directions_click, instagram_click,
 * menu_search {length}, drink_select {drink, how}, sound_toggle {on}, loop_wrap.
 */
type Props = Record<string, string | number | boolean>;

export const ANALYTICS_PROVIDER: "none" | "plausible" | "goatcounter" = "none";

function send(event: string, props?: Props) {
  if (ANALYTICS_PROVIDER === "none") {
    if (process.env.NODE_ENV === "development") console.debug("[track]", event, props ?? {});
    return;
  }
  const w = window as unknown as {
    plausible?: (e: string, o?: { props?: Props }) => void;
    goatcounter?: { count: (o: { path: string; title?: string; event: boolean }) => void };
  };
  if (ANALYTICS_PROVIDER === "plausible") w.plausible?.(event, { props });
  if (ANALYTICS_PROVIDER === "goatcounter") w.goatcounter?.count({ path: event, title: JSON.stringify(props ?? {}), event: true });
}

export function track(event: string, props?: Props) {
  if (typeof window === "undefined") return;
  try { send(event, props); } catch {}
}
