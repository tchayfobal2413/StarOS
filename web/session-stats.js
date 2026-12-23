// Sums over the player's sessions (bridge/src/sessions.rs): plain functions, no display.

const midnight = (at) => { const d = new Date(at); d.setHours(0, 0, 0, 0); return d; };

/** Time played on each of the last `count` days, oldest first. A session over midnight is shared between its days. */
export function byDay(list, now, count = 30) {
  const days = [];
  for (let i = count - 1; i >= 0; i--) {
    const from = midnight(now);
    from.setDate(from.getDate() - i); // a day isn't always 24 h long
    const to = new Date(from);
    to.setDate(to.getDate() + 1);
    const day = { at: +from, to: +to, played: 0, sessions: 0 };
    for (const s of list) {
      const inside = Math.min(s.end, day.to) - Math.max(s.start, day.at);
      if (inside > 0) {
        day.played += s.played * (inside / Math.max(1, s.end - s.start));
        day.sessions++;
      }
    }
    days.push(day);
  }
  return days;
}

/** Time per ship (or place) over the sessions, the longest first. */
export function totals(list, key) {
  const sums = new Map();
  for (const s of list) for (const { name, ms } of s[key]) sums.set(name, (sums.get(name) ?? 0) + ms);
  return [...sums].map(([name, ms]) => ({ name, ms })).sort((a, b) => b.ms - a.ms);
}

export function duration(ms) {
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, '0')}` : ''}`;
}
