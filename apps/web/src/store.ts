import { useSyncExternalStore } from 'react';
import { defaultWeights, Weights, iso } from '@calc';

export type Targets = { shortsTarget: number; shortsWindow: number; watchTarget: number; watchWindow: number; subsTarget: number; start: string };
export type Channel = { id: string; name: string; url: string; channelId: string; niche: string; subNiche: string; audience: string; country: string; language: string; style: string; description: string; monetizationTarget: string; targets: Targets; plannedShortsPerDay: number; plannedLongPerWeek: number; source: 'manual' | 'youtube_api'; lastSync?: string };
export type Snap = { id: string; channelId: string; date: string; subscribers?: number; shortsViews?: number; longViews?: number; watchHours?: number; source: 'manual' | 'csv' | 'youtube_api' };
export type Video = { id: string; channelId: string; youtubeId?: string; title: string; type: 'short' | 'long'; publishedAt: string; url: string; views: number; watchHours: number; avgViewPct: number; avgViewSec: number; subsGained: number; likes: number; comments: number; shares: number; impressions: number; ctr: number; swipedAwayPct: number; source: 'manual' | 'csv' | 'youtube_api' };
export type Idea = { id: string; title: string; description: string; audience: string; angle: string; hook: string; formats: string[]; keywords: string[]; reason: string; priority: string; evidenceNeeded: string; saved: boolean };
export type Scene = { id: string; seconds: number; narration: string; visual: string; imagePrompt: string; videoPrompt: string; status: 'todo' | 'doing' | 'done' };
export type Asset = { id: string; kind: 'image' | 'video' | 'audio' | 'voiceover' | 'thumbnail' | 'subtitle'; name: string; url: string; note: string };
export const STAGES = ['Idea', 'Script Draft', 'Script Approved', 'Visual Production', 'Voice-over', 'Editing', 'Quality Control', 'Ready to Publish', 'Published'] as const;
export const CHECKS = ['Script approved', 'Visual complete', 'Audio complete', 'Subtitle complete', 'Copyright check', 'Quality check', 'Originality / non-repetitive check', 'Synthetic-content disclosure reviewed'] as const;
export type Production = { id: string; channelId: string; title: string; type: 'short' | 'long'; stage: (typeof STAGES)[number]; script: any; scenes: Scene[]; assets: Asset[]; checklist: Record<string, boolean>; meta: { description: string; hashtags: string; cta: string; thumbnail: string; titles: string[] }; createdAt: string };
export type CalItem = { id: string; channelId: string; title: string; type: 'short' | 'long'; date: string; time: string; platform: string; status: string; targetViews: number; url: string; productionId?: string };
export type Competitor = { id: string; name: string; url: string; notes: string; videos: { id: string; title: string; views: number; publishedAt: string; format: string; url: string }[] };
export type Trend = { id: string; keyword: string; source: string; sourceUrl: string; note: string; date: string };
export type Req = { id: string; label: string; value: string; verifiedOn: string };
export type State = {
  settings: { name: string; lang: 'id' | 'en'; theme: 'light' | 'dark'; provider: 'openai' | 'anthropic' | 'gemini'; apiBase: string; apiToken: string; supabaseUrl: string; supabaseAnon: string; weights: Weights; scenario: { conservative: number; moderate: number; aggressive: number } };
  channels: Channel[]; activeChannel: string; snaps: Snap[]; videos: Video[]; ideas: Idea[]; productions: Production[]; calendar: CalItem[]; competitors: Competitor[]; trends: Trend[];
  distribution: { edukasi: number; entertainment: number; storytelling: number; tutorial: number; eksperimen: number }; plans: { id: string; date: string; channelId: string; plan: any }[];
  ypp: Req[]; statuses: { copyright: string; guidelines: string; policy: string }; chat: { role: 'user' | 'assistant'; text: string }[]; log: { t: string; msg: string }[]; scripts: { id: string; title: string; kind: string; body: any; savedAt: string }[]; inbox: { id: string; t: string; kind: string; message: string; read: boolean }[]; reports: { id: string; date: string; text: string }[];
};
export const uid = () => (crypto as any).randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
export const today = () => iso(new Date());
export const defaultTargets = (): Targets => ({ shortsTarget: 20000000, shortsWindow: 90, watchTarget: 8000, watchWindow: 365, subsTarget: 1000, start: today() });
const initial = (): State => ({
  settings: { name: '', lang: 'id', theme: 'light', provider: 'openai', apiBase: (import.meta as any).env?.VITE_API_BASE || 'http://localhost:8787', apiToken: '', supabaseUrl: '', supabaseAnon: '', weights: defaultWeights, scenario: { conservative: 0.7, moderate: 1, aggressive: 1.4 } },
  channels: [], activeChannel: '', snaps: [], videos: [], ideas: [], productions: [], calendar: [], competitors: [], trends: [], plans: [], scripts: [], inbox: [], reports: [],
  distribution: { edukasi: 30, entertainment: 20, storytelling: 20, tutorial: 20, eksperimen: 10 },
  ypp: [
    { id: 'r1', label: 'YPP (ad revenue): subscriber minimum', value: '1.000', verifiedOn: '' },
    { id: 'r2', label: 'YPP: public watch hours (365 hari) ATAU Shorts views (90 hari)', value: '4.000 jam ATAU 10 juta views', verifiedOn: '' },
    { id: 'r3', label: 'YPP (fan funding tier): subscriber / syarat lain', value: '500 subs + 3 upload publik / 90 hari + 3.000 jam ATAU 3 juta Shorts views', verifiedOn: '' },
    { id: 'r4', label: 'Akun punya 2-Step Verification & AdSense terhubung', value: 'Wajib', verifiedOn: '' },
  ],
  statuses: { copyright: 'unchecked', guidelines: 'unchecked', policy: 'unchecked' }, chat: [], log: [],
});
const KEY = 'yge:v1';
function load(): State { try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s ? { ...initial(), ...s, settings: { ...initial().settings, ...s.settings } } : initial(); } catch { return initial(); } }
let state: State = load();
const subs = new Set<() => void>();
export const getState = () => state;
export const subscribeStore = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export function update(fn: (s: State) => Partial<State>, msg?: string) {
  state = { ...state, ...fn(state) };
  if (msg) state.log = [{ t: new Date().toISOString(), msg }, ...state.log].slice(0, 200);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { alert('Penyimpanan browser penuh. Ekspor backup lalu kosongkan data lama.'); }
  subs.forEach((f) => f());
}
export function replaceAll(s: State) { state = { ...initial(), ...s }; localStorage.setItem(KEY, JSON.stringify(state)); subs.forEach((f) => f()); }
export function resetAll() { state = initial(); localStorage.removeItem(KEY); subs.forEach((f) => f()); }
export function useStore<T>(sel: (s: State) => T): T { return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => sel(state)); }
export const useChannel = () => { const chs = useStore((s) => s.channels); const id = useStore((s) => s.activeChannel); return chs.find((c) => c.id === id) || chs[0] || null; };
