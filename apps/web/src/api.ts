import { getState } from './store';
import { buildPrompt, AITask } from '@shared';
export { buildPrompt };
export type { AITask };
async function req(path: string, init: RequestInit = {}) {
  const { apiBase, apiToken } = getState().settings;
  const r = await fetch(apiBase.replace(/\/$/, '') + path, { ...init, headers: { ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(apiToken ? { Authorization: 'Bearer ' + apiToken } : {}), ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
export const callAI = (task: AITask, input: any): Promise<{ data?: any; text: string }> => req('/api/ai', { method: 'POST', body: JSON.stringify({ task, provider: getState().settings.provider, input }) });
export const apiStatus = () => req('/api/status');
export const ytChannel = (idOrMine: string) => req('/api/youtube/channel?' + (idOrMine === 'mine' ? 'mine=true' : 'id=' + encodeURIComponent(idOrMine)));
export const ytDaily = (start: string, end: string) => req(`/api/youtube/analytics/daily?start=${start}&end=${end}`);
export const ytOAuthUrl = () => req('/api/youtube/oauth/url');
export const ytDisconnect = () => req('/api/youtube/disconnect', { method: 'POST' });
export const ytUpload = (fd: FormData) => req('/api/youtube/upload', { method: 'POST', body: fd });
export const runJob = (job: 'analytics' | 'weekly') => req('/api/automation/run', { method: 'POST', body: JSON.stringify({ job }) });
