import React, { useEffect, useState } from 'react';
import { Page, Card, Field, Empty, Badge, NoChannel } from '../ui';
import { useStore, update, useChannel, today } from '../store';
import { apiStatus, ytUpload } from '../api';

export default function Publishing() {
  const ch = useChannel(); const prods = useStore((s) => s.productions); const cal = useStore((s) => s.calendar);
  const [pid, setPid] = useState(''); const prod = prods.find((p) => p.id === pid);
  const [f, setF] = useState({ title: '', description: '', tags: '', visibility: 'private', publishAt: '', playlistId: '', synthetic: false, kids: false });
  const [video, setVideo] = useState<File | null>(null); const [thumb, setThumb] = useState<File | null>(null); const [ok, setOk] = useState(false); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false); const [yt, setYt] = useState<any>(null); const [result, setResult] = useState<any>(null);
  useEffect(() => { apiStatus().then((s) => setYt(s.youtube)).catch(() => setYt(null)); }, []);
  useEffect(() => { if (prod) setF((x) => ({ ...x, title: prod.title.slice(0, 100), description: prod.meta.description + (prod.meta.hashtags ? '\n\n' + prod.meta.hashtags : ''), tags: prod.meta.hashtags.replace(/#/g, '').split(/\s+/).filter(Boolean).join(', ') })); }, [pid]);
  if (!ch) return <Page title="Publishing Center"><NoChannel /></Page>;
  const connected = !!yt?.connected;
  const upload = async () => {
    if (!video) return alert('Pilih file video'); setBusy(true); setMsg('');
    try {
      const fd = new FormData(); fd.append('video', video); if (thumb) fd.append('thumbnail', thumb);
      fd.append('meta', JSON.stringify({ title: f.title, description: f.description, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean), visibility: f.visibility, publishAt: f.publishAt ? new Date(f.publishAt).toISOString() : undefined, playlistId: f.playlistId || undefined, synthetic: f.synthetic, madeForKids: f.kids, approved: true }));
      const r = await ytUpload(fd); setResult(r); markPublished(r.url); setMsg('Upload berhasil.');
    } catch (e: any) { setMsg('Gagal: ' + e.message); } finally { setBusy(false); }
  };
  const markPublished = (url: string) => { if (prod) update((s) => ({ productions: s.productions.map((p) => (p.id === prod.id ? { ...p, stage: 'Published' } : p)), calendar: s.calendar.map((c) => (c.productionId === prod.id || c.title === prod.title ? { ...c, status: 'Published', url } : c)) }), 'Dipublikasikan: ' + f.title); };
  return (<Page title="Publishing Center" desc="Semua publikasi membutuhkan persetujuan eksplisit Anda.">
    <Card title="Status koneksi YouTube">{yt ? <div className="flex flex-wrap gap-2 text-sm"><Badge tone={yt.apiKey ? 'green' : 'amber'}>Data API key: {yt.apiKey ? 'terpasang' : 'belum'}</Badge><Badge tone={yt.oauthConfigured ? 'green' : 'amber'}>OAuth client: {yt.oauthConfigured ? 'terkonfigurasi' : 'belum'}</Badge><Badge tone={connected ? 'green' : 'amber'}>Akun: {connected ? 'terhubung' : 'belum terhubung'}</Badge></div> : <Badge tone="red">Backend tidak terjangkau - mode manual saja</Badge>}</Card>
    <Card title="Pilih item produksi"><select className="inp max-w-md" value={pid} onChange={(e) => setPid(e.target.value)}><option value="">- pilih -</option>{prods.filter((p) => p.channelId === ch.id || !p.channelId).map((p) => <option key={p.id} value={p.id}>{p.title} ({p.stage})</option>)}</select>{prod && prod.stage !== 'Ready to Publish' && prod.stage !== 'Published' && <p className="mt-2 text-xs text-amber-600">Tahap saat ini "{prod.stage}", belum Ready to Publish.</p>}</Card>
    <Card title="Detail publikasi"><div className="grid gap-3 md:grid-cols-2"><div className="md:col-span-2"><Field label={`Judul (${f.title.length}/100)`}><input className="inp" maxLength={100} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field></div><div className="md:col-span-2"><Field label="Deskripsi"><textarea className="inp h-28" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field></div><Field label="Tags (pisahkan koma)"><input className="inp" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></Field><Field label="Playlist ID (opsional)"><input className="inp" value={f.playlistId} onChange={(e) => setF({ ...f, playlistId: e.target.value })} /></Field><Field label="Visibility"><select className="inp" value={f.visibility} onChange={(e) => setF({ ...f, visibility: e.target.value })}><option>private</option><option>unlisted</option><option>public</option></select></Field><Field label="Jadwal tayang (opsional, akan diunggah private + publishAt)"><input type="datetime-local" className="inp" value={f.publishAt} onChange={(e) => setF({ ...f, publishAt: e.target.value })} /></Field><Field label="File video"><input type="file" accept="video/*" onChange={(e) => setVideo(e.target.files?.[0] || null)} /></Field><Field label="Thumbnail (opsional)"><input type="file" accept="image/*" onChange={(e) => setThumb(e.target.files?.[0] || null)} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.synthetic} onChange={(e) => setF({ ...f, synthetic: e.target.checked })} />Konten realistis hasil AI/synthetic (disclosure)</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.kids} onChange={(e) => setF({ ...f, kids: e.target.checked })} />Made for kids</label></div></Card>
    <Card title="Preview & persetujuan"><div className="rounded-xl border p-3 dark:border-slate-700"><div className="font-semibold">{f.title || '(tanpa judul)'}</div><div className="whitespace-pre-wrap text-sm text-slate-500">{f.description || '(tanpa deskripsi)'}</div><div className="mt-1 text-xs">Visibility: {f.visibility}{f.publishAt && ' - tayang ' + new Date(f.publishAt).toLocaleString('id-ID')} - Video: {video?.name || '-'}</div></div>
      <label className="mt-3 flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />Saya sudah meninjau preview dan menyetujui publikasi ini.</label>
      <div className="mt-3 flex flex-wrap gap-2"><button className="btn-p" disabled={!ok || !connected || busy || !f.title || !video} onClick={upload}>{busy ? 'Mengunggah...' : 'Upload ke YouTube'}</button><button className="btn-s" disabled={!ok} onClick={() => { const u = prompt('Sudah upload manual di YouTube Studio? Tempel URL video:'); if (u) markPublished(u); }}>Tandai terbit manual (+URL)</button></div>
      {!connected && <p className="mt-2 text-xs text-slate-500">Upload via API aktif setelah OAuth terhubung (Settings). Fallback: unggah manual di YouTube Studio, lalu "Tandai terbit manual".</p>}
      {msg && <div className="mt-2 text-sm">{msg} {result?.url && <a className="text-brand underline" href={result.url} target="_blank" rel="noreferrer">{result.url}</a>}</div>}</Card>
  </Page>);
}
