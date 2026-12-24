"use client";

import { useEffect, useState } from "react";
import { activeOffer, type Offer } from "@/lib/site";

/** The café's current offer, only while enabled and inside its dates (checked in the browser). */
export default function OfferNote({ className = "" }: { className?: string }) {
  const [offer, setOffer] = useState<Offer | null>(null);
  useEffect(() => setOffer(activeOffer()), []);
  if (!offer) return null;
  const ends = offer.endsAt
    ? new Date(offer.endsAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" })
    : null;
  return (
    <div className={`rounded-[22px] bg-oat px-6 py-5 ${className}`}>
      <p className="text-[20px] font-light text-maroon">{offer.title}</p>
      {offer.description && <p className="mt-1 text-[16px] text-ink/80">{offer.description}</p>}
      <p className="mt-2 text-[14px] text-ink/60">
        {ends && <>Until {ends}. </>}
        {offer.terms}
      </p>
      {offer.url && (
        <a href={offer.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-[44px] items-center text-[16px] text-maroon underline underline-offset-4">
          Book on {offer.platform}<span className="sr-only">, opens in a new tab</span>
        </a>
      )}
    </div>
  );
}
