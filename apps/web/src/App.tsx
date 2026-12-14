import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, Route, Routes, Navigate, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Radar, Target, Search, Sparkles, Clapperboard, CalendarDays, Send, LineChart, BadgeDollarSign, Bot, Settings, Menu, Moon, Sun, Bell, ChevronLeft } from 'lucide-react';
import { useStore, update, useChannel, today } from './store';
import { useT } from './i18n';
import Overview from './pages/Overview'; import ChannelPage from './pages/Channel'; import Strategy from './pages/Strategy'; import Research from './pages/Research';
import Studio from './pages/Studio'; import Production from './pages/Production'; import CalendarPage from './pages/CalendarPage'; import Publishing from './pages/Publishing';
import Analytics from './pages/Analytics'; import Monetization from './pages/Monetization'; import Advisor from './pages/Advisor'; import SettingsPage from './pages/SettingsPage';

const NAV = [
  ['overview', '/', LayoutDashboard], ['channel', '/channel', Radar], ['strategy', '/strategy', Target], ['research', '/research', Search], ['studio', '/studio', Sparkles], ['production', '/production', Clapperboard],
  ['calendar', '/calendar', CalendarDays], ['publishing', '/publishing', Send], ['analytics', '/analytics', LineChart], ['monetization', '/monetization', BadgeDollarSign], ['advisor', '/advisor', Bot], ['settings', '/settings', Settings],
] as const;

export default function App() {
  const t = useT(); const nav = useNavigate();
  const theme = useStore((s) => s.settings.theme); const channels = useStore((s) => s.channels); const cal = useStore((s) => s.calendar); const inbox = useStore((s) => s.inbox); const ch = useChannel();
  const [collapsed, setCollapsed] = useState(false); const [mobile, setMobile] = useState(false); const [q, setQ] = useState(''); const [bell, setBell] = useState(false);
  useEffect(() => { document.documentElement.classList.toggle('dark', theme === 'dark'); }, [theme]);
  const notes = useMemo(() => { const d = today(); return [...inbox.filter((n) => !n.read).map((n) => ({ id: n.id, msg: n.message })), ...cal.filter((c) => c.status !== 'Published' && c.date <= d).map((c) => ({ id: c.id, msg: (c.date < d ? 'Terlambat: ' : 'Hari ini: ') + c.title }))]; }, [cal, inbox]);
  const results = q ? NAV.filter((n) => t(n[0]).toLowerCase().includes(q.toLowerCase())) : [];
  return (
    <div className="flex min-h-screen">
      {mobile && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMobile(false)} />}
      <aside className={`fixed z-40 h-full shrink-0 border-r border-slate-200 bg-white transition-all dark:border-slate-700/60 dark:bg-navy-800 lg:sticky lg:top-0 lg:h-screen ${mobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} ${collapsed ? 'w-16' : 'w-64'}`}>
        <div className="flex h-14 items-center justify-between px-4"><div className="flex items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-brand to-violet2 text-white">Y</span>{!collapsed && <span className="text-sm">Growth Engine AI</span>}</div><button className="hidden lg:block" onClick={() => setCollapsed(!collapsed)} aria-label="collapse"><ChevronLeft className={'h-4 w-4 transition ' + (collapsed ? 'rotate-180' : '')} /></button></div>
        <nav className="space-y-0.5 px-2">{NAV.map(([k, to, Icon], i) => (<NavLink key={k} to={to} end={to === '/'} onClick={() => setMobile(false)} title={t(k)} className={({ isActive }) => 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ' + (isActive ? 'bg-brand/10 font-medium text-brand' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-700')}><Icon className="h-4 w-4 shrink-0" />{!collapsed && <span>{i + 1}. {t(k)}</span>}</NavLink>))}</nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/80 px-4 backdrop-blur dark:border-slate-700/60 dark:bg-navy-900/80">
          <button className="lg:hidden" onClick={() => setMobile(true)} aria-label="menu"><Menu className="h-5 w-5" /></button>
          <div className="relative max-w-xs flex-1"><input className="inp" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />{results.length > 0 && <div className="absolute mt-1 w-full rounded-lg border bg-white p-1 shadow dark:border-slate-600 dark:bg-navy-800">{results.map((r) => <button key={r[0]} className="block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-navy-700" onClick={() => { nav(r[1]); setQ(''); }}>{t(r[0])}</button>)}</div>}</div>
          <div className="ml-auto flex items-center gap-2">
            {channels.length > 0 && <select className="inp w-auto max-w-[10rem]" value={ch?.id} onChange={(e) => update(() => ({ activeChannel: e.target.value }))}>{channels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
            <div className="relative"><button className="btn-s relative" onClick={() => setBell(!bell)} aria-label="notifikasi"><Bell className="h-4 w-4" />{notes.length > 0 && <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-red-500 text-[10px] text-white">{notes.length}</span>}</button>
              {bell && <div className="absolute right-0 mt-2 w-72 rounded-xl border bg-white p-2 shadow-lg dark:border-slate-600 dark:bg-navy-800">{notes.length ? <>{notes.map((n) => <div key={n.id} className="border-b p-2 text-sm last:border-0 dark:border-slate-700">{n.msg}</div>)}{inbox.some((n) => !n.read) && <button className="btn-s mt-1 w-full" onClick={() => update((s) => ({ inbox: s.inbox.map((n) => ({ ...n, read: true })) }))}>Tandai notifikasi dibaca</button>}</> : <div className="p-2 text-sm text-slate-500">Tidak ada pengingat.</div>}</div>}</div>
            <button className="btn-s" aria-label="tema" onClick={() => update((s) => ({ settings: { ...s.settings, theme: s.settings.theme === 'dark' ? 'light' : 'dark' } }))}>{theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
            <NavLink to="/settings" className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-violet2 to-cyan2 text-xs font-semibold text-white" title="Profil"><ProfileInitial /></NavLink>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 lg:p-6">
          <Routes>
            <Route path="/" element={<Overview />} /><Route path="/channel" element={<ChannelPage />} /><Route path="/strategy" element={<Strategy />} /><Route path="/research" element={<Research />} />
            <Route path="/studio" element={<Studio />} /><Route path="/production" element={<Production />} /><Route path="/calendar" element={<CalendarPage />} /><Route path="/publishing" element={<Publishing />} />
            <Route path="/analytics" element={<Analytics />} /><Route path="/monetization" element={<Monetization />} /><Route path="/advisor" element={<Advisor />} /><Route path="/settings" element={<SettingsPage />} /><Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
function ProfileInitial() { const n = useStore((s) => s.settings.name); return <>{(n || 'U')[0].toUpperCase()}</>; }
