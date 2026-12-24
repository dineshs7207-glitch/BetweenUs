import type { Metadata, Viewport } from "next";
import { Outfit, Instrument_Serif } from "next/font/google";
import "./globals.css";
import SmoothScroll from "@/components/SmoothScroll";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import SoundToggle from "@/components/SoundToggle";
import { site, areaLine, hasHours } from "@/lib/site";
import { withBase } from "@/lib/base";

const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  weight: ["200", "300", "400", "500"],
  variable: "--font-outfit",
  display: "swap",
});

const serif = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://dineshs7207-glitch.github.io/BetweenUs/";
const TITLE = `${site.name} | Café in ${areaLine}`;
const DESCRIPTION = `${site.name}: a café in ${areaLine}. ${site.valueLine} Coffee, continental, Indo-Chinese and desserts for dine-in and delivery.`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s · ${site.name}` },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { title: TITLE, description: DESCRIPTION, siteName: site.name, locale: "en_IN", type: "website", url: "/" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FFFDF9",
};

// Structured data from site.ts: only confirmed facts are included
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "CafeOrCoffeeShop",
  name: site.name,
  slogan: site.tagline,
  description: site.shortDescription,
  url: SITE_URL,
  menu: `${SITE_URL.replace(/\/$/, "")}/menu/`,
  servesCuisine: ["Café", "Continental", "Indo-Chinese", "Desserts"],
  telephone: site.phoneHref.replace("tel:", ""),
  ...(site.email && { email: site.email }),
  address: {
    "@type": "PostalAddress",
    ...(site.addressLine1 && { streetAddress: [site.addressLine1, site.addressLine2].filter(Boolean).join(", ") }),
    addressLocality: areaLine,
    addressRegion: "Telangana",
    ...(site.postalCode && { postalCode: site.postalCode }),
    addressCountry: "IN",
  },
  ...(site.geo.lat != null && site.geo.lng != null && {
    geo: { "@type": "GeoCoordinates", latitude: site.geo.lat, longitude: site.geo.lng },
  }),
  ...(hasHours() && {
    openingHoursSpecification: site.hours.map((h) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: h.day,
      opens: h.open,
      closes: h.close,
    })),
  }),
  ...(site.googleRating != null && site.googleReviewCount != null && {
    aggregateRating: { "@type": "AggregateRating", ratingValue: site.googleRating, reviewCount: site.googleReviewCount },
  }),
  sameAs: [site.instagramUrl, site.googleMapsUrl, site.swiggyUrl, site.zomatoUrl].filter(Boolean),
  ...(site.googleMapsUrl && { hasMap: site.googleMapsUrl }),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${outfit.variable} ${serif.variable}`}>
      <head>
        {/* Before anything paints: stop the browser restoring an old scroll position, so every visit lands on the hero */}
        <script dangerouslySetInnerHTML={{ __html: "try{history.scrollRestoration='manual'}catch(e){}" }} />
      </head>
      <body
        className="font-sans"
        style={{ ["--monogram-url" as string]: `url("${withBase("/brand/monogram.png")}")` }}
      >
        <SmoothScroll>
          <Nav />
          {children}
          <Footer />
          <SoundToggle />
        </SmoothScroll>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </body>
    </html>
  );
}
