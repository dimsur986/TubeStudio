import React, { useState } from 'react';
import { Page, Card, Field, Num, Empty, NoChannel, ManualFallback, AIError, useAI, nf } from '../ui';
import { useStore, update, uid, today, getState } from '../store';
import { useProgress } from '../data';
import { projectRolling, deadline } from '@calc';

const DIST = ['edukasi', 'entertainment', 'storytelling', 'tutorial', 'eksperimen'] as const;
export default function Strategy() {
  const { ch, rows, p } = useProgress(); const dist = useStore((s) => s.distribution); const sc = useStore((s) => s.settings.scenario); const plans = useStore((s) => s.plans);
  const [days, setDays] = useState(90); const [sPerDay, setSPerDay] = useState(ch?.plannedShortsPerDay ?? 1); const [lPerWeek, setLPerWeek] = useState(ch?.plannedLongPerWeek ?? 1);
  const [avgShort, setAvgShort] = useState(0); const [avgLong, setAvgLong] = useState(0); const [conv, setConv] = useState(0.1); const [watchPerLong, setWatchPerLong] = useState(0);
  const ai = useAI('growth_plan');
  if (!ch || !p) return <Page title="Growth Strategy"><NoChannel /></Page>;
  const t = ch.targets; const totalShorts = Math.round(sPerDay * days); const totalLong = Math.round((lPerWeek * days) / 7);
  const distSum = Object.values(dist).reduce((a, b) => a + b, 0);
  const viewsPerShortNeeded = totalShorts ? t.shortsTarget / totalShorts : 0; const subsNeeded = Math.max(0, t.subsTarget - (p.subs ?? 0));
  const hoursPerLongNeeded = totalLong ? t.watchTarget / totalLong : 0;
  const sEnd = deadline(t.start, t.shortsWindow), wEnd = deadline(t.start, t.watchWindow);
  const scen = (['conservative', 'moderate', 'aggressive'] as const).map((k) => ({ k, mult: sc[k], s: projectRolling(rows, 'shortsViews', today(), t.shortsWindow, sEnd, p.sPace, sc[k]).projected, w: projectRolling(rows, 'watchHours', today(), t.watchWindow, wEnd, p.wPace, sc[k]).projected }));
  const input = { language: 'Bahasa Indonesia', niche: ch.niche, subNiche: ch.subNiche, audience: ch.audience, country: ch.country, targets: t, current: { shortsRolling: p.sCur, watchRolling: p.wCur, subscribers: p.subs }, capacity: { shortsPerDay: sPerDay, longPerWeek: lPerWeek, days }, contentDistribution: dist, assumptions: { avgViewsPerShort: avgShort || 'unknown', avgViewsPerLong: avgLong || 'unknown' } };
  const gen = async () => { const r = await ai.run(input); if (r?.data) save(r.data); };
  const save = (plan: any) => update((s) => ({ plans: [{ id: uid(), date: today(), channelId: ch.id, plan }, ...s.plans].slice(0, 20) }), 'Growth plan disimpan');
  const myPlans = plans.filter((x) => x.channelId === ch.id);
  return (
    <Page title="Growth Strategy" desc="Semua proyeksi memakai asumsi yang terlihat dan bisa diubah. Ini simulasi, bukan jaminan.">
      <Card title="Input strategi">
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="Durasi kampanye (hari)"><Num value={days} onChange={setDays} /></Field><Field label="Shorts / hari"><Num value={sPerDay} onChange={setSPerDay} step={0.5} /></Field><Field label="Long-form / minggu"><Num value={lPerWeek} onChange={setLPerWeek} step={0.5} /></Field>
          <Field label="Rata-rata views / Short (asumsi)"><Num value={avgShort} onChange={setAvgShort} /></Field><Field label="Rata-rata views / long-form (asumsi)"><Num value={avgLong} onChange={setAvgLong} /></Field><Field label="Konversi subscriber (% dari views)"><Num value={conv} step={0.01} onChange={setConv} /></Field><Field label="Rata-rata jam tonton / long-form (asumsi)"><Num value={watchPerLong} onChange={setWatchPerLong} step={0.5} /></Field>
        </div>
        <p className="mt-2 text-xs text-slate-500">Target, niche, negara, dan bahasa diambil dari profil channel. Ubah target di Monetization Tracker / Channel.</p>
      </Card>
      <Card title="Production Target">
        <div className="grid gap-3 text-sm md:grid-cols-3">
          <div>Video yang harus dibuat/dipublikasikan: <b>{nf(totalShorts)}</b> Shorts + <b>{nf(totalLong)}</b> long-form</div>
          <div>Target views per Short (rata-rata): <b>{nf(viewsPerShortNeeded)}</b></div>
          <div>Target jam tayang per long-form: <b>{nf(hoursPerLongNeeded, 1)}</b></div>
          <div>Subscriber dibutuhkan: <b>{nf(subsNeeded)}</b></div>
          <div>Target konversi: <b>{avgShort && totalShorts ? nf((subsNeeded / (avgShort * totalShorts + avgLong * totalLong || 1)) * 100, 3) + '% dari views yang diasumsikan' : 'isi asumsi views'}</b></div>
          <div>Hasil asumsi Anda: <b>{avgShort ? nf(avgShort * totalShorts) + ' views Shorts' : '-'}</b> {avgShort && avgShort * totalShorts < t.shortsTarget && <span className="text-amber-600">(di bawah target)</span>}</div>
        </div>
      </Card>
      <Card title="Content Distribution" right={<span className={'text-xs ' + (distSum === 100 ? 'text-emerald-600' : 'text-red-600')}>Total {distSum}%</span>}>
        <div className="grid gap-3 md:grid-cols-5">{DIST.map((k) => <Field key={k} label={k[0].toUpperCase() + k.slice(1) + ' (%)'}><Num value={dist[k]} onChange={(n) => update((s) => ({ distribution: { ...s.distribution, [k]: n } }))} /></Field>)}</div>
        {distSum === 100 && totalShorts > 0 && <div className="mt-2 text-xs text-slate-500">Jumlah Shorts per kategori: {DIST.map((k) => `${k} ${Math.round((totalShorts * dist[k]) / 100)}`).join(' - ')}</div>}
      </Card>
      <Card title="Scenario Planning (proyeksi rolling window sampai batas kampanye)">
        <div className="overflow-x-auto"><table className="w-full"><thead><tr><th className="th">Skenario</th><th className="th">Pengali laju (editable)</th><th className="th">Proyeksi Shorts views ({t.shortsWindow}h)</th><th className="th">vs target</th><th className="th">Proyeksi watch hours ({t.watchWindow}h)</th><th className="th">vs target</th></tr></thead>
          <tbody>{scen.map((x) => <tr key={x.k} className="border-t dark:border-slate-700"><td className="td capitalize">{x.k}</td><td className="td w-28"><Num value={x.mult} step={0.1} onChange={(n) => update((s) => ({ settings: { ...s.settings, scenario: { ...s.settings.scenario, [x.k]: n } } }))} /></td><td className="td">{nf(x.s)}</td><td className="td">{(x.s / t.shortsTarget * 100).toFixed(0)}%</td><td className="td">{nf(x.w, 1)}</td><td className="td">{(x.w / t.watchTarget * 100).toFixed(0)}%</td></tr>)}</tbody></table></div>
        <p className="mt-2 text-xs text-slate-500">Asumsi: laju harian = rata-rata 14 hari terakhir ({nf(p.sPace)} views, {nf(p.wPace, 1)} jam) x pengali. Data lama yang keluar dari jendela rolling dikurangkan. {p.sPace === 0 && 'Laju saat ini 0 - isi data harian agar proyeksi bermakna.'}</p>
      </Card>
      <Card title="Growth Plan 30/60/90/365 hari (AI)" right={<button className="btn-p" onClick={gen} disabled={ai.loading}>{ai.loading ? 'Menyusun...' : 'Generate dengan AI'}</button>}>
        <AIError error={ai.error} />
        <ManualFallback task="growth_plan" input={input} onResult={(r) => r.data && save(r.data)} />
        {myPlans[0] ? (['d30', 'd60', 'd90', 'd365'] as const).map((k) => <div key={k} className="mt-3"><div className="text-sm font-semibold">Strategi {k.slice(1)} hari <span className="text-xs font-normal text-slate-400">({myPlans[0].date})</span></div><ul className="ml-5 list-disc text-sm">{(myPlans[0].plan[k] || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>) : <div className="mt-3"><Empty>Belum ada plan tersimpan.</Empty></div>}
        {myPlans[0]?.plan.assumptions && <div className="mt-3 text-xs text-slate-500">Asumsi AI: {myPlans[0].plan.assumptions.join('; ')}</div>}
      </Card>
    </Page>
  );
}
