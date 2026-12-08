export function formatRelativeTime(isoString: string): string {
  const timestamp = Date.parse(isoString.includes("T") ? isoString : `${isoString}Z`);
  if (Number.isNaN(timestamp)) return "recently";

  const seconds = Math.round((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;

  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;

  return new Date(timestamp).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: days > 300 ? "numeric" : undefined,
  });
}
