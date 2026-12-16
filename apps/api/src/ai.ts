const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function groqComplete(
  apiKey: string | undefined,
  model: string,
  system: string,
  user: string,
): Promise<string> {
  if (!apiKey?.trim()) {
    return stubResponse(system, user);
  }
  const res = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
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
    throw new Error(`Groq error: ${res.status} ${err}`);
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
};