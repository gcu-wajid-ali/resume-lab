const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export type LlmConfig = {
  apiKey: string | undefined;
  model: string;
  url: string;
  provider: "xai" | "groq";
};

/** Prefer an xAI Grok key and endpoint when both are already configured. */
export function resolveLlmConfig(
  groqApiKey = process.env.GROQ_API_KEY,
  groqModel = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b",
): LlmConfig {
  const xaiKey =
    process.env.XAI_API_KEY?.trim() || process.env.GROK_API_KEY?.trim();
  const xaiUrl =
    process.env.XAI_API_URL?.trim() || process.env.GROK_API_URL?.trim();
  if (xaiKey && xaiUrl) {
    return {
      apiKey: xaiKey,
      model:
        process.env.XAI_MODEL?.trim() ||
        process.env.GROK_MODEL?.trim() ||
        "grok-2-latest",
      url: xaiUrl,
      provider: "xai",
    };
  }
  return {
    apiKey: groqApiKey,
    model: groqModel,
    url: GROQ_URL,
    provider: "groq",
  };
}

export function hasLlmKey(
  groqApiKey = process.env.GROQ_API_KEY,
  groqModel = process.env.GROQ_MODEL ?? "openai/gpt-oss-20b",
): boolean {
  return Boolean(resolveLlmConfig(groqApiKey, groqModel).apiKey?.trim());
}

export async function groqComplete(
  apiKey: string | undefined,
  model: string,
  system: string,
  user: string,
): Promise<string> {
  const config = resolveLlmConfig(apiKey, model);
  if (!config.apiKey?.trim()) {
    return stubResponse(system, user);
  }
  const res = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      temperature: 0.4,
      max_tokens: 800,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`LLM error: ${res.status} ${err}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content?.trim() ?? stubResponse(system, user);
}

function stubResponse(system: string, user: string): string {
  if (system.includes("bullet")) {
    const line = user.match(/Bullet:\s*(.+)/)?.[1] ?? user.slice(0, 120);
    return `Delivered measurable outcomes: ${line.replace(/\.$/, "")}, with clear scope and collaboration.`;
  }
  if (system.includes("project")) {
    return "Expanded project narrative: designed architecture, implemented core features, and validated outcomes with users — suitable for a graduate CV.";
  }
  if (system.includes("summary")) {
    return "Motivated student with hands-on project and internship experience, seeking a graduate role where analytical thinking and clear communication add value.";
  }
  if (system.includes("cover")) {
    return `Dear Hiring Manager,\n\nI am writing to express interest in the role described. My coursework and practical projects have prepared me to contribute from day one. I would welcome the opportunity to discuss how my skills align with your team's needs.\n\nYours sincerely,\n[Your name]`;
  }
  return "Suggested revision: emphasise outcomes, tools used, and scope in one concise sentence.";
}

export const AI_SYSTEM = {
  bullet:
    "You are a UK CV coach. Rewrite a single bullet to be concise, achievement-led, and British English. Return only the bullet text, no quotes.",
  project:
    "You are a UK CV coach. Expand a student project description in 2–3 sentences for a CV. British English only.",
  summary:
    "You are a UK CV coach. Draft a 2-sentence professional profile summary for a student CV. British English only.",
  cover:
    "You are a UK CV coach. Draft a short cover letter (about 150 words), formal British English.",
  analyse:
    "You are a UK CV coach. Score how well a CV matches a job description. Return only JSON with keys score (integer 0-100), explanation (one or two sentences in British English), strengths (array of 1-3 short strings), and gaps (array of 1-3 short strings). Do not wrap the JSON in markdown.",
};
