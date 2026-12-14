export type CompleteReq = { system: string; user: string; json?: boolean; maxTokens?: number };
export interface AIProvider { name: string; configured(): boolean; complete(r: CompleteReq): Promise<string> }

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

export const openai: AIProvider = {
  name: 'openai', configured: () => !!process.env.OPENAI_API_KEY,
  async complete(r) {
    const j = await post('https://api.openai.com/v1/chat/completions', { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` }, {
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini', max_tokens: r.maxTokens ?? 4000,
      messages: [{ role: 'system', content: r.system }, { role: 'user', content: r.user }],
      ...(r.json ? { response_format: { type: 'json_object' } } : {}),
    });
    return j.choices?.[0]?.message?.content ?? '';
  },
};
export const anthropic: AIProvider = {
  name: 'anthropic', configured: () => !!process.env.ANTHROPIC_API_KEY,
  async complete(r) {
    const j = await post('https://api.anthropic.com/v1/messages', { 'x-api-key': process.env.ANTHROPIC_API_KEY!, 'anthropic-version': '2023-06-01' }, {
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: r.maxTokens ?? 4000, system: r.system,
      messages: [{ role: 'user', content: r.user }],
    });
    return (j.content || []).filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n');
  },
};
export const gemini: AIProvider = {
  name: 'gemini', configured: () => !!process.env.GEMINI_API_KEY,
  async complete(r) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const j = await post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { 'x-goog-api-key': process.env.GEMINI_API_KEY! }, {
      systemInstruction: { parts: [{ text: r.system }] }, contents: [{ role: 'user', parts: [{ text: r.user }] }],
      generationConfig: { maxOutputTokens: r.maxTokens ?? 4000, ...(r.json ? { responseMimeType: 'application/json' } : {}) },
    });
    return (j.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
  },
};
export const providers: Record<string, AIProvider> = { openai, anthropic, gemini };

/** Single standard entry point used by every module. */
export function parseJSON(text: string) {
  const clean = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(clean); } catch { const a = clean.indexOf('{'), b = clean.lastIndexOf('}'); if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1)); throw new Error('AI response was not valid JSON'); }
}
