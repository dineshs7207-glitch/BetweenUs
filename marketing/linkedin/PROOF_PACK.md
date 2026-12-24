# Betwēn Us: LinkedIn proof pack

Everything here is measured or taken from the repo. Fill the `[ ]` placeholders yourself; don't
publish numbers that aren't in this file.

Live site: https://dineshs7207-glitch.github.io/BetweenUs/

## 1. Case study (short)

**Client:** Betwēn Us, a café in Kondapur, Hyderabad (opened February 2026).
**Brief:** a premium, motion-led site that still gets people to the menu, Zomato, a call or directions in two taps.
**Built:** Next.js 14, TypeScript, Tailwind, GSAP ScrollTrigger, Lenis; films and dish photos generated in
Higgsfield; deployed on GitHub Pages by GitHub Actions; pair-built with Claude Code.

**What changed across three review rounds (measured on a 390 × 844 phone):**

| | Before | After |
|---|---|---|
| Pinned "scroll-jacked" screens | 20.3 | 4.6 |
| Video downloaded on first load (phone) | 15.2 MB | 0.8 MB |
| Video for a full scroll-through | ~51 MB | ~5 MB |
| Largest paint, Lighthouse mobile (local) | 7.0 s | 3.7–4.2 s |
| Lighthouse accessibility | 96 | 100 |
| Drinks reachable from the picker | 1 obvious (5 hidden below the fold) | 6, one tap or swipe each |
| Sound | 5 scroll-triggered effects | 1 original light-jazz loop, off until tapped |

**Honest limits:** Lighthouse mobile performance is 67–76 (JavaScript start-up); the target is 85.
The café still has to confirm hours, Swiggy, WhatsApp and lounge details; nothing was invented.

## 2. Screenshots

- `phase3-before-after.jpg`: drink picker, Come over photo, hero progress (before → after)
- `drink-picker-390x844.png`: the new picker on a phone
- `../betwen-us-launch-ad.mp4`: launch film
- [ ] Your own phone screen recording (see the script below)

## 3. Demo video script (30–45 s, phone screen recording)

1. (0–5 s) Open the site. Hero film; scroll a little: "Pouring…" bar fills as beans become a latte.
2. (5–12 s) Keep scrolling: the about line lights up while the grinder comes apart.
3. (12–20 s) Drink picker: tap Cranberry, swipe to Midnight Mocha, tap the arrow. Every drink is one tap away.
4. (20–27 s) Field Notes cards slide sideways; Purple Dream floods the page purple.
5. (27–35 s) The room walk-through, the lounge doors opening, "Come over" with the hall photo.
6. (35–42 s) Tap "Sound off" for the light-jazz loop, keep scrolling past the footer: it flows back into the hero.
On-screen captions (optional): "Built with Claude Code + Higgsfield" · "0.8 MB of video on first load" · "Accessibility 100".

## 4. Post copy (draft)

> I rebuilt the website for Betwēn Us, a café in Kondapur, Hyderabad.
>
> The goal: an Apple-style scroll story that still gets you to the menu, Zomato, a call or directions in two taps.
>
> Three rounds of real-phone testing changed it a lot:
> • pinned scrolling cut from 20 screens to under 5
> • first-load video from 15 MB to 0.8 MB
> • a drink picker you can tap or swipe, instead of scroll-scrubbing past drinks
> • one original light-jazz loop (off until you tap) instead of sound effects
>
> Built with Next.js, GSAP and Lenis, films and dish photos generated in Higgsfield, pair-programmed with Claude Code.
>
> Live: https://dineshs7207-glitch.github.io/BetweenUs/
> [ ] tag the café's page if they agree

## 5. Carousel (6 slides)

1. "A café website that feels like a product launch" + hero screenshot
2. "Problem: beautiful, but people got stuck scrolling" + before shot
3. "Fix: 20 → 4.6 pinned screens" + scroll diagram
4. "Every drink one tap away" + picker screenshot
5. "15 MB → 0.8 MB of video on first load"
6. "Built with Next.js · GSAP · Higgsfield · Claude Code" + live link

## 6. Workflow (for the "how I built it" comment)

- Spec in `docs/BRIEF.md`; Claude Code reads `CLAUDE.md` (the project handbook) at the start of every session.
- Higgsfield: GPT Image keyframes → Kling 3.0 films for the hero, grinder and drink clips; menu photos in one style.
- Every round: Playwright walkthroughs on a 390 × 844 phone, Lighthouse, blocked-video and reduced-motion tests,
  then the owner's own phone test, which wins when the two disagree.
- GitHub Actions builds a static export and publishes it to GitHub Pages on every push.

## 7. Pricing one-pager (placeholders)

| Package | Includes | Price |
|---|---|---|
| Starter | One-page site, menu, maps, order links | [ ] |
| Signature | Scroll story, generated films/photos, menu browser, sound | [ ] |
| Care | Monthly updates: menu, hours, rating refresh, offers | [ ] / month |
