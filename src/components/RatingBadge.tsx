import { site } from "@/lib/site";

/**
 * "★ 4.5 on Zomato · 104 dining ratings", linking to the platform page.
 * Always names the platform; renders nothing when site.ratings is empty.
 */
export default function RatingBadge({ className = "" }: { className?: string }) {
  if (!site.ratings.length) return null;
  return (
    <span className={`inline-flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
      {site.ratings.map((r) => (
        <a
          key={r.platform}
          href={r.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] items-center gap-1.5 underline-offset-4 hover:underline"
        >
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 20 20" className="text-[#B8862F]">
            <path fill="currentColor" d="M10 1.5l2.6 5.5 6 .8-4.4 4.1 1.1 6-5.3-2.9-5.3 2.9 1.1-6L1.4 7.8l6-.8z" />
          </svg>
          <span>
            {r.rating.toFixed(1)} on {r.platform} · {r.count} {r.countLabel}
          </span>
          <span className="sr-only">, opens {r.platform} in a new tab</span>
        </a>
      ))}
    </span>
  );
}
