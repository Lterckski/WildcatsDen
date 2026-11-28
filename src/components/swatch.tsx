/** A round colour chip: garment colour with the print colour in the lower half. */
export function Swatch({ colors, selected, size = "size-6" }: { colors: string[]; selected?: boolean; size?: string }) {
  const [garment = "#ccc", print = garment] = colors;
  return (
    <span
      aria-hidden
      className={`block ${size} rounded-full ring-1 ring-black/15 ring-inset ${selected ? "outline-2 outline-offset-2 outline-maroon" : ""}`}
      style={{ background: `linear-gradient(135deg, ${garment} 55%, ${print} 55%)` }}
    />
  );
}
