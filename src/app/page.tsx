import HeroSwirl from "@/components/HeroSwirl";
import { drinks } from "@/lib/drinks";
import { itemBySlug, priceLabel } from "@/lib/menu";
import Intro from "@/components/Intro";
import SignaturePours from "@/components/SignaturePours";
import FieldNotes, { type FieldNote } from "@/components/FieldNotes";
import NewSignatures from "@/components/NewSignatures";
import TheRoom from "@/components/TheRoom";
import Lounge from "@/components/Lounge";
import Visit from "@/components/Visit";
import { listPublic, publicFileExists } from "@/lib/assets";
import { withBase } from "@/lib/base";
import { loungePhoto, roomRowOne, roomRowTwo, visitPhoto } from "@/lib/gallery";

export default function Home() {
  const gallery = new Set(listPublic("gallery"));
  const dishes = new Set(listPublic("dishes"));
  const g = (file: string) => (gallery.has(file) ? withBase(`/gallery/${file}`) : null);
  const d = (slug: string) => (dishes.has(`${slug}.webp`) ? withBase(`/dishes/${slug}.webp`) : null);

  // Field Notes dish → its menu item (for an optional price)
  const NOTE_MENU: Record<string, string> = {
    "bharwan-paneer-tikka": "bharwan-paneer-tikka",
    "kung-pao-rice-bowl": "kung-pao-rice-bowl",
    "achari-caesar-salad": "achari-caesar-salad",
    "spinach-green-chilli-pasta": "spinach-green-chili-pasta",
  };
  const notesRaw: FieldNote[] = [
    {
      slug: "bharwan-paneer-tikka",
      name: "Bharwan Paneer Tikka",
      no: 11,
      bg: "#F6E8D6",
      effects: ["Table-wide attention", "Reduced conversation", "Rapid plate depletion"],
      src: d("bharwan-paneer-tikka"),
      alt: "Bharwan paneer tikka, stuffed paneer cubes charred from the tandoor",
    },
    {
      slug: "kung-pao-rice-bowl",
      name: "Kung Pao Rice Bowl",
      no: 19,
      bg: "#F3E3D0",
      effects: ["Increased fork activity", "Heightened anticipation", "Accelerated consumption"],
      src: d("kung-pao-rice-bowl"),
      alt: "Kung pao rice bowl in a stoneware bowl",
    },
    {
      slug: "achari-caesar-salad",
      name: "Achari Caesar Salad",
      bg: "#EFE6D4",
      note: "Our Caesar, reinvented with an Indian twist. With chicken.",
      src: d("achari-caesar-salad"),
      alt: "Achari Caesar salad with grilled chicken, shaved cheese, croutons, parsley and a purple edible flower in a grey stoneware bowl",
    },
    {
      slug: "spinach-green-chilli-pasta",
      name: "Spinach & Green Chilli Pasta",
      bg: "#E6EBD9",
      src: d("spinach-green-chilli-pasta"),
      alt: "Spinach and green chilli pasta in a creamy green sauce",
    },
    {
      // TODO: confirm Summer Madness is still on the menu
      slug: "summer-mango-desserts",
      name: "Summer Madness",
      note: "Mangomisu, mango mousse and mango tart.",
      bg: "#F7E7C8",
      src: d("summer-mango-desserts"),
      alt: "Three mango desserts: mangomisu, mango mousse and mango tart",
    },
  ];
  const notes = notesRaw.map((n) => ({ ...n, price: NOTE_MENU[n.slug] ? priceLabel(itemBySlug(NOTE_MENU[n.slug])) : null }));

  // Higgsfield films, downloaded by `npm run photos` (see scripts/photo-sources.json)
  const grinderFilm = publicFileExists("video/grinder.mp4");
  const clips = drinks.map((x) => x.slug).filter((s) => publicFileExists(`video/drink-${s}.mp4`));

  const row = (photos: typeof roomRowOne) => photos.map((p) => ({ ...p, src: g(p.file) }));

  return (
    <>
      <main id="main">
        <HeroSwirl
          src={withBase("/video/hero-swirl.mp4")}
          srcMobile={withBase("/video/hero-swirl-m.mp4")}
          poster={withBase("/video/hero-swirl.webp")}
          posterMobile={withBase("/video/hero-swirl-m.webp")}
          posterFallback={withBase("/video/hero-swirl.jpg")}
        />
        <Intro film={grinderFilm ? { src: withBase("/video/grinder.mp4"), poster: withBase("/video/grinder.jpg") } : null} />
        <SignaturePours clips={clips} />
        <FieldNotes notes={notes} />
        <NewSignatures src={g("ube-collection.webp")} />
        <TheRoom rowOne={row(roomRowOne)} rowTwo={row(roomRowTwo)} />
        <Lounge src={g(loungePhoto.file)} />
        <Visit src={g(visitPhoto.file)} />
      </main>
    </>
  );
}
