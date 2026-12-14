import { collapseByDate, mergeApiDaily, weeklyReportText, addDays } from '../../../packages/calc/src/index';
import * as yt from './youtube';

/** Single-user automation: reads/writes the owner's workspace snapshot in Supabase with the service role key (server only). */
const cfg = () => ({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_KEY, user: process.env.AUTOMATION_USER_ID, channel: process.env.AUTOMATION_CHANNEL_ID });
export const automationConfigured = () => { const c = cfg(); return !!(c.url && c.key && c.user && c.channel); };
const H = () => ({ apikey: cfg().key!, Authorization: 'Bearer ' + cfg().key, 'Content-Type': 'application/json' });
const uid = () => crypto.randomUUID();
const todayISO = () => new Date().toISOString().slice(0, 10);

async function load() {
  const c = cfg(); const r = await fetch(`${c.url}/rest/v1/app_snapshots?user_id=eq.${c.user}&select=data`, { headers: H() });
  if (!r.ok) throw new Error('Supabase read failed: ' + (await r.text()).slice(0, 200));
  const j: any[] = await r.json(); if (!j[0]) throw new Error('Belum ada snapshot di cloud. Masuk di web app dan lakukan Cloud sync dulu.'); return j[0].data;
}
async function save(data: any) {
  const c = cfg(); const r = await fetch(`${c.url}/rest/v1/app_snapshots?on_conflict=user_id`, { method: 'POST', headers: { ...H(), Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ user_id: c.user, data, updated_at: new Date().toISOString() }) });
  if (!r.ok) throw new Error('Supabase write failed: ' + (await r.text()).slice(0, 200));
}
const note = (d: any, kind: string, message: string) => { d.inbox = [{ id: uid(), t: new Date().toISOString(), kind, message, read: false }, ...(d.inbox || [])].slice(0, 100); };

export async function runAnalytics() {
  if (!automationConfigured()) throw new Error('Otomasi belum dikonfigurasi (SUPABASE_URL, SUPABASE_SERVICE_KEY, AUTOMATION_USER_ID, AUTOMATION_CHANNEL_ID)');
  if (!yt.isConnected()) throw new Error('YouTube OAuth belum terhubung');
  const ch = cfg().channel!; const d = await load();
  if (!(d.channels || []).some((c: any) => c.id === ch)) throw new Error('AUTOMATION_CHANNEL_ID tidak ditemukan di workspace');
  const rows: any[] = await yt.dailyAnalytics(addDays(todayISO(), -14), addDays(todayISO(), -1)) as any;
  d.snaps = mergeApiDaily(d.snaps || [], rows, ch, uid);
  try { const m = await yt.channelWithVideos({ mine: true, max: 1 }); if (m.channel.subscribers != null) { d.snaps = d.snaps.filter((x: any) => !(x.channelId === ch && x.source === 'youtube_api' && x.date === todayISO() && x.shortsViews == null)); d.snaps.push({ id: uid(), channelId: ch, date: todayISO(), subscribers: m.channel.subscribers, source: 'youtube_api' }); } } catch {}
  note(d, 'analytics', `Analytics otomatis: ${rows.length} hari diperbarui.`); await save(d);
  return { message: `${rows.length} hari analytics disinkronkan ke cloud.` };
}
export async function runWeekly() {
  if (!automationConfigured()) throw new Error('Otomasi belum dikonfigurasi');
  const ch = cfg().channel!; const d = await load(); const c = (d.channels || []).find((x: any) => x.id === ch); if (!c) throw new Error('Channel tidak ditemukan');
  const text = weeklyReportText((d.snaps || []).filter((s: any) => s.channelId === ch), todayISO(), c.name);
  d.reports = [{ id: uid(), date: todayISO(), text }, ...(d.reports || [])].slice(0, 26); note(d, 'report', 'Laporan mingguan baru tersedia (Analytics > Pola & Laporan).'); await save(d);
  return { message: 'Laporan mingguan dibuat.', text };
}
/** Creates an unscheduled-to-publish DRAFT only; publishing always needs manual approval in the Publishing Center. */
export async function addCalendarDraft(p: { title: string; date: string; type?: 'short' | 'long' }) {
  if (!automationConfigured()) throw new Error('Otomasi belum dikonfigurasi'); const ch = cfg().channel!; const d = await load();
  d.calendar = [...(d.calendar || []), { id: uid(), channelId: ch, title: p.title, type: p.type === 'long' ? 'long' : 'short', date: p.date, time: '18:00', platform: 'YouTube', status: 'Idea', targetViews: 0, url: '' }];
  note(d, 'calendar', `Draft jadwal dari otomasi: ${p.title}`); await save(d); return { message: 'Draft jadwal ditambahkan.' };
}
export async function addNotification(message: string) { if (!automationConfigured()) throw new Error('Otomasi belum dikonfigurasi'); const d = await load(); note(d, 'n8n', message); await save(d); return { message: 'Notifikasi ditambahkan.' }; }

/** Minimal scheduler (no extra dependency): daily analytics at CRON_HOUR_UTC, weekly report on Monday. */
export function startScheduler(log: (a: string, m?: any) => void) {
  if (process.env.AUTOMATION_ENABLED !== 'true') return; if (!automationConfigured()) return log('scheduler_disabled', { reason: 'missing config' });
  const hour = Number(process.env.CRON_HOUR_UTC ?? 1); let last = '';
  log('scheduler_started', { hourUTC: hour });
  setInterval(async () => {
    const n = new Date(); const day = n.toISOString().slice(0, 10); if (n.getUTCHours() !== hour || last === day) return; last = day;
    try { await runAnalytics(); log('cron_analytics_ok'); } catch (e: any) { log('cron_analytics_error', { msg: e.message }); }
    if (n.getUTCDay() === 1) { try { await runWeekly(); log('cron_weekly_ok'); } catch (e: any) { log('cron_weekly_error', { msg: e.message }); } }
  }, 60_000);
}
