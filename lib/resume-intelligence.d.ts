export type ResumeLike = {
  personal?: Record<string, string>;
  experiences?: Array<Record<string, string | boolean>>;
  education?: Array<Record<string, string>>;
  skills?: string[];
  languages?: Array<Record<string, string>>;
  certifications?: string[];
};

export function generateSummary(resume: ResumeLike, target?: string): string;
export function polishExperience(description: string, role?: string): string;
export function compareWithJob(
  resume: ResumeLike,
  jobDescription?: string,
): { score: number; matched: string[]; missing: string[]; total: number };
export function analyzeResume(
  resume: ResumeLike,
  jobDescription?: string,
): {
  score: number;
  suggestions: Array<{
    id: string;
    tone: "critical" | "attention" | "positive";
    title: string;
    text: string;
  }>;
  comparison: { score: number; matched: string[]; missing: string[]; total: number };
};
export function resumeToPlainText(resume: ResumeLike): string;
