export type AITask = 'ideas' | 'research_summary' | 'shorts_script' | 'longform_script' | 'optimize_script' | 'content_analysis' | 'growth_advice' | 'growth_plan';
export const AI_TASKS: AITask[] = ['ideas', 'research_summary', 'shorts_script', 'longform_script', 'optimize_script', 'content_analysis', 'growth_advice', 'growth_plan'];

const BASE = (lang: string) => `You are a senior YouTube growth strategist and scriptwriter. Write in ${lang || 'Bahasa Indonesia'}.
Rules: never invent statistics, trends, channel data or sources; if data is missing say so explicitly. Never promise virality, views or retention. Content must be original/transformative and comply with YouTube policies (no fake engagement, no spam, no copyrighted reproduction). Mention disclosure when content is realistic AI-altered/synthetic.`;

const J = (shape: string) => `\nReturn ONLY valid JSON (no markdown fences, no commentary) with exactly this shape:\n${shape}`;

export function buildPrompt(task: AITask, input: any): { system: string; user: string; json: boolean } {
  const lang = input?.language;
  const ctx = `INPUT:\n${JSON.stringify(input, null, 2)}`;
  switch (task) {
    case 'ideas':
      return { json: true, system: BASE(lang) + J(`{"ideas":[{"title":"","description":"","audience":"","angle":"","hook":"","formats":["short"|"long"],"keywords":[""],"reason":"","priority":"high"|"medium"|"low","evidenceNeeded":"what data the user should verify (e.g. search volume, competitor check)"}]}`) + `\nGenerate exactly input.count ideas. Do not claim a topic is trending; put verification steps in evidenceNeeded.`, user: ctx };
    case 'research_summary':
      return { json: false, system: BASE(lang) + `\nSummarize ONLY the research notes/competitor data provided. Output markdown with: Patterns, Gaps/Opportunities, Suggested experiments. Flag any conclusion that rests on too little data.`, user: ctx };
    case 'shorts_script':
      return { json: true, system: BASE(lang) + J(`{"titles":["x5"],"hooks":["x5"],"script":{"hook":"","curiosity":"","main":"","payoff":"","closing":""},"voiceover":"","scenes":[{"n":1,"seconds":3,"narration":"","visual":"","imagePrompt":"","videoPrompt":""}],"subtitles":"","description":"","hashtags":[""],"cta":"","thumbnail":""}`) + `\nStructure: Hook, Curiosity, Main Information, Payoff, Closing. Scene seconds must sum to about input.duration seconds.`, user: ctx };
    case 'longform_script':
      return { json: true, system: BASE(lang) + J(`{"titles":["x5"],"concept":"","openingHook":"","script":"","chapters":[{"title":"","summary":"","startMinute":0}],"scenes":[{"n":1,"seconds":20,"narration":"","visual":"","imagePrompt":"","videoPrompt":""}],"broll":[""],"voiceover":"","description":"","chaptersTimestamp":"","cta":"","thumbnail":"","endScreen":""}`) + `\nTarget length input.duration minutes.`, user: ctx };
    case 'optimize_script':
      return { json: true, system: BASE(lang) + J(`{"scores":{"hook":0,"storytelling":0,"clarity":0,"retentionPotential":0,"pacing":0,"valueDelivery":0,"ending":0},"notes":[""],"improvements":[""],"optimizedScript":""}`) + `\nScores 0-10 are editorial judgement, not predictions.`, user: ctx };
    case 'content_analysis':
      return { json: false, system: BASE(lang) + `\nAnalyse the provided video analytics. Detect patterns ONLY supported by the numbers given (cite the numbers). Output markdown: Patterns, Underperformers & likely causes (label as hypotheses), Next experiments.`, user: ctx };
    case 'growth_advice':
      return { json: false, system: BASE(lang) + `\nYou are an AI Growth Advisor. Use ONLY input.data (channel data, analytics, targets). If the data needed is missing, say what is missing and how to add it instead of guessing. For EACH recommendation output these labelled fields: Masalah, Bukti data, Rekomendasi, Prioritas (High/Medium/Low), Expected outcome (a hypothesis, not a guarantee), Cara mengukur hasil.`, user: ctx };
    case 'growth_plan':
      return { json: true, system: BASE(lang) + J(`{"d30":[""],"d60":[""],"d90":[""],"d365":[""],"assumptions":[""]}`) + `\nBase the plan on input targets and production capacity. List assumptions explicitly.`, user: ctx };
  }
}
