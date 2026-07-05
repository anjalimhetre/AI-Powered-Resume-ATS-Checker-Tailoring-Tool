// lib/analysis/scoring.ts
import { TailoredResume, TailorScore } from '../../types/tailored';
import { countPlaceholders } from '../tailor/serialize';

// A curated list of common technical and professional skills to extract from JD
const SKILLS_VOCABULARY = [
  'javascript', 'typescript', 'python', 'java', 'c++', 'golang', 'ruby', 'rust', 'php', 'c#',
  'html', 'css', 'react', 'angular', 'vue', 'next.js', 'nuxt', 'svelte', 'express', 'nestjs',
  'django', 'flask', 'fastapi', 'spring', 'rails', 'laravel', 'asp.net', 'node.js',
  'sql', 'mysql', 'postgresql', 'mongodb', 'redis', 'dynamodb', 'oracle', 'sqlite', 'cassandra',
  'elasticsearch', 'firebase', 'supabase', 'prisma', 'mongoose', 'graphql',
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'ansible', 'ci/cd', 'git', 'github',
  'gitlab', 'jenkins', 'actions', 'netlify', 'vercel', 'heroku', 'linux', 'nginx',
  'agile', 'scrum', 'project management', 'software engineering', 'rest api', 'systems design',
  'testing', 'jest', 'cypress', 'mocha', 'microservices', 'security', 'performance optimization',
  'ui/ux', 'figma', 'product management', 'data structures', 'algorithms', 'machine learning',
  'deep learning', 'artificial intelligence', 'nlp', 'data science', 'analytics', 'tableau',
  'powerbi', 'docker-compose', 'graphql', 'web3', 'blockchain', 'solidity', 'typescript',
  'devops', 'cloud computing', 'responsive design', 'web development', 'frontend', 'backend',
  'fullstack', 'database', 'system design'
];

// A set of strong action verbs
const ACTION_VERBS = new Set([
  'created', 'built', 'developed', 'designed', 'shipped', 'optimized', 'engineered',
  'implemented', 'led', 'managed', 'architected', 'improved', 'reduced', 'increased',
  'saved', 'automated', 'delivered', 'launched', 'enhanced', 'scaled', 'executed',
  'directed', 'formulated', 'generated', 'maintained', 'monitored', 'organized',
  'planned', 'resolved', 'supervised', 'coordinated', 'collaborated', 'established',
  'programmed', 'tested', 'analyzed', 'researched', 'drafted', 'negotiated',
  'presented', 'accelerated', 'decreased', 'expanded', 'maximised', 'minimised',
  'outperformed', 'pioneered', 'spearheaded', 'transformed'
]);

/**
 * Clean text and extract vocabulary keywords that are present in the text.
 */
export function extractKeywords(text: string): string[] {
  const normalized = text.toLowerCase();
  return SKILLS_VOCABULARY.filter(skill => {
    // Word boundary check to avoid partial matches (e.g. 'c' inside 'created')
    const escaped = skill.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    return regex.test(normalized);
  });
}

/**
 * Check if a skill exists in the resume (in the skills list or text of experience/projects).
 */
function isSkillInResume(skill: string, resume: TailoredResume): boolean {
  const normalizedSkill = skill.toLowerCase();
  
  // 1. Check skills list
  if (resume.skills.some(s => s.toLowerCase() === normalizedSkill)) {
    return true;
  }
  
  // 2. Check other sections
  const checkText = (text: string) => text.toLowerCase().includes(normalizedSkill);
  
  if (resume.summary && checkText(resume.summary)) return true;
  
  for (const exp of resume.experience) {
    if (checkText(exp.title) || checkText(exp.company) || exp.bullets.some(checkText)) {
      return true;
    }
  }
  
  for (const proj of resume.projects) {
    if (checkText(proj.title) || proj.bullets.some(checkText)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Compute the complete TailorScore for a resume given the target job description keywords.
 */
export function calculateScore(resume: TailoredResume, jdKeywords: string[]): TailorScore {
  // 1. Match Score
  let matchedCount = 0;
  let missingCount = 0;
  
  if (jdKeywords.length > 0) {
    jdKeywords.forEach(keyword => {
      if (isSkillInResume(keyword, resume)) {
        matchedCount++;
      } else {
        missingCount++;
      }
    });
  }
  
  const matchScore = jdKeywords.length > 0 
    ? Math.round((matchedCount / jdKeywords.length) * 100) 
    : 100;

  // 2. Project/Experience Bullet Quality Score (XYZ format)
  // XYZ format: Action verb + Accomplished X + Measured by Y
  const allBullets: string[] = [];
  resume.experience.forEach(exp => allBullets.push(...exp.bullets));
  resume.projects.forEach(proj => allBullets.push(...proj.bullets));
  
  let totalBulletScore = 0;
  
  if (allBullets.length > 0) {
    allBullets.forEach(bullet => {
      let bulletScore = 0;
      const trimmed = bullet.trim();
      if (!trimmed) return;
      
      // Check 1: Action Verb
      // Extract the first word
      const firstWordMatch = trimmed.match(/^[a-zA-Z]+/);
      const firstWord = firstWordMatch ? firstWordMatch[0].toLowerCase() : '';
      if (ACTION_VERBS.has(firstWord)) {
        bulletScore += 40;
      }
      
      // Check 2: Metric / Number (contains percentage, digit, or bracketed placeholder)
      const hasMetric = /%|\b\d+\b|\[.*?\]/.test(trimmed);
      if (hasMetric) {
        bulletScore += 40;
      }
      
      // Check 3: Result / Outcome indicator (by, resulting in, measured by, etc.)
      const hasResult = /\b(by|resulting\s+in|measured\s+by|achieved|improved|increased|reduced|optimized|saved)\b/i.test(trimmed);
      if (hasResult) {
        bulletScore += 20;
      }
      
      totalBulletScore += bulletScore;
    });
  }
  
  const projAvg = allBullets.length > 0 
    ? Math.round(totalBulletScore / allBullets.length) 
    : 0;

  // 3. Formatting Score
  let formatScore = 0;
  
  // Section weights
  if (resume.contact.email) formatScore += 20;
  if (resume.contact.phone) formatScore += 20;
  if (resume.skills.length >= 3) formatScore += 20;
  if (resume.education.length >= 1) formatScore += 20;
  
  // Placeholder penalty
  const placeholderCount = countPlaceholders(resume);
  let placeholderScore = 20;
  if (placeholderCount > 0) {
    // Deduct 10 points per placeholder, min 0
    placeholderScore = Math.max(0, 20 - (placeholderCount * 10));
  }
  formatScore += placeholderScore;

  // 4. Composite Score
  const composite = Math.round(0.4 * matchScore + 0.4 * projAvg + 0.2 * formatScore);

  return {
    composite,
    matchScore,
    projAvg,
    formatScore,
    matchedCount,
    missingCount
  };
}
