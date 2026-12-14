import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.resolve(process.cwd(), 'data');
const FILE = path.join(DIR, 'yt-tokens.enc');
const key = () => crypto.scryptSync(process.env.TOKEN_ENC_KEY || '', 'yge-salt', 32);

export function saveTokens(t: any) {
  if (!process.env.TOKEN_ENC_KEY || process.env.TOKEN_ENC_KEY === 'change-me-to-a-long-random-string') throw new Error('Set TOKEN_ENC_KEY in apps/api/.env before connecting OAuth');
  fs.mkdirSync(DIR, { recursive: true });
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(t), 'utf8'), c.final()]);
  fs.writeFileSync(FILE, Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64'), { mode: 0o600 });
}
export function loadTokens(): any | null {
  try {
    const b = Buffer.from(fs.readFileSync(FILE, 'utf8'), 'base64'); const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28)); return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch { return null; }
}
export const clearTokens = () => { try { fs.unlinkSync(FILE); } catch {} };
export const oauthConfigured = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const isConnected = () => !!loadTokens();

const SCOPES = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly', 'https://www.googleapis.com/auth/yt-analytics.readonly'];
const states = new Set<string>();
export function authUrl() {
  const state = crypto.randomBytes(16).toString('hex'); states.add(state);
  const p = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: process.env.GOOGLE_REDIRECT_URI!, response_type: 'code', access_type: 'offline', prompt: 'consent', scope: SCOPES.join(' '), state });
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + p;
}
async function token(body: Record<string, string>) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, ...body }) });
  const j: any = await r.json(); if (!r.ok) throw new Error(j.error_description || j.error || 'OAuth error'); return j;
}
export async function handleCallback(code: string, state: string) {
  if (!states.delete(state)) throw new Error('Invalid OAuth state');
  const j = await token({ code, grant_type: 'authorization_code', redirect_uri: process.env.GOOGLE_REDIRECT_URI! });
  saveTokens({ refresh_token: j.refresh_token, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 });
}
export async function accessToken() {
  const t = loadTokens(); if (!t) throw new Error('YouTube OAuth not connected');
  if (t.expires_at > Date.now() + 60000) return t.access_token as string;
  const j = await token({ refresh_token: t.refresh_token, grant_type: 'refresh_token' });
  saveTokens({ ...t, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 }); return j.access_token as string;
}
async function yt(url: string, opts: { oauth?: boolean } = {}) {
  const headers: Record<string, string> = {};
  let u = url;
  if (opts.oauth) headers.Authorization = 'Bearer ' + (await accessToken());
  else { if (!process.env.YOUTUBE_API_KEY) throw new Error('YOUTUBE_API_KEY not configured'); u += (url.includes('?') ? '&' : '?') + 'key=' + process.env.YOUTUBE_API_KEY; }
  const r = await fetch(u, { headers }); const j: any = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'YouTube API error ' + r.status); return j;
}
const dur = (s: string) => { const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(s || ''); return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0; };

/** Public channel + latest videos. Use mine=true for the OAuth-connected channel. */
export async function channelWithVideos(opts: { id?: string; mine?: boolean; max?: number }) {
  const q = opts.mine ? 'mine=true' : 'id=' + encodeURIComponent(opts.id || '');
  const c = await yt(`https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&${q}`, { oauth: !!opts.mine });
  const ch = c.items?.[0]; if (!ch) throw new Error('Channel not found');
  const up = ch.contentDetails.relatedPlaylists.uploads;
  const pl = await yt(`https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=${Math.min(opts.max || 50, 50)}&playlistId=${up}`, { oauth: !!opts.mine });
  const ids = (pl.items || []).map((i: any) => i.contentDetails.videoId).join(',');
  const v = ids ? await yt(`https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics,contentDetails&id=${ids}`, { oauth: !!opts.mine }) : { items: [] };
  return {
    channel: { id: ch.id, name: ch.snippet.title, description: ch.snippet.description, subscribers: ch.statistics.hiddenSubscriberCount ? null : +ch.statistics.subscriberCount, views: +ch.statistics.viewCount, videoCount: +ch.statistics.videoCount },
    videos: (v.items || []).map((x: any) => { const d = dur(x.contentDetails.duration); return { youtubeId: x.id, title: x.snippet.title, publishedAt: x.snippet.publishedAt.slice(0, 10), durationSec: d, typeGuess: d <= 180 ? 'short' : 'long', views: +(x.statistics.viewCount || 0), likes: +(x.statistics.likeCount || 0), comments: +(x.statistics.commentCount || 0), url: 'https://www.youtube.com/watch?v=' + x.id }; }),
  };
}
/** Daily analytics (OAuth). creatorContentType splits Shorts vs long-form. */
export async function dailyAnalytics(start: string, end: string) {
  const p = new URLSearchParams({ ids: 'channel==MINE', startDate: start, endDate: end, metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost', dimensions: 'day,creatorContentType', sort: 'day' });
  const j = await yt('https://youtubeanalytics.googleapis.com/v2/reports?' + p, { oauth: true });
  const cols = (j.columnHeaders || []).map((c: any) => c.name); const by: Record<string, any> = {};
  for (const row of j.rows || []) {
    const o: any = {}; cols.forEach((c: string, i: number) => (o[c] = row[i]));
    const r = (by[o.day] ||= { date: o.day, shortsViews: 0, longViews: 0, watchHours: 0, subscribersNet: 0 });
    if (o.creatorContentType === 'SHORTS') r.shortsViews += o.views; else r.longViews += o.views;
    if (o.creatorContentType !== 'SHORTS') r.watchHours += o.estimatedMinutesWatched / 60;
    r.subscribersNet += (o.subscribersGained || 0) - (o.subscribersLost || 0);
  }
  return Object.values(by);
}
export type UploadMeta = { title: string; description: string; tags?: string[]; visibility: 'private' | 'unlisted' | 'public'; publishAt?: string; playlistId?: string; synthetic?: boolean; madeForKids?: boolean };
export async function uploadVideo(meta: UploadMeta, video: { buffer: Buffer; mimetype: string }, thumb?: { buffer: Buffer; mimetype: string }) {
  const at = await accessToken();
  const status: any = { privacyStatus: meta.publishAt ? 'private' : meta.visibility, selfDeclaredMadeForKids: !!meta.madeForKids };
  if (meta.publishAt) status.publishAt = meta.publishAt; if (meta.synthetic) status.containsSyntheticMedia = true;
  const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', { method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json', 'X-Upload-Content-Length': String(video.buffer.length), 'X-Upload-Content-Type': video.mimetype }, body: JSON.stringify({ snippet: { title: meta.title, description: meta.description, tags: meta.tags, categoryId: '22' }, status }) });
  if (!init.ok) throw new Error('Upload init failed: ' + (await init.text()).slice(0, 300));
  const loc = init.headers.get('location')!;
  const up = await fetch(loc, { method: 'PUT', headers: { 'Content-Type': video.mimetype, 'Content-Length': String(video.buffer.length) }, body: video.buffer as any });
  const vj: any = await up.json(); if (!up.ok) throw new Error(vj.error?.message || 'Upload failed');
  if (thumb) await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${vj.id}`, { method: 'POST', headers: { Authorization: "Bearer " + at, "Content-Type": thumb.mimetype }, body: thumb.buffer as any });
  if (meta.playlistId) await fetch('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', { method: 'POST', headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' }, body: JSON.stringify({ snippet: { playlistId: meta.playlistId, resourceId: { kind: 'youtube#video', videoId: vj.id } } }) });
  return { videoId: vj.id as string, url: 'https://www.youtube.com/watch?v=' + vj.id };
}
