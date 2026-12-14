import { useSyncExternalStore } from 'react';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { getState, replaceAll, subscribeStore, State } from './store';

type CloudState = { email: string; status: 'off' | 'signed-out' | 'syncing' | 'synced' | 'dirty' | 'error'; lastSync: string; error: string };
let cs: CloudState = { email: '', status: 'off', lastSync: localStorage.getItem('yge:lastsync') || '', error: '' };
const subs = new Set<() => void>();
const setCS = (p: Partial<CloudState>) => { cs = { ...cs, ...p }; subs.forEach((f) => f()); };
export const useCloud = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cs);

let wired = false;
let sb: SupabaseClient | null = null, key = '', userId = '', applying = false, timer: any = null;
const dirty = () => localStorage.getItem('yge:dirty') === '1';
const setDirty = (v: boolean) => (v ? localStorage.setItem('yge:dirty', '1') : localStorage.removeItem('yge:dirty'));
export function client() {
  const { supabaseUrl, supabaseAnon } = getState().settings; if (!supabaseUrl || !supabaseAnon) return null;
  const k = supabaseUrl + supabaseAnon; if (!sb || k !== key) { sb = createClient(supabaseUrl, supabaseAnon); key = k; } return sb;
}
/** Device-specific settings never leave the device. */
const outgoing = (s: State): State => ({ ...s, settings: { ...s.settings, apiBase: '', apiToken: '', supabaseUrl: '', supabaseAnon: '' } });
const incoming = (remote: State): State => { const l = getState().settings; return { ...remote, settings: { ...remote.settings, apiBase: l.apiBase, apiToken: l.apiToken, supabaseUrl: l.supabaseUrl, supabaseAnon: l.supabaseAnon } }; };
const hasLocalData = () => { const s = getState(); return s.channels.length > 0 || s.productions.length > 0 || s.ideas.length > 0 || s.snaps.length > 0; };

export async function push() {
  const c = client(); if (!c || !userId) return;
  setCS({ status: 'syncing', error: '' });
  const now = new Date().toISOString();
  const { error } = await c.from('app_snapshots').upsert({ user_id: userId, data: outgoing(getState()), updated_at: now }, { onConflict: 'user_id' });
  if (error) return setCS({ status: 'error', error: error.message });
  setDirty(false); localStorage.setItem('yge:lastsync', now); setCS({ status: 'synced', lastSync: now });
}
async function fetchRemote() { const { data, error } = await client()!.from('app_snapshots').select('data,updated_at').eq('user_id', userId).maybeSingle(); if (error) throw new Error(error.message); return data as { data: State; updated_at: string } | null; }
function applyRemote(r: { data: State; updated_at: string }) { applying = true; replaceAll(incoming(r.data)); applying = false; setDirty(false); localStorage.setItem('yge:lastsync', r.updated_at); setCS({ status: 'synced', lastSync: r.updated_at }); }

/** Called after login / app start / tab focus. */
export async function reconcile(interactive: boolean) {
  const c = client(); if (!c || !userId) return;
  try {
    setCS({ status: 'syncing', error: '' });
    const r = await fetchRemote();
    if (!r) { if (hasLocalData()) await push(); else setCS({ status: 'synced' }); return; }
    const newer = r.updated_at > (localStorage.getItem('yge:lastsync') || '');
    if (!newer && !dirty()) return setCS({ status: 'synced' });
    if (dirty() || (interactive && hasLocalData() && newer && !localStorage.getItem('yge:lastsync'))) {
      const useRemote = interactive ? confirm('Data cloud ditemukan dan berbeda dari data di perangkat ini.\nOK = pakai data CLOUD (menimpa lokal)\nBatal = timpa CLOUD dengan data lokal') : false;
      return useRemote ? applyRemote(r) : push();
    }
    applyRemote(r);
  } catch (e: any) { setCS({ status: 'error', error: e.message }); }
}
export async function signIn(email: string, password: string, signUp = false) {
  const c = client(); if (!c) throw new Error('Isi Supabase URL dan anon key dulu');
  const res = signUp ? await c.auth.signUp({ email, password }) : await c.auth.signInWithPassword({ email, password });
  if (res.error) throw new Error(res.error.message);
  if (!res.data.session) throw new Error('Akun dibuat. Konfirmasi email Anda (jika diaktifkan), lalu masuk.');
  userId = res.data.session.user.id; setCS({ email, status: 'syncing' }); await reconcile(true);
}
export async function signOut() { await client()?.auth.signOut(); userId = ''; setCS({ email: '', status: 'signed-out' }); }
export async function initCloud() {
  const c = client(); if (!c) return;
  const { data } = await c.auth.getSession();
  if (data.session) { userId = data.session.user.id; setCS({ email: data.session.user.email || '', status: 'syncing' }); await reconcile(false); } else setCS({ status: 'signed-out' });
  if (wired) return; wired = true;
  subscribeStore(() => { if (!userId || applying) return; setDirty(true); setCS({ status: 'dirty' }); clearTimeout(timer); timer = setTimeout(push, 3000); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && userId && !dirty()) reconcile(false); });
}
