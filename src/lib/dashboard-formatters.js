export function formatINRCompact(value, { zeroLabel = "₹0" } = {}) {
  const num = Number(value || 0);
  if (!num) return zeroLabel;
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)}Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(1)}L`;
  return `₹${Math.round(num).toLocaleString("en-IN")}`;
}

export function formatDurationCompact(seconds) {
  const total = Math.max(0, Math.round(Number(seconds || 0)));
  if (!total) return "0m";
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  return `${secs}s`;
}

export function formatWaitDuration(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes || 0)));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs < 24) return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export function whatsappDirectHref(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 7) return null;
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}`;
}
