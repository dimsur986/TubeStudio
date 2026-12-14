import React, { useState } from 'react';
import { Page, Card, Field, Num, Tabs, Empty, Badge, ManualFallback, AIError, useAI, nf } from '../ui';
import { useStore, update, uid, today, useChannel, Idea, Competitor } from '../store';
import { useNavigate } from 'react-router-dom';

export default function Research() {
  const [tab, setTab] = useState('Idea Generator');
  return (<Page title="Content Research" desc="Riset berbasis data yang Anda masukkan - tidak ada klaim 'trending' tanpa sumber.">
    <Tabs tabs={['Idea Generator', 'Tersimpan', 'Trend & Keyword', 'Competitor']} value={tab} onChange={setTab} />
    {tab === 'Idea Generator' && <Gen />}{tab === 'Tersimpan' && <Saved />}{tab === 'Trend & Keyword' && <Trends />}{tab === 'Competitor' && <Comps />}
  </Page>);
}
const toIdea = (x: any): Idea => ({ id: uid(), title: x.title || '', description: x.description || '', audience: x.audience || '', angle: x.angle || '', hook: x.hook || '', formats: x.formats || [], keywords: x.keywords || [], reason: x.reason || '', priority: x.priority || 'medium', evidenceNeeded: x.evidenceNeeded || '', saved: false });
function Gen() {
  const ch = useChannel(); const trends = useStore((s) => s.trends); const [seed, setSeed] = useState(''); const [count, setCount] = useState(8); const [list, setList] = useState<Idea[]>([]); const [sel, setSel] = useState<string[]>([]); const ai = useAI('ideas'); const nav = useNavigate();
  const input = { language: ch?.language || 'Bahasa Indonesia', niche: ch?.niche, subNiche: ch?.subNiche, audience: ch?.audience, country: ch?.country, style: ch?.style, seedTopic: seed, count, verifiedTrendNotes: trends.slice(0, 10).map((t) => ({ keyword: t.keyword, source: t.sourceUrl, note: t.note })) };
  const gen = async () => { const r = await ai.run(input); if (r?.data?.ideas) setList(r.data.ideas.map(toIdea)); };
  const save = (i: Idea) => { update((s) => ({ ideas: [{ ...i, saved: true }, ...s.ideas.filter((x) => x.id !== i.id)] }), 'Ide disimpan'); setList((l) => l.map((x) => (x.id === i.id ? { ...x, saved: true } : x))); };
  const picked = list.filter((i) => sel.includes(i.id));
  return (<>
    <Card title="Generate Ideas" right={<div className="flex gap-2"><button className="btn-p" disabled={ai.loading} onClick={gen}>{ai.loading ? 'Menghasilkan...' : list.length ? 'Regenerate' : 'Generate Ideas'}</button></div>}>
      <div className="grid gap-3 md:grid-cols-3"><div className="md:col-span-2"><Field label="Topik / arah (opsional)"><input className="inp" value={seed} onChange={(e) => setSeed(e.target.value)} placeholder={ch?.niche || 'mis. fakta sains harian'} /></Field></div><Field label="Jumlah ide"><Num value={count} onChange={setCount} min={1} max={20} /></Field></div>
      <p className="mt-2 text-xs text-slate-500">Konteks yang dikirim: niche, audiens, negara channel + catatan tren terverifikasi Anda (tab Trend & Keyword). {!ch && 'Belum ada channel - hasil akan generik.'}</p>
      <div className="mt-2 space-y-2"><AIError error={ai.error} /><ManualFallback task="ideas" input={input} onResult={(r) => r.data?.ideas && setList(r.data.ideas.map(toIdea))} /></div>
    </Card>
    {picked.length >= 2 && <Card title="Compare Ideas" right={<button className="btn-s" onClick={() => setSel([])}>Tutup</button>}><div className="overflow-x-auto"><table className="w-full text-sm"><tbody>{(['title', 'audience', 'angle', 'hook', 'reason', 'priority', 'evidenceNeeded'] as const).map((k) => <tr key={k} className="border-t dark:border-slate-700"><th className="th w-32">{k}</th>{picked.map((i) => <td key={i.id} className="td">{i[k]}</td>)}</tr>)}</tbody></table></div></Card>}
    <div className="grid gap-3 md:grid-cols-2">{list.map((i) => (
      <Card key={i.id} title={i.title} right={<div className="flex items-center gap-2"><Badge tone={i.priority === 'high' ? 'red' : i.priority === 'low' ? 'slate' : 'amber'}>{i.priority}</Badge><label className="text-xs"><input type="checkbox" checked={sel.includes(i.id)} onChange={(e) => setSel(e.target.checked ? [...sel, i.id].slice(-3) : sel.filter((x) => x !== i.id))} /> bandingkan</label></div>}>
        <p className="text-sm">{i.description}</p><dl className="mt-2 space-y-1 text-xs text-slate-500"><div><b>Audiens:</b> {i.audience}</div><div><b>Angle:</b> {i.angle}</div><div><b>Hook:</b> {i.hook}</div><div><b>Format:</b> {i.formats.join(', ')} - <b>Keyword:</b> {i.keywords.join(', ')}</div><div><b>Alasan:</b> {i.reason}</div><div className="text-amber-600"><b>Verifikasi dulu:</b> {i.evidenceNeeded}</div></dl>
        <div className="mt-3 flex gap-2"><button className="btn-s" disabled={i.saved} onClick={() => save(i)}>{i.saved ? 'Tersimpan' : 'Save Idea'}</button><button className="btn-p" onClick={() => { save(i); nav('/studio', { state: { idea: i } }); }}>Add to Content Studio</button></div>
      </Card>))}</div>
    {!list.length && <Empty>Belum ada ide. Klik Generate Ideas.</Empty>}
  </>);
}
function Saved() {
  const ideas = useStore((s) => s.ideas); const nav = useNavigate();
  return ideas.length ? <div className="grid gap-3 md:grid-cols-2">{ideas.map((i) => <Card key={i.id} title={i.title} right={<button className="btn-d" onClick={() => update((s) => ({ ideas: s.ideas.filter((x) => x.id !== i.id) }))}>Hapus</button>}><p className="text-sm">{i.description}</p><div className="mt-2 text-xs text-slate-500">Hook: {i.hook}</div><button className="btn-p mt-3" onClick={() => nav('/studio', { state: { idea: i } })}>Add to Content Studio</button></Card>)}</div> : <Empty>Belum ada ide tersimpan.</Empty>;
}
function Trends() {
  const trends = useStore((s) => s.trends); const [f, setF] = useState({ keyword: '', source: '', sourceUrl: '', note: '' });
  return (<Card title="Catatan tren & keyword (wajib sumber yang bisa diperiksa)">
    <p className="mb-3 text-xs text-slate-500">Aplikasi ini tidak mengarang tren. Catat temuan dari Google Trends, YouTube Search suggest, YouTube Studio Research, dll. beserta URL/sumbernya; catatan ini ikut dipakai Idea Generator.</p>
    <div className="grid gap-2 md:grid-cols-5"><input className="inp" placeholder="Keyword / topik" value={f.keyword} onChange={(e) => setF({ ...f, keyword: e.target.value })} /><input className="inp" placeholder="Sumber (Google Trends...)" value={f.source} onChange={(e) => setF({ ...f, source: e.target.value })} /><input className="inp" placeholder="URL sumber" value={f.sourceUrl} onChange={(e) => setF({ ...f, sourceUrl: e.target.value })} /><input className="inp" placeholder="Catatan" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /><button className="btn-p" onClick={() => { if (!f.keyword || !f.sourceUrl) return alert('Keyword dan URL sumber wajib'); update((s) => ({ trends: [{ id: uid(), ...f, date: today() }, ...s.trends] })); setF({ keyword: '', source: '', sourceUrl: '', note: '' }); }}>Tambah</button></div>
    <table className="mt-3 w-full"><tbody>{trends.map((t) => <tr key={t.id} className="border-t dark:border-slate-700"><td className="td font-medium">{t.keyword}</td><td className="td">{t.source}</td><td className="td"><a className="text-brand underline" href={t.sourceUrl} target="_blank" rel="noreferrer">link</a></td><td className="td">{t.note}</td><td className="td text-xs text-slate-400">{t.date}</td><td className="td"><button className="btn-d" onClick={() => update((s) => ({ trends: s.trends.filter((x) => x.id !== t.id) }))}>x</button></td></tr>)}</tbody></table>
    {!trends.length && <Empty>Belum ada catatan.</Empty>}
  </Card>);
}
function Comps() {
  const comps = useStore((s) => s.competitors); const [name, setName] = useState(''); const [url, setUrl] = useState(''); const ai = useAI('research_summary'); const [out, setOut] = useState('');
  const run = async () => { const input = { language: 'Bahasa Indonesia', competitors: comps.map((c) => ({ name: c.name, videos: c.videos })) }; const r = await ai.run(input); if (r) setOut(r.text); };
  return (<>
    <Card title="Tambah kompetitor"><div className="flex flex-wrap gap-2"><input className="inp max-w-xs" placeholder="Nama channel" value={name} onChange={(e) => setName(e.target.value)} /><input className="inp max-w-xs" placeholder="URL" value={url} onChange={(e) => setUrl(e.target.value)} /><button className="btn-p" onClick={() => { if (!name) return; update((s) => ({ competitors: [...s.competitors, { id: uid(), name, url, notes: '', videos: [] }] })); setName(''); setUrl(''); }}>Tambah</button></div></Card>
    {comps.map((c) => <Comp key={c.id} c={c} />)}
    {comps.length > 0 && <Card title="Ringkasan AI dari data kompetitor di atas" right={<button className="btn-p" onClick={run} disabled={ai.loading}>{ai.loading ? '...' : 'Analisis'}</button>}><AIError error={ai.error} />{out ? <pre className="whitespace-pre-wrap text-sm">{out}</pre> : <ManualFallback task="research_summary" input={{ competitors: comps }} onResult={(r) => setOut(r.text)} />}</Card>}
    {!comps.length && <Empty>Belum ada kompetitor.</Empty>}
  </>);
}
function Comp({ c }: { c: Competitor }) {
  const [v, setV] = useState({ title: '', views: 0, publishedAt: today(), format: 'short', url: '' });
  const upd = (fn: (c: Competitor) => Competitor) => update((s) => ({ competitors: s.competitors.map((x) => (x.id === c.id ? fn(x) : x)) }));
  const avg = c.videos.length ? c.videos.reduce((s, x) => s + x.views, 0) / c.videos.length : 0; const dates = c.videos.map((x) => x.publishedAt).sort(); const span = dates.length > 1 ? (new Date(dates[dates.length - 1]).getTime() - new Date(dates[0]).getTime()) / 86400000 / 7 : 0;
  return (<Card title={c.name} right={<button className="btn-d" onClick={() => update((s) => ({ competitors: s.competitors.filter((x) => x.id !== c.id) }))}>Hapus</button>}>
    <div className="mb-2 text-xs text-slate-500">{c.url && <a className="text-brand underline" href={c.url} target="_blank" rel="noreferrer">{c.url}</a>} - {c.videos.length} video dicatat - rata-rata views {nf(avg)} - frekuensi ~{span ? (c.videos.length / span).toFixed(1) : '-'} video/minggu (dari data dicatat)</div>
    <div className="grid gap-2 md:grid-cols-6"><input className="inp md:col-span-2" placeholder="Judul video" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /><Num value={v.views} onChange={(n) => setV({ ...v, views: n })} /><input type="date" className="inp" value={v.publishedAt} onChange={(e) => setV({ ...v, publishedAt: e.target.value })} /><select className="inp" value={v.format} onChange={(e) => setV({ ...v, format: e.target.value })}><option>short</option><option>long</option></select><button className="btn-p" onClick={() => { if (!v.title) return; upd((x) => ({ ...x, videos: [{ id: uid(), ...v }, ...x.videos] })); setV({ ...v, title: '', views: 0 }); }}>+ Video</button></div>
    <table className="mt-2 w-full"><tbody>{[...c.videos].sort((a, b) => b.views - a.views).map((x) => <tr key={x.id} className="border-t dark:border-slate-700"><td className="td">{x.title}</td><td className="td">{x.format}</td><td className="td">{nf(x.views)}</td><td className="td text-xs">{x.publishedAt}</td><td className="td"><button className="btn-d" onClick={() => upd((c) => ({ ...c, videos: c.videos.filter((y) => y.id !== x.id) }))}>x</button></td></tr>)}</tbody></table>
  </Card>);
}
