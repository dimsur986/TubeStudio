export type Row = { date: string; subscribers?: number; shortsViews?: number; longViews?: number; watchHours?: number };
export const DAY = 86400000;
export const toDate = (s: string) => new Date(s + 'T00:00:00Z');
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => iso(new Date(toDate(s).getTime() + n * DAY));
export const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);

/** Sum of daily values inside the rolling window (end-windowDays, end]. */
export function rollingSum(rows: Row[], key: keyof Row, end: string, windowDays: number) {
  const start = addDays(end, -(windowDays - 1));
  return rows.filter((r) => r.date >= start && r.date <= end).reduce((s, r) => s + (Number(r[key]) || 0), 0);
}
export const progressPct = (current: number, target: number) => (target > 0 ? (current / target) * 100 : 0);
export const remaining = (target: number, current: number) => Math.max(0, target - current);
export const requiredDaily = (rem: number, days: number) => (days > 0 ? rem / days : rem);
export const deadline = (start: string, windowDays: number) => addDays(start, windowDays);
export const remainingDays = (end: string, today: string) => Math.max(0, daysBetween(today, end));

/** Average per calendar day over the last n days (days without data count as 0). */
export function avgDaily(rows: Row[], key: keyof Row, end: string, n = 14) {
  return rollingSum(rows, key, end, n) / n;
}
/** Naive ETA at the current average pace (ignores rolling drop-off). null when pace is 0. */
export function etaDays(rem: number, daily: number) {
  if (rem <= 0) return 0;
  return daily > 0 ? Math.ceil(rem / daily) : null;
}
/**
 * Rolling-window projection at deadline D: data still inside (D-window, D] + new days * pace * multiplier.
 */
export function projectRolling(rows: Row[], key: keyof Row, today: string, windowDays: number, deadlineDate: string, pace: number, mult: number) {
  const days = remainingDays(deadlineDate, today);
  const winStart = addDays(deadlineDate, -windowDays);
  const kept = rows.filter((r) => r.date > winStart && r.date <= today).reduce((s, r) => s + (Number(r[key]) || 0), 0);
  return { kept, newDays: days, projected: kept + pace * mult * days };
}

export type VideoMetrics = { id: string; views: number; watchHours: number; avgViewPct: number; subsGained: number; shares: number };
export type Weights = { views: number; retention: number; watchTime: number; subs: number; shares: number };
export const defaultWeights: Weights = { views: 30, retention: 25, watchTime: 20, subs: 15, shares: 10 };
/** Internal comparison score (0-100). NOT YouTube's algorithm. Normalised by the max within the given set. */
export function scoreVideos(vs: VideoMetrics[], w: Weights = defaultWeights) {
  const max = (f: (v: VideoMetrics) => number) => Math.max(1e-9, ...vs.map(f));
  const mv = max((v) => v.views), mw = max((v) => v.watchHours), ms = max((v) => v.subsGained), mh = max((v) => v.shares);
  const tw = w.views + w.retention + w.watchTime + w.subs + w.shares || 1;
  const out: Record<string, number> = {};
  for (const v of vs) {
    const s = w.views * (v.views / mv) + w.retention * Math.min(1, (v.avgViewPct || 0) / 100) + w.watchTime * (v.watchHours / mw) + w.subs * (v.subsGained / ms) + w.shares * (v.shares / mh);
    out[v.id] = Math.round((s / tw) * 1000) / 10;
  }
  return out;
}
export const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));

export type HealthPart = { key: string; score: number | null; detail: string };
export function channelHealth(rows: Row[], vids: { publishedAt: string; type: string; views: number; likes: number; comments: number; shares: number; avgViewPct: number; score?: number }[], today: string, plannedPerWeek: number) {
  const parts: HealthPart[] = [];
  const recent = vids.filter((v) => v.publishedAt && daysBetween(v.publishedAt, today) >= 0 && daysBetween(v.publishedAt, today) < 28).length;
  parts.push(plannedPerWeek > 0 ? { key: 'consistency', score: clamp((recent / (plannedPerWeek * 4)) * 100), detail: `${recent} video / 28 hari vs rencana ${plannedPerWeek * 4}` } : { key: 'consistency', score: null, detail: 'Rencana upload belum diisi' });
  const cur = rollingSum(rows, 'shortsViews', today, 28) + rollingSum(rows, 'longViews', today, 28);
  const prev = rollingSum(rows, 'shortsViews', addDays(today, -28), 28) + rollingSum(rows, 'longViews', addDays(today, -28), 28);
  parts.push(cur + prev === 0 ? { key: 'views', score: null, detail: 'Belum ada data views harian' } : { key: 'views', score: prev === 0 ? 100 : clamp(50 + (cur / prev - 1) * 50), detail: `${cur} vs ${prev} (28 hari)` });
  const subs = rows.filter((r) => r.subscribers != null).sort((a, b) => a.date.localeCompare(b.date));
  if (subs.length >= 2) { const last = subs[subs.length - 1]; const ref = [...subs].reverse().find((r) => daysBetween(r.date, last.date) >= 28) || subs[0]; const g = ref.subscribers! > 0 ? last.subscribers! / ref.subscribers! - 1 : 1; parts.push({ key: 'subs', score: clamp(50 + g * 200), detail: `${ref.subscribers} -> ${last.subscribers}` }); } else parts.push({ key: 'subs', score: null, detail: 'Butuh >= 2 snapshot subscriber' });
  const tv = vids.reduce((s, v) => s + v.views, 0);
  parts.push(tv > 0 ? { key: 'engagement', score: clamp((vids.reduce((s, v) => s + v.likes + v.comments + v.shares, 0) / tv / 0.05) * 100), detail: 'Engagement rate (5% = 100)' } : { key: 'engagement', score: null, detail: 'Belum ada data video' });
  const longs = vids.filter((v) => v.type === 'long' && v.avgViewPct > 0);
  parts.push(longs.length ? { key: 'watch', score: clamp((longs.reduce((s, v) => s + v.avgViewPct, 0) / longs.length / 50) * 100), detail: 'Rata-rata % ditonton long-form (50% = 100)' } : { key: 'watch', score: null, detail: 'Belum ada data retensi long-form' });
  const sc = vids.filter((v) => v.score != null);
  if (sc.length >= 3) { const m = median(sc.map((v) => v.score!)); parts.push({ key: 'performance', score: clamp((sc.filter((v) => v.score! >= m * 0.75).length / sc.length) * 100), detail: 'Porsi video di atas 75% median skor' }); } else parts.push({ key: 'performance', score: null, detail: 'Butuh >= 3 video' });
  const ok = parts.filter((p) => p.score != null);
  return { parts, total: ok.length ? Math.round(ok.reduce((s, p) => s + p.score!, 0) / ok.length) : null, used: ok.length };
}

