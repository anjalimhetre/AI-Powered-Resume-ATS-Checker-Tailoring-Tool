// lib/tailor/serialize.ts
import { TailoredResume } from '../../types/tailored';

/**
 * Render a TailoredResume back to plain text with ALL-CAPS section headers.
 * Bullets are prefixed with "- ". Blank line between entries.
 */
export function tailoredToText(r: TailoredResume): string {
  const sections: string[] = [];
  // Header helper
  const addHeader = (title: string) => sections.push(title.toUpperCase());

  // Name and contact line (simple join)
  const contactParts = [];
  if (r.contact.email) contactParts.push(r.contact.email);
  if (r.contact.phone) contactParts.push(r.contact.phone);
  if (r.contact.github) contactParts.push(r.contact.github);
  if (r.contact.linkedin) contactParts.push(r.contact.linkedin);
  if (r.contact.website) contactParts.push(r.contact.website);
  if (r.contact.location) contactParts.push(r.contact.location);
  const headerLine = `${r.name}\n${contactParts.join(' | ')}`;
  sections.unshift(headerLine);

  if (r.summary) {
    addHeader('SUMMARY');
    sections.push(r.summary);
  }

  if (r.skills && r.skills.length) {
    addHeader('SKILLS');
    sections.push(r.skills.join(', '));
  }

  if (r.education && r.education.length) {
    addHeader('EDUCATION');
    r.education.forEach(ed => {
      const line = `${ed.degree} – ${ed.school}${ed.dates ? ` (${ed.dates})` : ''}`;
      sections.push(line);
      if (ed.details) sections.push(ed.details);
    });
  }

  if (r.projects && r.projects.length) {
    addHeader('PROJECTS');
    r.projects.forEach(p => {
      sections.push(p.title);
      p.bullets.forEach(b => sections.push(`- ${b}`));
    });
  }

  if (r.experience && r.experience.length) {
    addHeader('EXPERIENCE');
    r.experience.forEach(e => {
      const line = `${e.title} – ${e.company}${e.dates ? ` (${e.dates})` : ''}`;
      sections.push(line);
      e.bullets.forEach(b => sections.push(`- ${b}`));
    });
  }

  // Join with blank line between major sections (already inserted via headers)
  return sections.join('\n\n');
}

/** Count occurrences of [bracketed] placeholders across summary and all bullets */
export function countPlaceholders(r: TailoredResume): number {
  const placeholderRegex = /\[.*?\]/g;
  let count = 0;
  if (r.summary) {
    const matches = r.summary.match(placeholderRegex);
    if (matches) count += matches.length;
  }
  const countInArray = (arr: string[]) => {
    arr.forEach(txt => {
      const m = txt.match(placeholderRegex);
      if (m) count += m.length;
    });
  };
  r.projects?.forEach(p => countInArray(p.bullets));
  r.experience?.forEach(e => countInArray(e.bullets));
  return count;
}
