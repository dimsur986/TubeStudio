import { useMemo } from 'react';
import { useStore, useChannel, today } from './store';
import { collapseByDate, scoreVideos, median, rollingSum, avgDaily, progressPct, remaining, requiredDaily, deadline, remainingDays, etaDays, Row } from '@calc';

export function useChannelData() {
  const ch = useChannel(); const snaps = useStore((s) => s.snaps); const videos = useStore((s) => s.videos); const weights = useStore((s) => s.settings.weights);
  return useMemo(() => {
    const raw = snaps.filter((x) => x.channelId === ch?.id).sort((a, b) => a.date.localeCompare(b.date));
    const rows: Row[] = collapseByDate(raw);
    const vids = videos.filter((v) => v.channelId === ch?.id);
    const sc = scoreVideos(vids.map((v) => ({ id: v.id, views: v.views, watchHours: v.watchHours, avgViewPct: v.avgViewPct, subsGained: v.subsGained, shares: v.shares })), weights);
    const scored = vids.map((v) => ({ ...v, score: sc[v.id] ?? 0 }));
    const med = median(scored.map((v) => v.score));
    return { ch, rows, raw, vids: scored, med };
  }, [ch, snaps, videos, weights]);
}
/** Monetization numbers derived from targets + rolling windows. */
export function useProgress(asOf = today()) {
  const d = useChannelData(); const t = d.ch?.targets;
  if (!t) return { ...d, p: null as any };
  const sCur = rollingSum(d.rows, 'shortsViews', asOf, t.shortsWindow); const wCur = rollingSum(d.rows, 'watchHours', asOf, t.watchWindow);
  const subsRows = d.rows.filter((r) => r.subscribers != null); const subs = subsRows.length ? subsRows[subsRows.length - 1].subscribers! : null;
  const sEnd = deadline(t.start, t.shortsWindow), wEnd = deadline(t.start, t.watchWindow);
  const sRem = remaining(t.shortsTarget, sCur), wRem = remaining(t.watchTarget, wCur); const sDays = remainingDays(sEnd, asOf), wDays = remainingDays(wEnd, asOf);
  const sPace = avgDaily(d.rows, 'shortsViews', asOf), wPace = avgDaily(d.rows, 'watchHours', asOf);
  return { ...d, p: { asOf, sCur, wCur, subs, sPct: progressPct(sCur, t.shortsTarget), wPct: progressPct(wCur, t.watchTarget), subPct: subs == null ? 0 : progressPct(subs, t.subsTarget), sRem, wRem, sDays, wDays, sEnd, wEnd, sReq: requiredDaily(sRem, sDays), wReq: requiredDaily(wRem, wDays), sPace, wPace, sEta: etaDays(sRem, sPace), wEta: etaDays(wRem, wPace) } };
}
