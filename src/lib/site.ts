/**
 * THE one place for café facts. Components read everything from here: links,
 * hours, address, amenities and lounge details. See CONTENT_OWNER_GUIDE.md.
 *
 * Rules: never invent a fact. Leave a field empty ("" / null / []) until the
 * café confirms it; the site hides it or shows honest temporary copy.
 */

export type DayHours = { day: Day; open: string; close: string }; // 24h "HH:MM", Asia/Kolkata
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
  addressLine2: "", // TODO café: landmark / floor
  postalCode: "", // TODO café: PIN code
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

  // Reviews: only verified numbers, with source and date in a comment
  googleRating: null as number | null,
  googleReviewCount: null as number | null,

  // Hours. Empty = "Call for today's hours". An old listing said 11:00–23:00 (unconfirmed).
  hours: [] as DayHours[],
  timezone: "Asia/Kolkata",

  // true / false only once verified; null = not shown
  amenities: {
    wifi: null as boolean | null,
    parking: null as boolean | null,
    workFriendly: null as boolean | null,
    petFriendly: null as boolean | null,
    wheelchairAccessible: null as boolean | null,
  },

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

export type Site = typeof site;

/* ---------- Derived values: every link on the site comes from here ---------- */

const enc = encodeURIComponent;

/** "Kondapur, Hyderabad" */
export const areaLine = `${site.area}, ${site.city}`;

/** Full postal address if supplied, else the area. */
export function addressText() {
  const parts = [site.addressLine1, site.addressLine2, areaLine, site.postalCode].filter(Boolean);
  return parts.join(", ");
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
  swiggy: site.swiggyUrl || `https://www.swiggy.com/search?query=${enc("Betwen Us Kondapur")}`,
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

/** Honest copy for when hours aren't confirmed yet. */
export const HOURS_PLACEHOLDER = "Call for today's hours";
