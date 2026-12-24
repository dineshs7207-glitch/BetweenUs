import data from "@/data/menu.json";

export type Group = "coffee" | "kitchen" | "desserts";
export type GroupFilter = Group | "all";

export type Category = {
  id: string;
  group: Group;
  name: string;
  note?: string;
  proteins?: string[];
};

export type SizeOption = { label: string; price: number };

/**
 * One menu item. Every field below `category` is optional: fill it in
 * src/data/menu.json once the café confirms it and the site shows it
 * automatically (cards, dish sheet, drink picker, Field Notes). Never invent.
 */
export type MenuItem = {
  slug: string;
  name: string;
  description: string;
  group: Group;
  category: string;
  proteins?: string[];
  diet?: "veg" | "nonveg";
  img?: string;
  /** INR. Shown only when present (the café has asked for no public prices for now). */
  price?: number | null;
  sizeOptions?: SizeOption[];
  vegan?: boolean | null;
  spiceLevel?: 0 | 1 | 2 | 3 | null;
  allergens?: string[];
  temperature?: "hot" | "iced" | "both" | null;
  signature?: boolean;
  available?: boolean;
  swiggyUrl?: string;
  zomatoUrl?: string;
};

export const categories = data.categories as Category[];
export const items = data.items as MenuItem[];

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<
  string,
  Category
>;

export const groups: { id: GroupFilter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "coffee", label: "Coffee" },
  { id: "kitchen", label: "Kitchen" },
  { id: "desserts", label: "Desserts" },
];

export const groupTint: Record<GroupFilter, { bg: string; fg: string; tile: string }> = {
  all: { bg: "#5A1A14", fg: "#F6EEE3", tile: "#F6EEE3" },
  coffee: { bg: "#8A4B26", fg: "#FFF4E8", tile: "#F3E6D8" },
  kitchen: { bg: "#2F5D3A", fg: "#F1F7EC", tile: "#E7EEDF" },
  desserts: { bg: "#9C2F45", fg: "#FFF0F2", tile: "#F7E3E0" },
};

export const PAGE_SIZE = 12;

/** Lowercase and strip accents so "betwen" finds "Betwēn". */
export const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/ē/g, "e")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export function filterItems(group: GroupFilter, cat: string | null, q: string) {
  const needle = fold(q.trim());
  return items.filter((it) => {
    if (group !== "all" && it.group !== group) return false;
    if (cat && it.category !== cat) return false;
    if (!needle) return true;
    const c = categoryById[it.category];
    return fold(`${it.name} ${it.description} ${c?.name ?? ""} ${c?.note ?? ""}`).includes(
      needle,
    );
  });
}

export const proteinsFor = (it: MenuItem) => it.proteins ?? categoryById[it.category]?.proteins;


export const itemBySlug = (slug: string) => items.find((i) => i.slug === slug);

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export const formatPrice = (n: number) => `₹${inr.format(n)}`;

/** "₹249", "from ₹199" (size options) or null when no real price is set. */
export function priceLabel(it: MenuItem | undefined | null): string | null {
  if (!it) return null;
  if (typeof it.price === "number") return formatPrice(it.price);
  const sizes = it.sizeOptions?.filter((s) => typeof s.price === "number");
  if (sizes && sizes.length) return `from ${formatPrice(Math.min(...sizes.map((s) => s.price)))}`;
  return null;
}

export type DietBadge = "veg" | "nonveg" | "both";
const NON_VEG = /\b(chicken|prawns?|egg|mutton|fish|lamb)\b/i;
const VEG_PROTEIN = /^(paneer|mushroom|veg|tofu)$/i;

/**
 * Veg / non-veg only from what the café's menu states: an explicit `diet`,
 * protein choices that include both (paneer and chicken, say), or a dish whose
 * name or description names meat, prawns or egg. Otherwise null (no badge).
 */
export function dietFor(it: MenuItem): DietBadge | null {
  if (it.diet) return it.diet;
  const proteins = proteinsFor(it);
  if (proteins?.length) {
    const veg = proteins.some((p) => VEG_PROTEIN.test(p));
    const non = proteins.some((p) => NON_VEG.test(p));
    if (veg && non) return "both";
    if (non) return "nonveg";
  }
  if (NON_VEG.test(`${it.name} ${it.description}`)) return "nonveg";
  return null;
}
