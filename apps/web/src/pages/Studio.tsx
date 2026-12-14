import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Page, Card, Field, Num, Tabs, Empty, ManualFallback, AIError, useAI, download } from '../ui';
import { useStore, update, uid, today, useChannel, Production, Scene, CHECKS } from '../store';

const mkScenes = (arr: any[]): Scene[] => (arr || []).map((s) => ({ id: uid(), seconds: Number(s.seconds) || 0, narration: s.narration || '', visual: s.visual || '', imagePrompt: s.imagePrompt || '', videoPrompt: s.videoPrompt || '', status: 'todo' }));
const LONGDUR = ['5-8', '8-12', '12-20', '20-30'];
export default function Studio() {
  const [tab, setTab] = useState('Shorts Studio'); const loc: any = useLocation(); const idea = loc.state?.idea;
  return (<Page title="AI Content Studio" desc="Hasilkan, edit, optimasi, lalu kirim ke produksi.">
    {idea && <div className="rounded-xl bg-blue-50 p-3 text-sm dark:bg-blue-950/20">Ide dari Research: <b>{idea.title}</b> - {idea.hook}</div>}
    <Tabs tabs={['Shorts Studio', 'Long-form Studio', 'Script Optimizer', 'Tersimpan']} value={tab} onChange={setTab} />
    {tab === 'Shorts Studio' && <Maker kind="short" idea={idea} />}{tab === 'Long-form Studio' && <Maker kind="long" idea={idea} />}{tab === 'Script Optimizer' && <Optimizer />}{tab === 'Tersimpan' && <SavedScripts />}
  </Page>);
}
function Maker({ kind, idea }: { kind: 'short' | 'long'; idea?: any }) {
  const ch = useChannel(); const nav = useNavigate(); const ai = useAI(kind === 'short' ? 'shorts_script' : 'longform_script');
  const [f, setF] = useState<any>({ topic: '', category: '', audience: '', duration: kind === 'short' ? 30 : '8-12', customDuration: 60, language: ch?.language || 'Bahasa Indonesia', tone: 'santai & informatif', style: 'storytelling', objective: 'edukasi', format: 'explainer' });
  const [res, setRes] = useState<any>(null);
  useEffect(() => { if (idea) setF((x: any) => ({ ...x, topic: idea.title, audience: idea.audience || x.audience, category: idea.keywords?.[0] || x.category, hint: idea.hook ? `Hook ide: ${idea.hook}. Angle: ${idea.angle}` : '' })); }, [idea]);
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  const input = { ...f, duration: f.duration === 'custom' ? f.customDuration : f.duration, niche: ch?.niche, channelStyle: ch?.style };
  const gen = async () => { if (!f.topic.trim()) return alert('Topik wajib diisi'); const r = await ai.run(input); if (r?.data) setRes(r.data); };
  const setR = (k: string, v: any) => setRes({ ...res, [k]: v });
  const text = (v: any) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2));
  const toProd = (stage: Production['stage']) => {
    const title = res.titles?.[0] || f.topic;
    const p: Production = { id: uid(), channelId: ch?.id || '', title, type: kind, stage, script: res, scenes: mkScenes(res.scenes), assets: [], checklist: Object.fromEntries(CHECKS.map((c) => [c, false])), meta: { description: res.description || '', hashtags: (res.hashtags || []).join(' '), cta: res.cta || '', thumbnail: res.thumbnail || '', titles: res.titles || [] }, createdAt: today() };
    update((s) => ({ productions: [p, ...s.productions] }), 'Dikirim ke produksi: ' + title); nav('/production');
  };
  const saveScript = () => update((s) => ({ scripts: [{ id: uid(), title: res.titles?.[0] || f.topic, kind, body: res, savedAt: today() }, ...s.scripts] }), 'Naskah disimpan');
  const Sec = ({ k, label, rows = 4 }: { k: string; label: string; rows?: number }) => res[k] == null ? null : <Field label={label}><textarea className="inp font-mono text-xs" rows={rows} value={text(res[k])} onChange={(e) => { let v: any = e.target.value; if (typeof res[k] !== 'string') { try { v = JSON.parse(v); } catch { return setR(k, e.target.value); } } setR(k, v); }} /></Field>;
  return (<>
    <Card title={kind === 'short' ? 'Shorts Studio' : 'Long-form Studio'}>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="md:col-span-3"><Field label="Topic"><input className="inp" value={f.topic} onChange={(e) => set('topic', e.target.value)} /></Field></div>
        {kind === 'short' && <Field label="Content Category"><input className="inp" value={f.category} onChange={(e) => set('category', e.target.value)} /></Field>}
        <Field label="Target Audience"><input className="inp" value={f.audience} onChange={(e) => set('audience', e.target.value)} /></Field>
        <Field label={kind === 'short' ? 'Target Duration (detik)' : 'Target Duration (menit)'}><select className="inp" value={f.duration} onChange={(e) => set('duration', kind === 'short' ? (e.target.value === 'custom' ? 'custom' : Number(e.target.value)) : e.target.value)}>{(kind === 'short' ? [15, 30, 45, 60] : LONGDUR).map((d) => <option key={d} value={d}>{d}</option>)}<option value="custom">Custom</option></select></Field>
        {f.duration === 'custom' && <Field label="Custom"><Num value={f.customDuration} onChange={(n) => set('customDuration', n)} /></Field>}
        <Field label="Language"><input className="inp" value={f.language} onChange={(e) => set('language', e.target.value)} /></Field><Field label="Tone"><input className="inp" value={f.tone} onChange={(e) => set('tone', e.target.value)} /></Field>
        {kind === 'short' ? <><Field label="Storytelling Style"><input className="inp" value={f.style} onChange={(e) => set('style', e.target.value)} /></Field><Field label="Content Objective"><input className="inp" value={f.objective} onChange={(e) => set('objective', e.target.value)} /></Field></> : <Field label="Content Format"><input className="inp" value={f.format} onChange={(e) => set('format', e.target.value)} /></Field>}
      </div>
      <div className="mt-3 flex gap-2"><button className="btn-p" disabled={ai.loading} onClick={gen}>{ai.loading ? 'Menulis naskah...' : 'Generate'}</button></div>
      <div className="mt-2 space-y-2"><AIError error={ai.error} /><ManualFallback task={kind === 'short' ? 'shorts_script' : 'longform_script'} input={input} onResult={(r) => r.data && setRes(r.data)} /></div>
    </Card>
    {!res ? <Empty>Hasil akan tampil di sini dan bisa diedit.</Empty> : (<Card title="Hasil (bisa diedit)" right={<div className="flex flex-wrap gap-2"><button className="btn-s" onClick={saveScript}>Simpan naskah</button><button className="btn-s" onClick={() => download('script.txt', [`# ${res.titles?.[0] || f.topic}`, text(res.script ?? ''), '', '## VO', text(res.voiceover ?? '')].join('\n'))}>Unduh TXT</button><button className="btn-p" onClick={() => toProd('Script Draft')}>Kirim ke Produksi</button></div>}>
      <div className="grid gap-3 md:grid-cols-2"><Sec k="titles" label="Judul alternatif" /><Sec k="hooks" label="Hook alternatif" /><Sec k="concept" label="Video concept" /><Sec k="openingHook" label="Opening hook" /><Sec k="script" label="Full script" rows={10} /><Sec k="chapters" label="Chapter structure" rows={6} /><Sec k="voiceover" label="Voice-over script" rows={6} /><Sec k="scenes" label="Storyboard + prompt visual (JSON, juga bisa diedit rinci di Produksi)" rows={10} /><Sec k="broll" label="B-roll" /><Sec k="subtitles" label="Subtitle script" /><Sec k="description" label="Description" /><Sec k="chaptersTimestamp" label="Chapters timestamp draft" /><Sec k="hashtags" label="Hashtags" rows={2} /><Sec k="cta" label="CTA" rows={2} /><Sec k="thumbnail" label="Thumbnail / cover concept" rows={2} /><Sec k="endScreen" label="End-screen" rows={2} /></div>
      <p className="mt-3 text-xs text-slate-500">Catatan: kualitas naskah tidak menjamin retention/viralitas. Periksa orisinalitas & disclosure konten sintetis sebelum publikasi.</p>
    </Card>)}
  </>);
}
function Optimizer() {
  const scripts = useStore((s) => s.scripts); const [txt, setTxt] = useState(''); const [kind, setKind] = useState('short'); const [res, setRes] = useState<any>(null); const ai = useAI('optimize_script');
  const input = { language: 'Bahasa Indonesia', kind, script: txt };
  const run = async () => { if (!txt.trim()) return alert('Tempel naskah dulu'); const r = await ai.run(input); if (r?.data) setRes(r.data); };
  return (<Card title="Script Optimizer" right={<button className="btn-p" onClick={run} disabled={ai.loading}>{ai.loading ? 'Menganalisis...' : 'Analisis & optimasi'}</button>}>
    <div className="mb-2 flex gap-2"><select className="inp w-auto" value={kind} onChange={(e) => setKind(e.target.value)}><option value="short">Shorts</option><option value="long">Long-form</option></select><select className="inp w-auto" onChange={(e) => { const s = scripts.find((x) => x.id === e.target.value); if (s) setTxt(typeof s.body.script === 'string' ? s.body.script : JSON.stringify(s.body.script)); }}><option value="">Muat dari naskah tersimpan...</option>{scripts.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></div>
    <textarea className="inp h-40" placeholder="Tempel naskah di sini" value={txt} onChange={(e) => setTxt(e.target.value)} /><div className="mt-2 space-y-2"><AIError error={ai.error} /><ManualFallback task="optimize_script" input={input} onResult={(r) => r.data && setRes(r.data)} /></div>
    {res && <div className="mt-4 space-y-3"><div className="grid grid-cols-2 gap-2 md:grid-cols-4">{Object.entries(res.scores || {}).map(([k, v]) => <div key={k} className="rounded-xl border p-2 text-center dark:border-slate-700"><div className="text-xs text-slate-500">{k}</div><div className="text-xl font-semibold">{String(v)}/10</div></div>)}</div><p className="text-xs text-slate-500">Skor = penilaian editorial AI, bukan prediksi performa.</p><div><b className="text-sm">Catatan</b><ul className="ml-5 list-disc text-sm">{(res.notes || []).map((n: string, i: number) => <li key={i}>{n}</li>)}</ul></div><div><b className="text-sm">Perbaikan</b><ul className="ml-5 list-disc text-sm">{(res.improvements || []).map((n: string, i: number) => <li key={i}>{n}</li>)}</ul></div><Field label="Versi optimasi"><textarea className="inp h-48" value={res.optimizedScript || ''} onChange={(e) => setRes({ ...res, optimizedScript: e.target.value })} /></Field></div>}
  </Card>);
}
function SavedScripts() {
  const scripts = useStore((s) => s.scripts);
  return scripts.length ? <div className="grid gap-3 md:grid-cols-2">{scripts.map((s) => <Card key={s.id} title={s.title} right={<button className="btn-d" onClick={() => update((x) => ({ scripts: x.scripts.filter((y) => y.id !== s.id) }))}>Hapus</button>}><div className="text-xs text-slate-500">{s.kind} - {s.savedAt}</div><pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs">{typeof s.body.script === 'string' ? s.body.script : JSON.stringify(s.body.script, null, 1)}</pre></Card>)}</div> : <Empty>Belum ada naskah tersimpan.</Empty>;
}