export const fmtSrt = (sec: number) => { const ms = Math.round(sec * 1000); const p = (n: number, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
export function toSRT(scenes: { seconds: number; narration: string }[]) {
  let t = 0; return scenes.filter((s) => s.narration?.trim()).map((s, i) => { const a = t; t += Number(s.seconds) || 0; return `${i + 1}\n${fmtSrt(a)} --> ${fmtSrt(t)}\n${s.narration.trim()}\n`; }).join('\n');
}
export function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean); if (lines.length < 2) return [];
  const split = (l: string) => { const o: string[] = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map((x) => x.trim()); };
  const h = split(lines[0]); return lines.slice(1).map((l) => { const v = split(l); const r: Record<string, string> = {}; h.forEach((k, i) => (r[k] = v[i] ?? '')); return r; });
}

/** Several sources can hold the same date (manual / csv / api). Keep ONE value per date and field so windows never double count. */
const PRIO: Record<string, number> = { youtube_api: 3, csv: 2, manual: 1 };
export function collapseByDate<T extends Row & { source?: string }>(rows: T[]): Row[] {
  const by = new Map<string, T[]>();
  for (const r of rows) (by.get(r.date) || by.set(r.date, []).get(r.date)!).push(r);
  const out: Row[] = [];
  for (const [date, list] of by) {
    const s = [...list].sort((a, b) => (PRIO[b.source || 'manual'] || 0) - (PRIO[a.source || 'manual'] || 0));
    const m: Row = { date };
    for (const k of ['subscribers', 'shortsViews', 'longViews', 'watchHours'] as const) { const hit = s.find((r) => r[k] != null); if (hit) m[k] = hit[k]; }
    out.push(m);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
/** Replace only YouTube-API rows for the given dates (manual/csv rows stay). */
export function mergeApiDaily<T extends { id?: string; channelId?: string; date: string; source?: string }>(existing: T[], incoming: { date: string; shortsViews: number; longViews: number; watchHours: number }[], channelId: string, mkId: () => string): any[] {
  const dates = new Set(incoming.map((r) => r.date));
  const kept = existing.filter((x) => !(x.channelId === channelId && x.source === 'youtube_api' && dates.has(x.date)));
  return [...kept, ...incoming.map((r) => ({ id: mkId(), channelId, source: 'youtube_api', ...r }))];
}
export function weeklyReportText(rows: Row[], today: string, channelName: string) {
  const c = collapseByDate(rows); const lines = [`Laporan mingguan ${channelName} (${today})`];
  for (const [k, l] of [['shortsViews', 'Shorts views'], ['longViews', 'Long-form views'], ['watchHours', 'Watch hours']] as const) {
    const a = rollingSum(c, k, today, 7), b = rollingSum(c, k, addDays(today, -7), 7);
    lines.push(`- ${l}: ${Math.round(a * 10) / 10} (minggu lalu ${Math.round(b * 10) / 10}${b > 0 ? `, ${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}%` : ''})`);
  }
  const subs = c.filter((r) => r.subscribers != null); if (subs.length >= 2) lines.push(`- Subscriber: ${subs[subs.length - 1].subscribers} (selisih snapshot terakhir ${subs[subs.length - 1].subscribers! - subs[subs.length - 2].subscribers!})`);
  if (!c.length) lines.push('- Belum ada data harian.');
  lines.push('Catatan: angka dari data yang tercatat; cocokkan dengan YouTube Studio.');
  return lines.join('\n');
}
