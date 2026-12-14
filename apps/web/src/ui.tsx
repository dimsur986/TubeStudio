import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { buildPrompt, callAI, AITask } from './api';
import { useChannel } from './store';

export const nf = (n: number | null | undefined, d = 0) => (n == null || isNaN(n as number) ? '-' : new Intl.NumberFormat('id-ID', { maximumFractionDigits: d }).format(n));
export const pct = (n: number) => (isFinite(n) ? n.toFixed(1) + '%' : '-');
export function download(name: string, text: string, mime = 'text/plain') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
export const esc = (s: string) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export function printHTML(title: string, body: string) { const w = window.open('', '_blank'); if (!w) return alert('Pop-up diblokir. Izinkan pop-up lalu coba lagi.'); w.document.write(`<html><head><title>${esc(title)}</title><style>body{font-family:Arial,sans-serif;padding:24px;color:#111}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:6px;vertical-align:top;font-size:12px}h1{font-size:20px}</style></head><body>${body}<script>setTimeout(()=>window.print(),300)</script></body></html>`); w.document.close(); }

export const Card = ({ title, right, children, className = '' }: { title?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={'card ' + className}>{(title || right) && <div className="mb-3 flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{title}</h3>{right}</div>}{children}</section>
);
export const Kpi = ({ label, value, sub, src }: { label: string; value: string; sub?: string; src?: string }) => (
  <div className="card"><div className="text-xs text-slate-500">{label}</div><div className="mt-1 text-2xl font-semibold tracking-tight">{value}</div>{sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}{src && <div className="mt-1 text-[10px] uppercase tracking-wide text-slate-400">{src}</div>}</div>
);
export function Ring({ value, label, color = '#2563eb' }: { value: number; label: string; color?: string }) {
  const v = Math.max(0, Math.min(100, value || 0)); const r = 42, c = 2 * Math.PI * r;
  return (<div className="flex flex-col items-center"><svg width="110" height="110" viewBox="0 0 110 110"><circle cx="55" cy="55" r={r} fill="none" stroke="currentColor" className="text-slate-200 dark:text-slate-700" strokeWidth="9" /><circle cx="55" cy="55" r={r} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} transform="rotate(-90 55 55)" style={{ transition: 'stroke-dashoffset .6s' }} /><text x="55" y="60" textAnchor="middle" className="fill-current text-lg font-semibold">{v.toFixed(1)}%</text></svg><div className="mt-1 text-xs text-slate-500">{label}</div></div>);
}
export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (<label className="block"><span className="lbl">{label}</span>{children}</label>);
export const Badge = ({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'violet' }) => {
  const m = { slate: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200', green: 'bg-emerald-100 text-emerald-700', amber: 'bg-amber-100 text-amber-700', red: 'bg-red-100 text-red-700', blue: 'bg-blue-100 text-blue-700', violet: 'bg-violet-100 text-violet-700' };
  return <span className={'rounded-full px-2 py-0.5 text-[11px] font-medium ' + m[tone]}>{children}</span>;
};
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-600">{children}</div>;
export const NoChannel = () => <Empty>Belum ada channel. <Link className="text-brand underline" to="/channel">Buat channel</Link> dulu.</Empty>;
export const Page = ({ title, desc, children, actions }: { title: string; desc?: string; children: React.ReactNode; actions?: React.ReactNode }) => (
  <div className="space-y-4"><div className="flex flex-wrap items-end justify-between gap-2"><div><h1 className="text-xl font-semibold tracking-tight">{title}</h1>{desc && <p className="text-sm text-slate-500">{desc}</p>}</div>{actions}</div>{children}</div>
);
export const Tabs = ({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (t: string) => void }) => (
  <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-navy-700">{tabs.map((t) => <button key={t} onClick={() => onChange(t)} className={'rounded-lg px-3 py-1.5 text-sm transition ' + (value === t ? 'bg-white font-medium shadow dark:bg-navy-900' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200')}>{t}</button>)}</div>
);
export const Num = ({ value, onChange, ...p }: { value: number; onChange: (n: number) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) => <input {...p} type="number" className="inp" value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(Number(e.target.value))} />;

/** Runs an AI task through the backend; if the backend/provider is unavailable, exposes the manual prompt-pack fallback. */
export function useAI(task: AITask) {
  const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const run = async (input: any) => { setLoading(true); setError(''); try { return await callAI(task, input); } catch (e: any) { setError(e.message || String(e)); return null; } finally { setLoading(false); } };
  return { run, loading, error };
}
export function ManualFallback({ task, input, onResult }: { task: AITask; input: any; onResult: (r: { data?: any; text: string }) => void }) {
  const [txt, setTxt] = useState(''); const [open, setOpen] = useState(false);
  const p = buildPrompt(task, input);
  return (
    <div className="rounded-xl border border-dashed border-slate-300 p-3 text-sm dark:border-slate-600">
      <button className="text-brand underline" onClick={() => setOpen(!open)}>Mode manual (tanpa API): salin prompt ke AI favoritmu, lalu tempel hasilnya</button>
      {open && (<div className="mt-2 space-y-2">
        <button className="btn-s" onClick={() => navigator.clipboard.writeText(p.system + '\n\n' + p.user)}>Salin prompt</button>
        <textarea className="inp h-28 font-mono text-xs" placeholder={p.json ? 'Tempel JSON hasil AI di sini' : 'Tempel jawaban AI di sini'} value={txt} onChange={(e) => setTxt(e.target.value)} />
        <button className="btn-p" onClick={() => { try { if (p.json) { const c = txt.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(); onResult({ data: JSON.parse(c), text: txt }); } else onResult({ text: txt }); } catch { alert('JSON tidak valid'); } }}>Impor hasil</button>
      </div>)}
    </div>
  );
}
export const AIError = ({ error }: { error: string }) => error ? <div className="rounded-lg bg-red-50 p-2 text-sm text-red-700 dark:bg-red-950/30">{error}. Periksa Settings & Integrations atau pakai mode manual.</div> : null;
export const useActive = useChannel;
