import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, ReferenceLine, BarChart, Bar, CartesianGrid } from 'recharts';
import { Page, Card, Kpi, Ring, Empty, NoChannel, Badge, nf, pct } from '../ui';
import { useProgress } from '../data';
import { today } from '../store';
import { rollingSum, addDays } from '@calc';

export default function Overview() {
  const [asOf, setAsOf] = useState(today()); const [range, setRange] = useState(90);
  const { ch, rows, vids, p } = useProgress(asOf);
  const shortsSeries = useMemo(() => !ch ? [] : Array.from({ length: range }, (_, i) => { const d = addDays(asOf, -(range - 1 - i)); return { date: d.slice(5), shorts: rollingSum(rows, 'shortsViews', d, ch.targets.shortsWindow) }; }), [rows, ch, asOf, range]);
  const watchSeries = useMemo(() => !ch ? [] : Array.from({ length: 52 }, (_, i) => { const d = addDays(asOf, -(51 - i) * 7); return { date: d.slice(5), hours: rollingSum(rows, 'watchHours', d, ch.targets.watchWindow) }; }), [rows, ch, asOf]);
  if (!ch || !p) return <Page title="Overview Dashboard"><NoChannel /></Page>;
  const t = ch.targets; const empty = rows.length === 0;
  const tot = (k: 'shortsViews' | 'longViews' | 'watchHours') => rows.reduce((s, r) => s + (Number(r[k]) || 0), 0);
  const wk = (end: string, k: 'shortsViews' | 'longViews' | 'watchHours') => rollingSum(rows, k, end, 7);
  const top = [...vids].sort((a, b) => b.score - a.score).slice(0, 5); const recent = [...vids].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 5);
  const dist = ['short', 'long'].map((k) => ({ name: k === 'short' ? 'Shorts' : 'Long-form', views: vids.filter((v) => v.type === k).reduce((s, v) => s + v.views, 0) }));
  const checks: string[] = []; if (empty) checks.push('Belum ada data harian - isi di Analytics > Data Harian atau impor CSV / sinkron API.'); if (!vids.length) checks.push('Belum ada data video.'); if (p.subs == null) checks.push('Belum ada snapshot subscriber.');
  const Eta = ({ d }: { d: number | null }) => <>{d == null ? 'tidak dapat diperkirakan (laju 0)' : d === 0 ? 'target tercapai' : `~${nf(d)} hari pada laju 14 hari terakhir`}</>;
  return (
    <Page title="Overview Dashboard" desc={`${ch.name} - angka berasal dari data yang Anda input / sinkronkan.`} actions={<div className="flex gap-2"><input type="date" className="inp w-auto" value={asOf} onChange={(e) => setAsOf(e.target.value || today())} /><select className="inp w-auto" value={range} onChange={(e) => setRange(+e.target.value)}><option value={30}>30 hari</option><option value={90}>90 hari</option><option value={180}>180 hari</option></select></div>}>
      {checks.length > 0 && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/20">{checks.map((c) => <div key={c}>- {c}</div>)}<Link className="underline" to="/analytics">Buka Analytics</Link></div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Total Subscribers" value={nf(p.subs)} sub={`Target ${nf(t.subsTarget)}`} src="snapshot terakhir" />
        <Kpi label="Total Shorts Views" value={nf(tot('shortsViews'))} src="akumulasi data harian" />
        <Kpi label="Total Long-form Views" value={nf(tot('longViews'))} src="akumulasi data harian" />
        <Kpi label="Total Watch Hours" value={nf(tot('watchHours'), 1)} src="akumulasi data harian" />
        <Kpi label={`Shorts views ${t.shortsWindow} hari`} value={nf(p.sCur)} src="rolling window" />
        <Kpi label={`Watch hours ${t.watchWindow} hari`} value={nf(p.wCur, 1)} src="rolling window" />
        <Kpi label="Video dipublikasikan" value={nf(vids.length)} src="data video" />
        <Kpi label="Pertumbuhan subscriber (7 hari)" value={(() => { const s = rows.filter((r) => r.subscribers != null); if (s.length < 2) return '-'; const last = s[s.length - 1]; const ref = [...s].reverse().find((r) => r.date <= addDays(last.date, -7)) || s[0]; return (last.subscribers! - ref.subscribers! >= 0 ? '+' : '') + nf(last.subscribers! - ref.subscribers!); })()} src="selisih snapshot" />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Target A - Shorts"><div className="flex flex-wrap items-center gap-4"><Ring value={p.sPct} label={`${nf(p.sCur)} / ${nf(t.shortsTarget)}`} /><dl className="space-y-1 text-sm"><div>Pencapaian: <b>{pct(p.sPct)}</b></div><div>Sisa views: <b>{nf(p.sRem)}</b></div><div>Sisa hari ke batas {p.sEnd}: <b>{nf(p.sDays)}</b></div><div>Dibutuhkan/hari: <b>{nf(p.sReq)}</b></div><div>Laju 14 hari: <b>{nf(p.sPace)}</b>/hari</div><div className="text-slate-500">Estimasi: <Eta d={p.sEta} /></div></dl></div></Card>
        <Card title="Target B - Watch Hours"><div className="flex flex-wrap items-center gap-4"><Ring value={p.wPct} color="#7c3aed" label={`${nf(p.wCur, 1)} / ${nf(t.watchTarget)}`} /><dl className="space-y-1 text-sm"><div>Pencapaian: <b>{pct(p.wPct)}</b></div><div>Sisa jam: <b>{nf(p.wRem, 1)}</b></div><div>Sisa hari ke batas {p.wEnd}: <b>{nf(p.wDays)}</b></div><div>Dibutuhkan/hari: <b>{nf(p.wReq, 1)}</b> jam</div><div>Laju 14 hari: <b>{nf(p.wPace, 1)}</b> jam/hari</div><div className="text-slate-500">Estimasi: <Eta d={p.wEta} /></div></dl></div></Card>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title={`Shorts views (rolling ${t.shortsWindow} hari) - ${range} hari terakhir`}><div className="h-56"><ResponsiveContainer><AreaChart data={shortsSeries}><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => nf(v)} width={60} /><Tooltip formatter={(v: any) => nf(v)} /><ReferenceLine y={t.shortsTarget} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'target', fontSize: 10 }} /><Area dataKey="shorts" stroke="#2563eb" fill="#2563eb33" /></AreaChart></ResponsiveContainer></div></Card>
        <Card title={`Watch hours (rolling ${t.watchWindow} hari) - 365 hari terakhir`}><div className="h-56"><ResponsiveContainer><AreaChart data={watchSeries}><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis dataKey="date" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 10 }} width={50} /><Tooltip formatter={(v: any) => nf(v, 1)} /><ReferenceLine y={t.watchTarget} stroke="#f59e0b" strokeDasharray="4 4" /><Area dataKey="hours" stroke="#7c3aed" fill="#7c3aed33" /></AreaChart></ResponsiveContainer></div></Card>
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Card title="Top Performing Videos (skor internal)">{top.length ? top.map((v) => <div key={v.id} className="flex justify-between gap-2 border-b py-1.5 text-sm last:border-0 dark:border-slate-700"><span className="truncate">{v.title}</span><Badge tone="blue">{v.score}</Badge></div>) : <Empty>Belum ada video.</Empty>}</Card>
        <Card title="Recent Published">{recent.length ? recent.map((v) => <div key={v.id} className="flex justify-between gap-2 border-b py-1.5 text-sm last:border-0 dark:border-slate-700"><span className="truncate">{v.title}</span><span className="text-xs text-slate-500">{v.publishedAt}</span></div>) : <Empty>Belum ada video.</Empty>}</Card>
        <Card title="Distribusi views per tipe"><div className="h-40"><ResponsiveContainer><BarChart data={dist}><XAxis dataKey="name" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 10 }} width={50} tickFormatter={(v) => nf(v)} /><Tooltip formatter={(v: any) => nf(v)} /><Bar dataKey="views" fill="#06b6d4" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div></Card>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Weekly Growth Report (7 hari vs 7 hari sebelumnya)">
          {empty ? <Empty>Belum ada data harian.</Empty> : (['shortsViews', 'longViews', 'watchHours'] as const).map((k) => { const a = wk(asOf, k), b = wk(addDays(asOf, -7), k); const g = b ? ((a - b) / b) * 100 : null; return <div key={k} className="flex justify-between border-b py-1.5 text-sm last:border-0 dark:border-slate-700"><span>{k === 'shortsViews' ? 'Shorts views' : k === 'longViews' ? 'Long-form views' : 'Watch hours'}</span><span>{nf(a, 1)} <span className="text-slate-400">vs {nf(b, 1)}</span> {g != null && <Badge tone={g >= 0 ? 'green' : 'red'}>{g >= 0 ? '+' : ''}{g.toFixed(0)}%</Badge>}</span></div>; })}
        </Card>
        <Card title="AI Recommendations" right={<Link to="/advisor" className="btn-p">Tanya AI Advisor</Link>}><p className="text-sm text-slate-500">Rekomendasi berbasis data dibuat oleh AI Growth Advisor dari angka di atas. Tidak ada saran otomatis yang ditampilkan di sini tanpa data pendukung.</p>{!empty && p.sReq > p.sPace * 1.5 && <p className="mt-2 text-sm">Catatan data: kebutuhan harian Shorts ({nf(p.sReq)}) jauh di atas laju 14 hari ({nf(p.sPace)}). Buka Strategy untuk simulasi skenario.</p>}</Card>
      </div>
    </Page>
  );
}
