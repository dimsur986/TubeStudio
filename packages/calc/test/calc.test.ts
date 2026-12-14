import { describe, it, expect } from 'vitest';
import { collapseByDate, mergeApiDaily, weeklyReportText, rollingSum, progressPct, remaining, requiredDaily, projectRolling, scoreVideos, toSRT, parseCSV, etaDays, channelHealth } from '../src/index';

const rows = Array.from({ length: 10 }, (_, i) => ({ date: `2026-01-${String(i + 1).padStart(2, '0')}`, shortsViews: 100 }));
describe('calc', () => {
  it('rolling window sums only the window', () => {
    expect(rollingSum(rows, 'shortsViews', '2026-01-10', 3)).toBe(300);
    expect(rollingSum(rows, 'shortsViews', '2026-01-10', 30)).toBe(1000);
  });
  it('progress math', () => {
    expect(progressPct(5, 20)).toBe(25);
    expect(remaining(20, 25)).toBe(0);
    expect(requiredDaily(900, 9)).toBe(100);
  });
  it('rolling projection drops old data', () => {
    const p = projectRolling(rows, 'shortsViews', '2026-01-10', 10, '2026-01-15', 100, 1);
    expect(p.kept).toBe(500); // only Jan 6..10 remain inside (Jan5, Jan15]
    expect(p.projected).toBe(1000);
  });
  it('eta', () => { expect(etaDays(100, 10)).toBe(10); expect(etaDays(100, 0)).toBeNull(); expect(etaDays(0, 0)).toBe(0); });
  it('score is relative and bounded', () => {
    const s = scoreVideos([{ id: 'a', views: 100, watchHours: 10, avgViewPct: 80, subsGained: 5, shares: 3 }, { id: 'b', views: 10, watchHours: 1, avgViewPct: 20, subsGained: 0, shares: 0 }]);
    expect(s.a).toBeGreaterThan(s.b); expect(s.a).toBeLessThanOrEqual(100);
  });
  it('srt', () => { expect(toSRT([{ seconds: 3, narration: 'Halo' }, { seconds: 2.5, narration: 'Dunia' }])).toContain('00:00:03,000 --> 00:00:05,500'); });
  it('csv', () => { expect(parseCSV('a,b\n1,"x,y"')).toEqual([{ a: '1', b: 'x,y' }]); });
  it('health returns null total with no data', () => { expect(channelHealth([], [], '2026-01-10', 0).total).toBeNull(); });
});

describe('automation helpers', () => {
  it('collapse prefers api over manual and fills missing fields', () => {
    const r = collapseByDate([{ date: '2026-01-01', shortsViews: 10, source: 'manual' }, { date: '2026-01-01', shortsViews: 99, source: 'youtube_api' }, { date: '2026-01-01', subscribers: 5, source: 'manual' }]);
    expect(r).toEqual([{ date: '2026-01-01', subscribers: 5, shortsViews: 99 }]);
  });
  it('mergeApiDaily replaces only api rows', () => {
    const ex = [{ id: 'a', channelId: 'c', date: 'd1', source: 'youtube_api' }, { id: 'b', channelId: 'c', date: 'd1', source: 'manual' }];
    const out = mergeApiDaily(ex, [{ date: 'd1', shortsViews: 1, longViews: 2, watchHours: 3 }], 'c', () => 'n');
    expect(out.map((x) => x.id).sort()).toEqual(['b', 'n']);
  });
  it('weekly report text', () => { expect(weeklyReportText([], '2026-01-10', 'X')).toContain('Belum ada data harian'); });
});
