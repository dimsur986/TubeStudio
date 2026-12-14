import React, { useState } from 'react';
import { Page, Card, Field, Num, Badge, Empty, nf } from '../ui';
import { useStore, update, uid, today, defaultTargets, Channel, getState } from '../store';
import { useChannelData } from '../data';
import { channelHealth } from '@calc';
import { ytChannel } from '../api';

const blank = (): Channel => ({ id: uid(), name: '', url: '', channelId: '', niche: '', subNiche: '', audience: '', country: 'Indonesia', language: 'Bahasa Indonesia', style: '', description: '', monetizationTarget: 'YouTube Partner Program', targets: defaultTargets(), plannedShortsPerDay: 1, plannedLongPerWeek: 1, source: 'manual' });
const LABEL: Record<string, string> = { consistency: 'Konsistensi upload', views: 'Pertumbuhan views', subs: 'Pertumbuhan subscriber', engagement: 'Engagement', watch: 'Watch time', performance: 'Performa konten' };

export default function ChannelPage() {
  const chs = useStore((s) => s.channels); const { ch, rows, vids } = useChannelData();
  const [f, setF] = useState<Channel>(blank()); const [editing, setEditing] = useState(false); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const set = (k: keyof Channel, v: any) => setF({ ...f, [k]: v });
  const save = () => { if (!f.name.trim()) return alert('Nama channel wajib diisi'); update((s) => ({ channels: s.channels.some((c) => c.id === f.id) ? s.channels.map((c) => (c.id === f.id ? f : c)) : [...s.channels, f], activeChannel: s.activeChannel || f.id }), 'Channel disimpan: ' + f.name); setEditing(false); setF(blank()); };
  const sync = async () => {
    if (!ch) return; const id = ch.channelId.trim(); setBusy(true); setMsg('');
    try {
      const r = await ytChannel(id || 'mine');
      update((s) => ({
        channels: s.channels.map((c) => (c.id === ch.id ? { ...c, source: 'youtube_api', lastSync: new Date().toISOString(), channelId: c.channelId || r.channel.id } : c)),
        snaps: r.channel.subscribers != null ? [...s.snaps.filter((x) => !(x.channelId === ch.id && x.date === today() && x.source === 'youtube_api')), { id: uid(), channelId: ch.id, date: today(), subscribers: r.channel.subscribers, source: 'youtube_api' as const }] : s.snaps,
        videos: [...s.videos.filter((v) => !(v.channelId === ch.id && r.videos.some((x: any) => x.youtubeId === v.youtubeId))), ...r.videos.map((x: any) => ({ id: uid(), channelId: ch.id, youtubeId: x.youtubeId, title: x.title, type: x.typeGuess, publishedAt: x.publishedAt, url: x.url, views: x.views, watchHours: 0, avgViewPct: 0, avgViewSec: 0, subsGained: 0, likes: x.likes, comments: x.comments, shares: 0, impressions: 0, ctr: 0, swipedAwayPct: 0, source: 'youtube_api' as const }))],
      }), 'Sinkron YouTube Data API');
      setMsg(`Berhasil: ${r.videos.length} video diambil. Tipe Shorts/long hanya perkiraan dari durasi (<=3 menit) - koreksi di Analytics bila perlu. Watch time & retensi butuh YouTube Analytics (OAuth) atau input manual.`);
    } catch (e: any) { setMsg('Gagal: ' + e.message); } finally { setBusy(false); }
  };
  const health = ch ? channelHealth(rows, vids, today(), ch.plannedShortsPerDay * 7 + ch.plannedLongPerWeek) : null;
  return (
    <Page title="Channel Intelligence" desc="Identitas channel, koneksi data, dan Channel Health Score." actions={<button className="btn-p" onClick={() => { setF(blank()); setEditing(true); }}>+ Channel baru</button>}>
      {editing && (
        <Card title={chs.some((c) => c.id === f.id) ? 'Edit channel' : 'Channel baru'}>
          <div className="grid gap-3 md:grid-cols-3">
            {([['name', 'Channel Name'], ['url', 'Channel URL'], ['channelId', 'Channel ID (UC...)'], ['niche', 'Niche'], ['subNiche', 'Sub-niche'], ['audience', 'Target Audience'], ['country', 'Target Negara'], ['language', 'Target Bahasa'], ['style', 'Content Style'], ['monetizationTarget', 'Target Monetization']] as [keyof Channel, string][]).map(([k, l]) => <Field key={k} label={l}><input className="inp" value={f[k] as string} onChange={(e) => set(k, e.target.value)} /></Field>)}
            <Field label="Rencana Shorts / hari"><Num value={f.plannedShortsPerDay} onChange={(n) => set('plannedShortsPerDay', n)} /></Field>
            <Field label="Rencana long-form / minggu"><Num value={f.plannedLongPerWeek} onChange={(n) => set('plannedLongPerWeek', n)} /></Field>
            <div className="md:col-span-3"><Field label="Channel Description"><textarea className="inp h-20" value={f.description} onChange={(e) => set('description', e.target.value)} /></Field></div>
          </div>
          <div className="mt-3 flex gap-2"><button className="btn-p" onClick={save}>Simpan</button><button className="btn-s" onClick={() => setEditing(false)}>Batal</button></div>
        </Card>
      )}
      {!chs.length && !editing && <Empty>Belum ada channel. Klik "+ Channel baru" untuk memulai.</Empty>}
      <div className="grid gap-3 md:grid-cols-2">
        {chs.map((c) => (
          <Card key={c.id} title={c.name} right={<div className="flex items-center gap-2"><Badge tone={c.source === 'youtube_api' ? 'green' : 'slate'}>{c.source === 'youtube_api' ? 'Sumber: YouTube API' : 'Sumber: manual'}</Badge><button className="btn-s" onClick={() => { setF(c); setEditing(true); }}>Edit</button><button className="btn-d" onClick={() => confirm('Hapus channel beserta datanya?') && update((s) => ({ channels: s.channels.filter((x) => x.id !== c.id), snaps: s.snaps.filter((x) => x.channelId !== c.id), videos: s.videos.filter((x) => x.channelId !== c.id), activeChannel: s.activeChannel === c.id ? '' : s.activeChannel }), 'Channel dihapus')}>Hapus</button></div>}>
            <div className="text-sm text-slate-500">{c.niche || '-'} {c.subNiche && '/ ' + c.subNiche} - {c.country} - {c.language}</div>
            <div className="mt-1 text-[11px] text-slate-400">ID workspace: <code>{c.id}</code> (untuk AUTOMATION_CHANNEL_ID)</div>
            {c.lastSync && <div className="mt-1 text-xs text-slate-400">Sinkron terakhir: {new Date(c.lastSync).toLocaleString('id-ID')}</div>}
          </Card>
        ))}
      </div>
      {ch && (<>
        <Card title="Koneksi data YouTube" right={<button className="btn-p" disabled={busy} onClick={sync}>{busy ? 'Menyinkronkan...' : 'Sinkron dari YouTube'}</button>}>
          <p className="text-sm text-slate-500">Mengambil info channel, daftar video, dan statistik publik via YouTube Data API v3 (butuh <code>YOUTUBE_API_KEY</code> di backend). Isi Channel ID, atau hubungkan OAuth di Settings lalu sinkron channel milik Anda. Tanpa API, input data manual/CSV di Analytics tetap berfungsi.</p>
          {msg && <div className="mt-2 rounded-lg bg-slate-100 p-2 text-sm dark:bg-navy-700">{msg}</div>}
        </Card>
        <Card title="Channel Health Score" right={<Badge tone={health?.total == null ? 'slate' : health.total >= 70 ? 'green' : health.total >= 40 ? 'amber' : 'red'}>{health?.total == null ? 'Belum cukup data' : health.total + ' / 100'}</Badge>}>
          <p className="mb-3 text-xs text-slate-500">Skor internal (heuristik) dari komponen yang punya data. Bukan skor resmi YouTube. Dihitung dari {health?.used}/6 komponen.</p>
          <div className="grid gap-2 md:grid-cols-2">{health?.parts.map((p) => (<div key={p.key} className="rounded-xl border p-3 dark:border-slate-700"><div className="flex justify-between text-sm"><span>{LABEL[p.key]}</span><b>{p.score == null ? 'n/a' : Math.round(p.score)}</b></div><div className="mt-1 h-1.5 rounded bg-slate-200 dark:bg-slate-700"><div className="h-1.5 rounded bg-brand" style={{ width: (p.score ?? 0) + '%' }} /></div><div className="mt-1 text-xs text-slate-500">{p.detail}</div></div>))}</div>
        </Card>
        <Card title="Kategori konten terbaik (berdasarkan data video Anda)">
          {vids.length ? (['short', 'long'] as const).map((t) => { const v = vids.filter((x) => x.type === t); return <div key={t} className="flex justify-between border-b py-1.5 text-sm last:border-0 dark:border-slate-700"><span>{t === 'short' ? 'Shorts' : 'Long-form'} ({v.length} video)</span><span>rata-rata views {nf(v.length ? v.reduce((s, x) => s + x.views, 0) / v.length : 0)}</span></div>; }) : <Empty>Belum ada data video.</Empty>}
        </Card>
      </>)}
    </Page>
  );
}
