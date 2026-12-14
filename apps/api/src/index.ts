import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { z } from 'zod';
import { providers, parseJSON } from './providers';
import * as yt from './youtube';
import * as auto from './automation';
import { buildPrompt, AI_TASKS } from '../../../packages/shared/src/prompts';

const app = express();
const WEB = process.env.WEB_ORIGIN || 'http://localhost:5173';
app.use(cors({ origin: WEB }));
app.use(express.json({ limit: '2mb' }));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 256 * 1024 * 1024 } });

const guard: express.RequestHandler = (req, res, next) => {
  const t = process.env.APP_API_TOKEN; if (!t) return next();
  if (req.headers.authorization === 'Bearer ' + t) return next();
  res.status(401).json({ error: 'Unauthorized: set the API token in Settings' });
};
const audit = (action: string, meta: any = {}) => console.log(JSON.stringify({ t: new Date().toISOString(), action, ...meta }));
const wrap = (f: express.RequestHandler): express.RequestHandler => (req, res, next) => Promise.resolve(f(req, res, next)).catch((e) => { audit('error', { path: req.path, msg: String(e.message) }); res.status(500).json({ error: String(e.message || e) }); });

app.get('/api/health', (_q, r) => r.json({ ok: true }));
app.get('/api/status', guard, (_q, r) => r.json({
  providers: Object.fromEntries(Object.entries(providers).map(([k, p]) => [k, p.configured()])),
  automation: { configured: auto.automationConfigured(), scheduler: process.env.AUTOMATION_ENABLED === 'true', webhook: !!process.env.N8N_WEBHOOK_SECRET },
  youtube: { apiKey: !!process.env.YOUTUBE_API_KEY, oauthConfigured: yt.oauthConfigured(), connected: yt.isConnected() },
}));

const aiSchema = z.object({ task: z.enum(AI_TASKS as [string, ...string[]]), provider: z.enum(['openai', 'anthropic', 'gemini']).default('openai'), input: z.record(z.any()) });
app.post('/api/ai', guard, wrap(async (req, res) => {
  const p = aiSchema.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid input', issues: p.error.issues });
  const prov = providers[p.data.provider];
  if (!prov.configured()) return res.status(412).json({ error: `Provider ${p.data.provider} is not configured (missing API key in apps/api/.env)` });
  const pr = buildPrompt(p.data.task as any, p.data.input);
  const text = await prov.complete({ system: pr.system, user: pr.user, json: pr.json });
  audit('ai', { task: p.data.task, provider: p.data.provider });
  res.json(pr.json ? { data: parseJSON(text), text } : { text });
}));

app.get('/api/youtube/oauth/url', guard, wrap((_q, res) => {
  if (!yt.oauthConfigured()) return res.status(412).json({ error: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET not configured' });
  res.json({ url: yt.authUrl() });
}));
app.get('/api/youtube/oauth/callback', wrap(async (req, res) => {
  try { await yt.handleCallback(String(req.query.code || ''), String(req.query.state || '')); audit('yt_oauth_connected'); res.redirect(WEB + '/#/settings?yt=connected'); }
  catch (e: any) { res.redirect(WEB + '/#/settings?yt=error&msg=' + encodeURIComponent(e.message)); }
}));
app.post('/api/youtube/disconnect', guard, (_q, r) => { yt.clearTokens(); audit('yt_disconnected'); r.json({ ok: true }); });
app.get('/api/youtube/channel', guard, wrap(async (req, res) => {
  const id = String(req.query.id || ''); const mine = req.query.mine === 'true';
  if (!id && !mine) return res.status(400).json({ error: 'id or mine=true required' });
  res.json(await yt.channelWithVideos({ id, mine }));
}));
app.get('/api/youtube/analytics/daily', guard, wrap(async (req, res) => {
  const s = String(req.query.start || ''), e = String(req.query.end || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(e)) return res.status(400).json({ error: 'start/end must be YYYY-MM-DD' });
  res.json({ rows: await yt.dailyAnalytics(s, e) });
}));
const metaSchema = z.object({ title: z.string().min(1).max(100), description: z.string().max(5000).default(''), tags: z.array(z.string()).optional(), visibility: z.enum(['private', 'unlisted', 'public']), publishAt: z.string().optional(), playlistId: z.string().optional(), synthetic: z.boolean().optional(), madeForKids: z.boolean().optional(), approved: z.literal(true) });
app.post('/api/youtube/upload', guard, upload.fields([{ name: 'video', maxCount: 1 }, { name: 'thumbnail', maxCount: 1 }]), wrap(async (req, res) => {
  const p = metaSchema.safeParse(JSON.parse(String(req.body.meta || '{}')));
  if (!p.success) return res.status(400).json({ error: 'Invalid metadata or missing user approval', issues: p.error.issues });
  const f: any = req.files; const v = f?.video?.[0]; if (!v) return res.status(400).json({ error: 'video file required' });
  const t = f?.thumbnail?.[0];
  const out = await yt.uploadVideo(p.data, v, t); audit('yt_upload', { videoId: out.videoId }); res.json(out);
}));


app.post('/api/automation/run', guard, wrap(async (req, res) => {
  const j = z.object({ job: z.enum(['analytics', 'weekly']) }).safeParse(req.body); if (!j.success) return res.status(400).json({ error: 'job must be analytics|weekly' });
  try { const r = j.data.job === 'analytics' ? await auto.runAnalytics() : await auto.runWeekly(); audit('automation_run', { job: j.data.job }); res.json(r); } catch (e: any) { res.status(412).json({ error: e.message }); }
}));
/** n8n webhook. Auth: header x-webhook-secret. Can create drafts/notifications/run jobs - it can NEVER publish. */
const hookSchema = z.discriminatedUnion('action', [z.object({ action: z.literal('run_analytics') }), z.object({ action: z.literal('weekly_report') }), z.object({ action: z.literal('notify'), message: z.string().min(1).max(500) }), z.object({ action: z.literal('calendar_draft'), title: z.string().min(1).max(150), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), type: z.enum(['short', 'long']).optional() })]);
app.post('/api/hooks/n8n', wrap(async (req, res) => {
  const sec = process.env.N8N_WEBHOOK_SECRET; if (!sec || req.headers['x-webhook-secret'] !== sec) return res.status(401).json({ error: 'Invalid webhook secret' });
  const p = hookSchema.safeParse(req.body); if (!p.success) return res.status(400).json({ error: 'Invalid payload', issues: p.error.issues });
  try { const b = p.data; const r = b.action === 'run_analytics' ? await auto.runAnalytics() : b.action === 'weekly_report' ? await auto.runWeekly() : b.action === 'notify' ? await auto.addNotification(b.message) : await auto.addCalendarDraft(b); audit('n8n_hook', { action: b.action }); res.json(r); } catch (e: any) { res.status(412).json({ error: e.message }); }
}));

const port = Number(process.env.PORT || 8787);
app.listen(port, () => { console.log(`YGE API on http://localhost:${port}`); auto.startScheduler(audit); });
