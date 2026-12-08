const PALETTE = [
  { background: "#dbe9df", color: "#1f5a45" },
  { background: "#e9e2f5", color: "#4c3a76" },
  { background: "#f6e4d8", color: "#8a4b23" },
  { background: "#e2e8f5", color: "#2f4a7a" },
  { background: "#f2e5e8", color: "#7a2f45" },
];

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function colorFor(name: string) {
  let hash = 0;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) % 9973;
  return PALETTE[hash % PALETTE.length];
}

export function Avatar({
  name,
  size = 32,
  title,
}: {
  name: string;
  size?: number;
  title?: string;
}) {
  const { background, color } = colorFor(name);
  return (
    <span
      title={title ?? name}
      aria-hidden={title ? undefined : true}
      className="inline-flex shrink-0 select-none items-center justify-center rounded-full font-medium"
      style={{
        width: size,
        height: size,
        background,
        color,
        fontSize: Math.max(11, size * 0.38),
      }}
    >
      {initials(name)}
    </span>
  );
}
