// Remounts on every page change (not on #section jumps), so each new page fades in.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="rise">{children}</div>;
}
