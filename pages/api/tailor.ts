// pages/api/tailor.ts
import type { NextApiRequest, NextApiResponse } from 'next';
import { tailorResumeWithLLM } from '../../lib/llm/tailor-resume';
import { deterministicTailor } from '../../lib/analysis/tailor-fallback';
import { extractKeywords, calculateScore } from '../../lib/analysis/scoring';
import { generateDocx, generatePdf, generateLatex } from '../../lib/tailor/export';
import { TailorResponse } from '../../types/tailored';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<TailorResponse | { error: string }>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { resume, jd, mode = 'llm' } = req.body;

    if (!resume || !resume.trim()) {
      return res.status(400).json({ error: 'Resume content is required' });
    }
    if (!jd || !jd.trim()) {
      return res.status(400).json({ error: 'Job description content is required' });
    }

    // 1. Extract keywords from Job Description
    const jdKeywords = extractKeywords(jd);

    // 2. Parse and score original resume ("Before")
    const originalStructured = deterministicTailor(resume);
    const beforeScore = calculateScore(originalStructured, jdKeywords);

    // 3. Tailor the resume ("After")
    let tailoredResume = null;
    let modeUsed: 'llm' | 'fallback' = 'fallback';

    if (mode === 'llm') {
      try {
        tailoredResume = await tailorResumeWithLLM(resume, jd);
        if (tailoredResume) {
          modeUsed = 'llm';
        }
      } catch (err) {
        console.error('LLM tailoring failed, falling back to deterministic:', err);
      }
    }

    // Fallback if LLM failed or wasn't requested
    if (!tailoredResume) {
      tailoredResume = deterministicTailor(resume);
      modeUsed = 'fallback';
    }

    // 4. Score tailored resume ("After")
    const afterScore = calculateScore(tailoredResume, jdKeywords);

    // 5. Generate exports
    let docxBase64: string | null = null;
    let pdfBase64: string | null = null;
    let latex: string | null = null;

    try {
      const docxBuffer = await generateDocx(tailoredResume);
      docxBase64 = docxBuffer.toString('base64');
    } catch (err) {
      console.error('Failed to generate DOCX:', err);
    }

    try {
      const pdfBytes = await generatePdf(tailoredResume);
      pdfBase64 = Buffer.from(pdfBytes).toString('base64');
    } catch (err) {
      console.error('Failed to generate PDF:', err);
    }

    try {
      latex = generateLatex(tailoredResume);
    } catch (err) {
      console.error('Failed to generate LaTeX:', err);
    }

    // 6. Calculate placeholder count
    const placeholderRegex = /\[.*?\]/g;
    let placeholders = 0;
    if (tailoredResume.summary) {
      const m = tailoredResume.summary.match(placeholderRegex);
      if (m) placeholders += m.length;
    }
    const countInArray = (arr: string[]) => {
      arr.forEach(txt => {
        const m = txt.match(placeholderRegex);
        if (m) placeholders += m.length;
      });
    };
    tailoredResume.projects?.forEach(p => countInArray(p.bullets));
    tailoredResume.experience?.forEach(e => countInArray(e.bullets));

    // 7. Sanitize filename base
    const nameClean = (tailoredResume.name || 'Candidate')
      .replace(/[^a-zA-Z0-9]/g, '_')
      .replace(/_+/g, '_')
      .trim();
    const filenameBase = `${nameClean}_Tailored_Resume`;

    const responseData: TailorResponse = {
      mode: modeUsed,
      tailored: tailoredResume,
      filenameBase,
      exports: {
        docxBase64,
        pdfBase64,
        latex,
      },
      placeholders,
      before: beforeScore,
      after: afterScore,
    };

    return res.status(200).json(responseData);
  } catch (error: any) {
    console.error('API Error in /api/tailor:', error);
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
}
