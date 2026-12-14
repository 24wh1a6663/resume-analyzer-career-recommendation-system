import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractStructuredResumeWithGemini, ocrPdfWithGemini } from './geminiService.ts';

export interface ParsedResumeStructure {
  rawText: string;
  isScanned: boolean;
  fullName: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  education: { institution: string; degree: string; field: string; period: string }[];
  experience: { company: string; title: string; period: string; highlights: string[] }[];
  projects: { name: string; description: string; technologies: string[] }[];
  certifications: string[];
  achievements: string[];
  languages: string[];
  internships: { organization: string; role: string; period: string; summary: string }[];
  aiExtractedSkills: string[];
}

export function validateUploadedFileSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 2) return false;
  if (ext === '.txt') {
    // Reject obvious binary buffers with null bytes
    return !buffer.subarray(0, 512).includes(0x00);
  }
  if (buffer.length < 4) return false;
  if (ext === '.pdf') {
    return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === '.docx') {
    // ZIP magic bytes PK\x03\x04
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  return false;
}

export async function extractTextFromFile(
  buffer: Buffer,
  ext: string,
  aiConsent: boolean
): Promise<{ rawText: string; isScanned: boolean }> {
  if (ext === '.txt') {
    const cleaned = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!cleaned) {
      throw new Error('The uploaded text file is empty.');
    }
    return { rawText: cleaned, isScanned: false };
  }

  if (ext === '.docx') {
    const result = await mammoth.extractRawText({ buffer });
    const cleaned = result.value.replace(/\r\n/g, '\n').trim();
    if (!cleaned) {
      throw new Error('Could not extract readable text from this DOCX file. Please verify the file is not empty or corrupted.');
    }
    return { rawText: cleaned, isScanned: false };
  }

  if (ext === '.pdf') {
    const uint8 = new Uint8Array(buffer);
    const loadingTask = pdfjsLib.getDocument({ data: uint8, verbosity: 0 });
    const pdf = await loadingTask.promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (pageText) pages.push(pageText);
    }

    let combined = pages.join('\n').trim();
    let isScanned = combined.length < 80;

    if (isScanned && aiConsent) {
      try {
        const ocrText = await ocrPdfWithGemini(buffer);
        if (ocrText && ocrText.length > 40) {
          combined = ocrText;
        }
      } catch {
        // Keep graceful scanned flag if OCR call is unavailable
      }
    }

    if (!combined) {
      combined = '[Scanned or image-based PDF detected with minimal selectable text. Enable AI OCR or upload a text-selectable PDF/DOCX for full extraction.]';
      isScanned = true;
    }

    return { rawText: combined, isScanned };
  }

  throw new Error('Unsupported file format. Please upload a PDF or DOCX document.');
}

const SECTION_HEADERS: Record<string, RegExp> = {
  summary: /^(professional\s+summary|summary|profile|objective|about\s+me)\b[:\s-]*/i,
  experience: /^(work\s+experience|experience|employment\s+history|professional\s+experience|career\s+history)\b[:\s-]*/i,
  internships: /^(internships?|internship\s+experience)\b[:\s-]*/i,
  education: /^(education|academic\s+background|qualifications)\b[:\s-]*/i,
  skills: /^(skills|technical\s+skills|core\s+competencies|technologies|tech\s+stack)\b[:\s-]*/i,
  projects: /^(projects|key\s+projects|personal\s+projects|selected\s+projects)\b[:\s-]*/i,
  certifications: /^(certifications?|licenses?\s*&?\s*certifications?)\b[:\s-]*/i,
  achievements: /^(achievements|awards|honors|accomplishments)\b[:\s-]*/i,
  languages: /^(languages)\b[:\s-]*/i,
};

