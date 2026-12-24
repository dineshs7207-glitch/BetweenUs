# Updating the Betwēn Us website

Everything a café owner normally changes lives in **two files**. You never need to touch the
components. After saving, push to GitHub: the site rebuilds and goes live in about two minutes.

| To change… | Edit | Field |
|---|---|---|
| Address, landmark, PIN | `src/lib/site.ts` | `addressLine1`, `addressLine2`, `postalCode` |
| Map pin and "Get directions" | `src/lib/site.ts` | `googleMapsUrl` (the pinned place link), `geo` |
| Opening hours, "Open now" | `src/lib/site.ts` | `hours` |
| Phone, WhatsApp, email | `src/lib/site.ts` | `phoneDisplay` + `phoneHref`, `whatsappNumber`, `email` |
| Instagram | `src/lib/site.ts` | `instagramHandle`, `instagramUrl` |
| Swiggy / Zomato buttons | `src/lib/site.ts` | `swiggyUrl`, `zomatoUrl` (the outlet page, not a search; Swiggy buttons stay hidden while `swiggyUrl` is empty) |
| Private lounge details | `src/lib/site.ts` | `privateLounge.capacity`, `privateLounge.priceNote` |
| Amenities | `src/lib/site.ts` | `amenities` (a plain list; only things the café has confirmed or listed publicly) |
| Ratings | `src/lib/site.ts` | `ratings` (platform, rating, count, link, `checked` date — update the date when you refresh) |
| A current offer | `src/lib/site.ts` | `offer` (`enabled: true`, title, terms, link, `startsAt` / `endsAt`; it hides itself after `endsAt`) |
| Menu items, descriptions | `src/data/menu.json` | `items[]` |
| Prices | `src/data/menu.json` | `"price"` on an item (see below) |
| Dish photos | `public/menu/<slug>.webp` | file name = the item's `slug` |

Empty fields are fine: the site hides them or shows honest temporary copy (for example "Call for
today's hours"). **Never fill a field with a guess.**

## Examples

**Hours** (24-hour time, India time; list only the days you're open):

```ts
hours: [
  { day: "Monday", open: "09:00", close: "23:00" },
  { day: "Tuesday", open: "09:00", close: "23:00" },
  // …
  { day: "Sunday", open: "10:00", close: "00:30" }, // closing after midnight is fine
],
```

**WhatsApp**: digits only, with the country code: `whatsappNumber: "918096334448"`.
The lounge "Enquire on WhatsApp" button and the WhatsApp link in Visit appear automatically.

**A price** on a menu item (in `src/data/menu.json`):

```json
{ "slug": "cappuccino", "name": "Cappuccino", "price": 220, ... }
```

Or sizes: `"sizeOptions": [{ "label": "Regular", "price": 200 }, { "label": "Large", "price": 240 }]`.
The price then shows on the menu card, the dish pop-up, the drink picker and Field Notes. Prices are
currently left off on purpose, at the café's request.

**Other optional item fields**: `"diet": "veg"` or `"nonveg"`, `"vegan": true`, `"spiceLevel": 0–3`,
`"allergens": ["milk", "nuts"]`, `"temperature": "hot" | "iced" | "both"`, `"available": false`,
`"swiggyUrl"` / `"zomatoUrl"` for a dish's own page.

## What's still missing

Run `npm run report`. It writes `docs/MISSING_DATA.md`, listing every empty café fact and every menu
item without a price, description or veg/non-veg information.
