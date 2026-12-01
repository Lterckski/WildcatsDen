/** A round colour chip: garment colour with the print colour in the lower half. */
export function Swatch({
  colors,
  selected,
  outOfStock,
  size = "size-6",
}: {
  colors: string[];
  selected?: boolean;
  outOfStock?: boolean;
  size?: string;
}) {
  const [garment = "#ccc", print = garment] = colors;
  return (
    <span
      aria-hidden
      className={`relative block ${size} rounded-full ring-1 ring-black/15 ring-inset transition-all duration-150 ${
        selected ? "outline-2 outline-offset-2 outline-maroon" : ""
      } ${outOfStock && !selected ? "opacity-55" : ""}`}
      style={{ background: `linear-gradient(135deg, ${garment} 55%, ${print} 55%)` }}
    >
      {outOfStock && (
        <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-maroon/50" />
      )}
    </span>
  );
}