function parseDeterministicSections(rawText: string): Omit<ParsedResumeStructure, 'rawText' | 'isScanned' | 'aiExtractedSkills'> {
  const lines = rawText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)?\d{3}[\s.-]?\d{4}/);
  const locationMatch = rawText.match(/\b([A-Z][a-zA-Z\s]+,\s*(?:[A-Z]{2}|USA|UK|India|Canada|Remote))\b/);

  const firstLine = lines[0] ?? '';
  const fullName =
    firstLine.length > 2 && firstLine.length < 55 && !/@/.test(firstLine) && !/\d{4}/.test(firstLine)
      ? firstLine.replace(/\|.*$/, '').trim()
      : '';

  const buckets: Record<string, string[]> = {
    summary: [],
    experience: [],
    internships: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    achievements: [],
    languages: [],
  };

  let currentSection = '';
  for (const line of lines.slice(1)) {
    let matchedSection = '';
    for (const [sec, regex] of Object.entries(SECTION_HEADERS)) {
      if (line.length < 60 && regex.test(line)) {
        matchedSection = sec;
        const remainder = line.replace(regex, '').trim();
        if (remainder) buckets[sec].push(remainder);
        break;
      }
    }
    if (matchedSection) {
      currentSection = matchedSection;
    } else if (currentSection) {
      buckets[currentSection].push(line);
    }
  }

  const summary = buckets.summary.join(' ').trim();

  const experience = buckets.experience.length
    ? [
        {
          company: 'Extracted Experience Section',
          title: buckets.experience[0].slice(0, 90),
          period: '',
          highlights: buckets.experience.slice(1, 10).map((l) => l.replace(/^[•\-*]\s*/, '')),
        },
      ]
    : [];

  const education = buckets.education.slice(0, 4).map((line) => ({
    institution: line,
    degree: '',
    field: '',
    period: line.match(/(19|20)\d{2}/)?.[0] || '',
  }));

  const projects = buckets.projects.slice(0, 5).map((line) => ({
    name: line.split(/[:\-–]/)[0].trim().slice(0, 70),
    description: line.replace(/^[•\-*]\s*/, ''),
    technologies: [],
  }));

  const internships = buckets.internships.slice(0, 3).map((line) => ({
    organization: line.split(/[:\-–]/)[0].trim().slice(0, 70),
    role: 'Intern',
    period: line.match(/(19|20)\d{2}/)?.[0] || '',
    summary: line.replace(/^[•\-*]\s*/, ''),
  }));

  const certifications = buckets.certifications.map((c) => c.replace(/^[•\-*]\s*/, '')).slice(0, 8);
  const achievements = buckets.achievements.map((a) => a.replace(/^[•\-*]\s*/, '')).slice(0, 8);
  const languages = buckets.languages
    .join(', ')
    .split(/[,•|/]/)
    .map((l) => l.trim())
    .filter((l) => l.length > 1 && l.length < 30);

  return {
    fullName,
    email: emailMatch?.[0] ?? '',
    phone: phoneMatch?.[0] ?? '',
    location: locationMatch?.[1] ?? '',
    summary,
    education,
    experience,
    projects,
    certifications,
    achievements,
    languages,
    internships,
  };
}

export async function parseResumeDocument(
  rawText: string,
  isScanned: boolean,
  aiConsent: boolean
): Promise<ParsedResumeStructure> {
  const deterministic = parseDeterministicSections(rawText);

  if (aiConsent && !isScanned) {
    try {
      const aiParsed = await extractStructuredResumeWithGemini(rawText);
      if (aiParsed) {
        return {
          rawText,
          isScanned,
          fullName: aiParsed.fullName || deterministic.fullName,
          email: aiParsed.email || deterministic.email,
          phone: aiParsed.phone || deterministic.phone,
          location: aiParsed.location || deterministic.location,
          summary: aiParsed.summary || deterministic.summary,
          education: aiParsed.education?.length ? aiParsed.education : deterministic.education,
          experience: aiParsed.experience?.length ? aiParsed.experience : deterministic.experience,
          projects: aiParsed.projects?.length ? aiParsed.projects : deterministic.projects,
          certifications: aiParsed.certifications?.length ? aiParsed.certifications : deterministic.certifications,
          achievements: aiParsed.achievements?.length ? aiParsed.achievements : deterministic.achievements,
          languages: aiParsed.languages?.length ? aiParsed.languages : deterministic.languages,
          internships: aiParsed.internships?.length ? aiParsed.internships : deterministic.internships,
          aiExtractedSkills: aiParsed.extractedSkills ?? [],
        };
      }
    } catch {
      // Fallback cleanly to deterministic extraction
    }
  }

  return {
    rawText,
    isScanned,
    ...deterministic,
    aiExtractedSkills: [],
  };
}
