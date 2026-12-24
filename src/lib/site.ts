/**
 * THE one place for café facts. Components read everything from here: links,
 * hours, address, amenities and lounge details. See CONTENT_OWNER_GUIDE.md.
 *
 * Rules: never invent a fact. Leave a field empty ("" / null / []) until the
 * café confirms it; the site hides it or shows honest temporary copy.
 */

export type DayHours = { day: Day; open: string; close: string }; // 24h "HH:MM", Asia/Kolkata

/** A third-party rating, always shown with its platform name and a link to it. */
export type Rating = {
  platform: string; // "Zomato", "Google"…
  rating: number;
  count: number;
  countLabel: string; // "dining ratings", "reviews"
  url: string;
  checked: string; // YYYY-MM-DD: update whenever rating/count are refreshed
};

/** An optional, time-limited offer. Hidden unless enabled AND inside its dates. */
export type Offer = {
  enabled: boolean;
  title: string;
  description: string;
  terms: string;
  platform: string;
  url: string;
  startsAt: string; // ISO date-time, Asia/Kolkata offset, e.g. "2027-01-01T12:00:00+05:30"
  endsAt: string;
};
export type Day = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

export const site = {
  name: "Betwēn Us",
  legalName: "", // TODO café: legal name, if it should appear anywhere
  tagline: "For pauses and conversations in betwēn.",
  valueLine: "Slow coffee, wok & wood-fire plates, and room to linger.",
  shortDescription: "Café in Kondapur, Hyderabad: slow coffee, wok & wood-fire plates, and room to linger.",
  cuisines: "Café, Continental, Indo-Chinese and desserts",
  opened: "28 February 2026",

  // Location
  city: "Hyderabad",
  area: "Kondapur",
  addressLine1: "House 1-51/191/93, Plot 93, Circle 20", // from the café's Zomato listing, Dec 2026
  addressLine2: "Camelot Layout", // public listings, Dec 2026 (café to confirm)
  postalCode: "500084", // public listings, Dec 2026 (café to confirm)
  geo: { lat: 17.46521 as number | null, lng: 78.34846 as number | null }, // Zomato listing pin, Dec 2026

  // Contact (verify before launch)
  phoneDisplay: "+91 80963 34448",
  phoneHref: "tel:+918096334448",
  whatsappNumber: "", // TODO café: international format, digits only, e.g. "918096334448"
  email: "", // TODO café
  instagramHandle: "@betwenus.hyd",
  instagramUrl: "https://www.instagram.com/betwenus.hyd/",

  // Direct links. Empty = a temporary search link is used and flagged as a blocker.
  googleMapsUrl: "https://maps.app.goo.gl/LUUhBt5T6sHfSNTDA", // shared by the owner, Dec 2026
  swiggyUrl: "", // TODO café: Swiggy outlet URL (not a search)
  zomatoUrl: "https://www.zomato.com/hyderabad/betwen-us-cafe-kondapur",

  // Ratings: visible badges only, always naming the platform. Not put in schema
  // aggregateRating (third-party ratings aren't eligible for review rich results).
  ratings: [
    {
      platform: "Zomato",
      rating: 4.5,
      count: 104,
      countLabel: "dining ratings",
      url: "https://www.zomato.com/hyderabad/betwen-us-cafe-kondapur",
      checked: "2026-12-24", // figure confirmed by the owner from the café's Zomato page
    },
  ] as Rating[],

  // Offers: off until the café confirms one with its dates and terms. Expired offers hide themselves.
  offer: {
    enabled: false,
    title: "",
    description: "",
    terms: "",
    platform: "Zomato",
    url: "",
    startsAt: "",
    endsAt: "",
  } as Offer,

  // Hours: public listings (Zomato and others), Dec 2026; café to confirm.
  // Changing these updates the hero, Visit, footer and schema together.
  hours: (["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as Day[]).map(
    (day) => ({ day, open: "11:00", close: "23:00" }),
  ) as DayHours[],
  timezone: "Asia/Kolkata",

  // Amenities from the café's Zomato listing, Dec 2026 (café to confirm). Only sourced
  // items; Wi-Fi, pets and wheelchair access are not listed, so they are not claimed.
  amenities: [
    "Indoor & outdoor seating",
    "Work friendly",
    "Family & kid friendly",
    "High chairs",
    "Live sports screenings",
    "Parking",
    "Takeaway",
    "Home delivery",
    "Smoking area",
  ] as string[],

  // Purple Dream (Ube collection): its drinks aren't on the menu yet
  purpleDream: {
    priceFrom: null as number | null, // TODO café: "from ₹…" if prices go public
  },

  privateLounge: {
    capacity: null as number | null, // TODO café
    priceNote: "", // TODO café, never invent
    minimumSpend: null as number | null, // TODO café
    bookingMethods: ["call", "instagram"] as ("call" | "whatsapp" | "instagram")[], // add "whatsapp" once the number is set
  },
};

/**
 * Background music (Sound on). One seamless loop, original and rights-clear: composed and
 * synthesised by scripts/compose-cafe-bed.py for this site (no samples or third-party
 * recordings). The file is periodic around the loop, so the player loops between
 * loopStart and loopEnd. To swap in a licensed track, point these at the new files and
 * fill `source`/`licence`; leave webm and mp3 empty to hide the sound button.
 */
export const soundtrack = {
  webm: "/audio/cafe-bed.webm", // Opus 40 kbps, ~520 KB
  mp3: "/audio/cafe-bed.mp3", // fallback for browsers without Opus, 48 kbps, ~600 KB
  loopStart: 0.5, // s
  loopEnd: 0.5 + 4766897 / 48000, // s: exactly 48 bars at 116 bpm (4,766,897 samples at 48 kHz)
  title: "Light jazz café",
  source: "Original, composed for Betwēn Us (scripts/compose-cafe-bed.py)",
  licence: "Owned by the project; no third-party rights",
};

export type Site = typeof site;

/* ---------- Derived values: every link on the site comes from here ---------- */

const enc = encodeURIComponent;

/** "Kondapur, Hyderabad" */
export const areaLine = `${site.area}, ${site.city}`;

/** Full postal address if supplied, else the area. */
export function addressText() {
  const parts = [site.addressLine1, site.addressLine2, areaLine].filter(Boolean);
  return parts.join(", ") + (site.postalCode ? ` ${site.postalCode}` : "");
}

export const hasFullAddress = () => Boolean(site.addressLine1);

/** Temporary search links are allowed only until the real ones are supplied. */
export const links = {
  // Pinned place URL if supplied, else the exact coordinates, else (last resort) a name search
  maps:
    site.googleMapsUrl ||
    (site.geo.lat != null && site.geo.lng != null
      ? `https://www.google.com/maps/search/?api=1&query=${site.geo.lat},${site.geo.lng}`
      : `https://www.google.com/maps/search/?api=1&query=${enc("Betwen Us Cafe Kondapur Hyderabad")}`),
  // Empty until the café's own Swiggy outlet is verified: Swiggy buttons hide (never a search)
  swiggy: site.swiggyUrl,
  zomato: site.zomatoUrl || `https://www.zomato.com/hyderabad/restaurants?q=${enc("Betwen Us Kondapur")}`,
  phone: site.phoneHref,
  instagram: site.instagramUrl,
  email: site.email ? `mailto:${site.email}` : "",
  whatsapp: (message?: string) =>
    site.whatsappNumber ? `https://wa.me/${site.whatsappNumber}${message ? `?text=${enc(message)}` : ""}` : "",
};

/** Which links are still temporary searches (reported as launch blockers). */
export const placeholderLinks = () =>
  [
    !site.googleMapsUrl && site.geo.lat == null && "Google Maps (pinned place)",
    !site.swiggyUrl && "Swiggy outlet",
    !site.zomatoUrl && "Zomato outlet",
    !site.whatsappNumber && "WhatsApp number",
  ].filter(Boolean) as string[];

/* ---------- Hours ---------- */

const DAYS: Day[] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const fmt12 = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const hr = h % 12 || 12;
  return m ? `${hr}:${String(m).padStart(2, "0")} ${suffix}` : `${hr} ${suffix}`;
};

