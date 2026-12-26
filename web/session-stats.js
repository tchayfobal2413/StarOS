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

/** aUEC over the sessions whose balance was seen: { earned, spent, net, perHour, best }; null when none was. */
export function money(list) {
  const known = list.filter((s) => s.money);
  if (!known.length) return null;
  const sum = (f) => known.reduce((n, s) => n + f(s), 0);
  const earned = sum((s) => s.money.earned), spent = sum((s) => s.money.spent), hours = sum((s) => s.played) / 3600000;
  const best = known.filter((s) => net(s) > 0).sort((a, b) => net(b) - net(a)).slice(0, 3);
  return { earned, spent, net: earned - spent, perHour: hours >= 0.25 ? (earned - spent) / hours : null, best };
}
/** Null when the balance wasn't seen. */
export const net = (s) => (s.money ? s.money.earned - s.money.spent : null);
