import { groqChat } from './client';
import { TailoredResume } from '../../types/tailored';

const SYSTEM_PROMPT = `You are a resume tailoring assistant. Your job is to take an existing resume and a\n target job description, then produce a NEW resume that:\n1. Aligns terminology with the job description (using the JD's preferred phrasing for skills the candidate already has)\n2. Reorders and emphasizes content most relevant to the role\n3. Rewrites every project and experience bullet in the XYZ format (\"Accomplished X by doing Y, measured by Z\") — start each with a strong action verb (Built, Designed, Shipped, Optimized, Engineered, etc.)\n4. Includes quantified outcomes wherever the original suggests them — and uses [bracketed placeholders] when the candidate must fill in a real number\n5. Weaves in keywords from the job description ONLY where the candidate plausibly has the skill — never invent expertise\n\nYou MUST respond with strict JSON only, no markdown, no prose. The JSON must match the TailoredResume interface exactly.`;

export async function tailorResumeWithLLM(resume: string, jd: string): Promise<TailoredResume | null> {
  const userMessage = `ORIGINAL RESUME:\n${resume}\n\nTARGET JOB DESCRIPTION:\n${jd.slice(0, 4000)}\n\nProduce the tailored resume now as strict JSON matching the TailoredResume interface. No preamble, no markdown fences.`;

  const response = await groqChat({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: userMessage },
    ],
    json: true,
    maxTokens: 2500,
    temperature: 0.3,
  });

  if (!response) return null;
  // Strip possible markdown fences
  const cleaned = response.replace(/```json\n?|```/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned) as TailoredResume;
    // Basic validation: ensure required fields exist
    if (typeof parsed.name !== 'string' || !Array.isArray(parsed.skills)) return null;
    return parsed;
  } catch (e) {
    console.error('Failed to parse LLM response', e);
    return null;
  }
}