export const hasHours = () => site.hours.length > 0;

/** "9 am – 11 pm" for a day, or null. */
export function hoursFor(day: Day) {
  const h = site.hours.find((x) => x.day === day);
  return h ? `${fmt12(h.open)} – ${fmt12(h.close)}` : null;
}

/** Open status right now in the café's timezone, or null when hours are unknown. */
export function openStatus(now = new Date()): { open: boolean; label: string } | null {
  if (!hasHours()) return null;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: site.timezone,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = get("weekday") as Day;
  const mins = Number(get("hour")) * 60 + Number(get("minute"));
  const today = site.hours.find((h) => h.day === day);
  const toMin = (s: string) => {
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  };
  if (today) {
    const o = toMin(today.open);
    let c = toMin(today.close);
    if (c <= o) c += 24 * 60; // closes after midnight
    if (mins >= o && mins < c) return { open: true, label: `Open now · until ${fmt12(today.close)}` };
    if (mins < o) return { open: false, label: `Closed · opens ${fmt12(today.open)}` };
  }
  // next opening day
  const idx = DAYS.indexOf(day);
  for (let i = 1; i <= 7; i++) {
    const d = DAYS[(idx + i) % 7];
    const h = site.hours.find((x) => x.day === d);
    if (h) return { open: false, label: `Closed · opens ${i === 1 ? "tomorrow" : d} ${fmt12(h.open)}` };
  }
  return null;
}

/** "Open daily 11 am – 11 pm", or a short per-day note when days differ. */
export function hoursSummary(): string | null {
  if (!hasHours()) return null;
  const first = site.hours[0];
  const same = site.hours.length === 7 && site.hours.every((h) => h.open === first.open && h.close === first.close);
  return same ? `Open daily ${fmt12(first.open)} – ${fmt12(first.close)}` : null;
}

/** The offer, if enabled and inside its dates right now (call in the browser). */
export function activeOffer(now = new Date()): Offer | null {
  const o = site.offer;
  if (!o.enabled || !o.title) return null;
  if (o.startsAt && now < new Date(o.startsAt)) return null;
  if (o.endsAt && now > new Date(o.endsAt)) return null;
  return o;
}

/** Honest copy for when hours aren't confirmed yet. */
export const HOURS_PLACEHOLDER = "Call for today's hours";
