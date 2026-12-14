import { getState, useStore } from '../store';
const D: Record<string, { id: string; en: string }> = {
  overview: { id: 'Overview Dashboard', en: 'Overview Dashboard' }, channel: { id: 'Channel Intelligence', en: 'Channel Intelligence' }, strategy: { id: 'Growth Strategy', en: 'Growth Strategy' },
  research: { id: 'Content Research', en: 'Content Research' }, studio: { id: 'AI Content Studio', en: 'AI Content Studio' }, production: { id: 'Video Production', en: 'Video Production' },
  calendar: { id: 'Content Calendar', en: 'Content Calendar' }, publishing: { id: 'Publishing Center', en: 'Publishing Center' }, analytics: { id: 'Analytics & Insights', en: 'Analytics & Insights' },
  monetization: { id: 'Monetization Tracker', en: 'Monetization Tracker' }, advisor: { id: 'AI Growth Advisor', en: 'AI Growth Advisor' }, settings: { id: 'Settings & Integrations', en: 'Settings & Integrations' },
  search: { id: 'Cari modul...', en: 'Search modules...' }, save: { id: 'Simpan', en: 'Save' }, add: { id: 'Tambah', en: 'Add' }, delete: { id: 'Hapus', en: 'Delete' }, noChannel: { id: 'Belum ada channel. Buat dulu di Channel Intelligence.', en: 'No channel yet. Create one in Channel Intelligence.' },
  noData: { id: 'Belum ada data', en: 'No data yet' }, generate: { id: 'Generate', en: 'Generate' },
};
export const tr = (k: string) => D[k]?.[getState().settings.lang] ?? k;
export function useT() { const l = useStore((s) => s.settings.lang); return (k: string) => D[k]?.[l] ?? k; }
