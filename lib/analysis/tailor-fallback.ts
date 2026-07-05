// Deterministic fallback Tailor implementation
import { TailoredResume } from '../../types/tailored';

/**
 * Very simple deterministic fallback that extracts basic sections from the original resume
 * and builds a minimal TailoredResume adhering to the interface.
 * This is NOT a full parser – it provides a reasonable default when LLM is unavailable.
 */
export function deterministicTailor(original: string): TailoredResume {
  const lines = original.split('\n');
  // Helper regexes
  const emailRegex = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  const phoneRegex = /\+?\d[\d\s().-]{7,}\d/;
  const urlRegex = /https?:\/\/[^\s]+/i;

  const name = lines.find(l => l.trim() && !l.includes('@') && !l.match(phoneRegex) && !l.match(emailRegex))?.trim() || '';
  const email = lines.find(l => emailRegex.test(l))?.match(emailRegex)?.[0] || undefined;
  const phone = lines.find(l => phoneRegex.test(l))?.match(phoneRegex)?.[0] || undefined;
  const github = lines.find(l => /github\.com/i.test(l))?.match(urlRegex)?.[0] || undefined;
  const linkedin = lines.find(l => /linkedin\.com/i.test(l))?.match(urlRegex)?.[0] || undefined;
  const website = lines.find(l => /\bwww\.|https?:\/\//i.test(l) && !/github\.com|linkedin\.com/i.test(l))?.match(urlRegex)?.[0] || undefined;

  // Very naive split by common headings (case‑insensitive)
  const sectionIndices: Record<string, number> = {};
  lines.forEach((l, i) => {
    const header = l.trim().toUpperCase();
    if (['SUMMARY', 'SKILLS', 'EDUCATION', 'PROJECTS', 'EXPERIENCE'].includes(header)) {
      sectionIndices[header] = i;
    }
  });

  const getSection = (startKey: string, endKey?: string) => {
    const start = sectionIndices[startKey];
    if (start === undefined) return [];
    const end = endKey ? sectionIndices[endKey] : lines.length;
    return lines.slice(start + 1, end).filter(l => l.trim());
  };

  const summaryLines = getSection('SUMMARY', 'SKILLS');
  const skillsLines = getSection('SKILLS', 'EDUCATION');
  const educationLines = getSection('EDUCATION', 'PROJECTS');
  const projectsLines = getSection('PROJECTS', 'EXPERIENCE');
  const experienceLines = getSection('EXPERIENCE');

  const parseBullets = (arr: string[]) => arr.filter(l => l.startsWith('- ') || l.startsWith('• ')).map(l => l.replace(/^[-•]\s*/, ''));

  const skills = parseBullets(skillsLines);

  const parseBlock = (arr: string[]) => {
    const entries: { title: string; bullets: string[] }[] = [];
    let currentTitle = '';
    let bullets: string[] = [];
    arr.forEach(line => {
      if (line && !line.startsWith('- ') && !line.startsWith('• ')) {
        // New title
        if (currentTitle) {
          entries.push({ title: currentTitle, bullets });
        }
        currentTitle = line.trim();
        bullets = [];
      } else {
        const b = line.replace(/^[-•]\s*/, '').trim();
        if (b) bullets.push(b);
      }
    });
    if (currentTitle) entries.push({ title: currentTitle, bullets });
    return entries;
  };

  const education = parseBlock(educationLines).map(e => ({ degree: e.title, school: '', dates: undefined, details: e.bullets.join(' ') }));
  const projects = parseBlock(projectsLines).map(p => ({ title: p.title, bullets: p.bullets }));
  const experience = parseBlock(experienceLines).map(e => ({ title: e.title, company: '', dates: undefined, bullets: e.bullets }));

  return {
    name,
    contact: { email, phone, github, linkedin, website },
    summary: summaryLines.join(' '),
    skills,
    education,
    projects,
    experience,
  };
}
