import { GoogleGenAI, Type } from '@google/genai';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  return getGeminiClient() !== null;
}

export interface GeminiExtractedResume {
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
  extractedSkills: string[];
}

export async function ocrPdfWithGemini(pdfBuffer: Buffer): Promise<string | null> {
  const ai = getGeminiClient();
  if (!ai) return null;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: pdfBuffer.toString('base64'),
          },
        },
        {
          text: 'Transcribe all readable text from this resume document accurately, preserving headings and bullet points. Do not invent or add any information not present in the document.',
        },
      ],
    },
  });
  return response.text?.trim() || null;
}

export async function extractStructuredResumeWithGemini(rawText: string): Promise<GeminiExtractedResume | null> {
  const ai = getGeminiClient();
  if (!ai) return null;

  const truncatedText = rawText.slice(0, 18000);
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Extract structured fields from this resume text. Only include facts explicitly stated in the resume. If a field is missing, return an empty string or empty array.\n\nRESUME TEXT:\n${truncatedText}`,
    config: {
      systemInstruction:
        'You are a precise resume parser. Extract only factual information present in the source text. Never fabricate qualifications, dates, companies, or skills.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          fullName: { type: Type.STRING },
          email: { type: Type.STRING },
          phone: { type: Type.STRING },
          location: { type: Type.STRING },
          summary: { type: Type.STRING },
          education: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                institution: { type: Type.STRING },
                degree: { type: Type.STRING },
                field: { type: Type.STRING },
                period: { type: Type.STRING },
              },
            },
          },
          experience: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                company: { type: Type.STRING },
                title: { type: Type.STRING },
                period: { type: Type.STRING },
                highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
          projects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                description: { type: Type.STRING },
                technologies: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
            },
          },
          certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
          achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
          languages: { type: Type.ARRAY, items: { type: Type.STRING } },
          internships: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                organization: { type: Type.STRING },
                role: { type: Type.STRING },
                period: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
            },
          },
          extractedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  });

  const jsonStr = (response.text ?? '{}').trim();
  return JSON.parse(jsonStr) as GeminiExtractedResume;
}

export interface GeminiRewriteResult {
  improvedSummary: string;
  improvedExperience: { original: string; improved: string; rationale: string }[];
  improvedProjects: { original: string; improved: string; rationale: string }[];
  improvedAchievements: { original: string; improved: string; rationale: string }[];
  suggestedKeywords: string[];
  naturalKeywordTips: string[];
  actionVerbs: string[];
}

export async function generateResumeImprovementsWithGemini(params: {
  summary: string;
  experienceHighlights: string[];
  projectDescriptions: string[];
  achievementDescriptions?: string[];
  targetRole?: string;
  jobDescription?: string;
}): Promise<GeminiRewriteResult | null> {
  const ai = getGeminiClient();
  if (!ai) return null;

  const achievements = params.achievementDescriptions ?? [];

  const prompt = `Improve the phrasing, clarity, and action-verb strength of the following resume sections${
    params.targetRole ? ` for a ${params.targetRole} role` : ''
  }.
STRICT RULE: Never invent new companies, degrees, certifications, metrics, technologies, or accomplishments that are not supported by the original text. Where metrics are missing, focus on stronger active verbs and clarity without making up numbers.

Summary:
${params.summary || '(None provided)'}

Experience Highlights:
${params.experienceHighlights.map((h, i) => `${i + 1}. ${h}`).join('\n') || '(None provided)'}

Project Descriptions:
${params.projectDescriptions.map((p, i) => `${i + 1}. ${p}`).join('\n') || '(None provided)'}

Achievements:
${achievements.map((a, i) => `${i + 1}. ${a}`).join('\n') || '(None provided)'}

${params.jobDescription ? `Target Job Description Context:\n${params.jobDescription.slice(0, 3000)}` : ''}`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a senior career editor. Rewrite existing resume text for clarity, impact, and ATS readability without ever fabricating qualifications, credentials, or metrics.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          improvedSummary: { type: Type.STRING },
          improvedExperience: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                improved: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
          improvedProjects: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                improved: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
          improvedAchievements: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                improved: { type: Type.STRING },
                rationale: { type: Type.STRING },
              },
            },
          },
          suggestedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          naturalKeywordTips: { type: Type.ARRAY, items: { type: Type.STRING } },
          actionVerbs: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  });

  const jsonStr = (response.text ?? '{}').trim();
  return JSON.parse(jsonStr) as GeminiRewriteResult;
}

export async function generateCareerExplanationWithGemini(params: {
  roleTitle: string;
  matchPercentage: number;
  matchingSkills: string[];
  missingSkills: string[];
  candidateSummary: string;
}): Promise<string | null> {
  const ai = getGeminiClient();
  if (!ai) return null;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Write a concise 2-sentence explanation of why ${params.roleTitle} (${params.matchPercentage}% match) fits this candidate based on their matching skills (${params.matchingSkills.join(', ')}) and what bridging skills (${params.missingSkills.join(', ')}) would unlock higher readiness. Candidate summary: ${params.candidateSummary.slice(0, 600)}`,
    config: {
      systemInstruction: 'Be objective, concise, and grounded strictly in the provided skills.',
    },
  });
  return response.text?.trim() || null;
}
