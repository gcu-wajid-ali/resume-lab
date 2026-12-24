import type {
  AnalysisResult,
  Profile,
  Resume,
  TemplateId,
} from "@resume-lab/shared";

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error ?? res.statusText);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<{ ok: boolean }>("/api/health"),

  login: (email: string, password: string) =>
    request<{ ok: boolean }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (email: string, password: string) =>
    request<{ ok: boolean }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  logout: () =>
    request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),

  me: () =>
    request<{ user: { email: string }; profile: Profile }>("/api/auth/me"),

  getProfile: () => request<Profile>("/api/profile"),

  patchProfile: (patch: Partial<Profile>) =>
    request<Profile>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  listResumes: () =>
    request<
      Array<{ id: string; title: string; templateId: string; updatedAt: string }>
    >("/api/resumes"),

  createResume: (title: string, templateId: TemplateId) =>
    request<Resume>("/api/resumes", {
      method: "POST",
      body: JSON.stringify({ title, templateId }),
    }),

  getResume: (id: string) => request<Resume>(`/api/resumes/${id}`),

  patchResume: (id: string, patch: Partial<Resume>, keepalive = false) =>
    request<Resume>(`/api/resumes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
      keepalive,
    }),

  deleteResume: (id: string) =>
    request<{ ok: boolean }>(`/api/resumes/${id}`, { method: "DELETE" }),

  duplicateResume: (id: string) =>
    request<Resume>(`/api/resumes/${id}/duplicate`, { method: "POST" }),

  analyse: (resumeId: string, jobDescription: string) =>
    request<{ id: string; result: AnalysisResult }>("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ resumeId, jobDescription }),
    }),

  listAnalyses: () =>
    request<
      Array<{
        id: string;
        resumeId: string;
        jobDescription: string;
        result: AnalysisResult;
        createdAt: string;
      }>
    >("/api/analyses"),

  applySuggestion: (
    analysisId: string,
    payload: { sectionId: string; bulletIndex: number; suggested: string },
  ) =>
    request<Resume>(`/api/analyze/${analysisId}/apply-suggestion`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listSnapshots: (resumeId: string) =>
    request<Array<{ id: string; label: string; createdAt: string }>>(
      `/api/resumes/${resumeId}/snapshots`,
    ),

  restoreSnapshot: (resumeId: string, snapshotId: string) =>
    request<Resume>(
      `/api/resumes/${resumeId}/snapshots/${snapshotId}/restore`,
      { method: "POST" },
    ),

  aiRewriteBullet: (bullet: string) =>
    request<{ suggestion: string }>("/api/ai/rewrite-bullet", {
      method: "POST",
      body: JSON.stringify({ bullet }),
    }),

  aiExpandProject: (text: string) =>
    request<{ suggestion: string }>("/api/ai/expand-project", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),

  aiDraftSummary: () =>
    request<{ suggestion: string }>("/api/ai/draft-summary", {
      method: "POST",
      body: JSON.stringify({}),
    }),

  aiCoverLetter: (jobDescription?: string, role?: string) =>
    request<{ suggestion: string }>("/api/ai/cover-letter", {
      method: "POST",
      body: JSON.stringify({ jobDescription, role }),
    }),

  aiApply: (payload: {
    resumeId: string;
    sectionId: string;
    field: string;
    value: string;
  }) =>
    request<Resume>("/api/ai/apply", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  markdownUrl: (id: string) => `/api/resumes/${id}/markdown`,
};