// The order of leads the user last saw in a list, so a lead page can offer Prev / Next
// without loading every lead. Kept per browser tab (sessionStorage).

const KEY = "smoothsales_lead_queue";
const MAX = 2000;

export function saveLeadQueue(ids) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify((ids || []).slice(0, MAX).map(String)));
  } catch {
    /* storage full or blocked: Prev / Next just stays off */
  }
}

/** → { index, total, prevId, nextId } for a lead id, or index -1 when it is not in the queue. */
export function leadNeighbours(id) {
  let ids = [];
  try {
    const parsed = JSON.parse(sessionStorage.getItem(KEY) || "[]");
    ids = Array.isArray(parsed) ? parsed : [];
  } catch {
    ids = [];
  }
  const index = ids.indexOf(String(id));
  return {
    index,
    total: ids.length,
    prevId: index > 0 ? ids[index - 1] : null,
    nextId: index >= 0 && index < ids.length - 1 ? ids[index + 1] : null,
  };
}
