import type { DietBadge } from "@/lib/menu";

const COLOR = { veg: "#2F7D3A", nonveg: "#B3261E" } as const;

function Square({ kind }: { kind: "veg" | "nonveg" }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-[13px] w-[13px] items-center justify-center rounded-[2px] border-[1.5px] bg-white"
      style={{ borderColor: COLOR[kind] }}
    >
      <span className="h-[6px] w-[6px] rounded-full" style={{ backgroundColor: COLOR[kind] }} />
    </span>
  );
}

/** Indian veg / non-veg marks with a visible text label (from lib/menu dietFor). */
export default function DietMark({ diet }: { diet?: DietBadge | null }) {
  if (!diet) return null;
  const label = diet === "veg" ? "Veg" : diet === "nonveg" ? "Non-veg" : "Veg & non-veg options";
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-ink/70">
      {diet === "both" ? (
        <>
          <Square kind="veg" />
          <Square kind="nonveg" />
        </>
      ) : (
        <Square kind={diet} />
      )}
      {label}
    </span>
  );
}
