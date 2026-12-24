const RICH_TAG_RE = /<\/?(?:p|br|div|strong|b|em|i|ul|ol|li)\b/i;
const BLOCKED_BLOCK_RE =
  /<\s*(script|style|iframe|object|embed|noscript|template|svg|math)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const BLOCKED_TAG_RE =
  /<\s*\/?\s*(script|style|iframe|object|embed|link|meta|noscript|template|svg|math)[^>]*>/gi;

const ALLOWED_TAGS = new Set(["p", "br", "strong", "em", "ul", "ol", "li"]);

function mapTag(tag: string): string {
  if (tag === "div") return "p";
  if (tag === "b") return "strong";
  if (tag === "i") return "em";
  return tag;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

export function looksLikeRichText(value: string): boolean {
  return RICH_TAG_RE.test(value);
}

export function sanitizeRichText(value: string): string {
  if (!value) return "";
  if (!looksLikeRichText(value)) return value;

  const html = value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(BLOCKED_BLOCK_RE, "")
    .replace(BLOCKED_TAG_RE, "");

  const parts: string[] = [];
  const tokenRe = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*\/?>|[^<]+|</g;
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(html))) {
    const token = match[0];
    if (token === "<") {
      parts.push("&lt;");
      continue;
    }
    if (token.startsWith("<")) {
      const rawTag = match[1]?.toLowerCase() ?? "";
      const tag = mapTag(rawTag);
      if (!ALLOWED_TAGS.has(tag)) continue;
      if (tag === "br") {
        parts.push("<br>");
        continue;
      }
      parts.push(token.startsWith("</") ? `</${tag}>` : `<${tag}>`);
      continue;
    }
    parts.push(escapeHtml(decodeHtmlEntities(token)));
  }
  return parts
    .join("")
    .replace(/<p>\s*(<(?:ul|ol)>[\s\S]*?<\/(?:ul|ol)>)\s*<\/p>/gi, "$1")
    .replace(/<p>(?:\s|<br>)*<\/p>/gi, "");
}

export function toEditorHtml(value: string): string {
  if (!value.trim()) return "<p><br></p>";
  if (!looksLikeRichText(value)) {
    return value
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
      .join("");
  }
  const clean = sanitizeRichText(value).trim();
  return clean || "<p><br></p>";
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ""));
}

export function richTextToPlain(value: string): string {
  if (!value) return "";
  if (!looksLikeRichText(value)) return value;
  return decodeHtmlEntities(
    sanitizeRichText(value)
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/(?:p|li)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function convertLists(html: string): string {
  let next = html;
  next = next.replace(/<\s*ol\s*>([\s\S]*?)<\s*\/\s*ol\s*>/gi, (_m, inner: string) => {
    let n = 0;
    const items = inner.replace(
      /<\s*li\s*>([\s\S]*?)<\s*\/\s*li\s*>/gi,
      (_itemMatch, item: string) => {
        n += 1;
        return `${n}. ${stripTags(item).replace(/\s+/g, " ").trim()}\n`;
      },
    );
    return `\n${items}\n`;
  });
  next = next.replace(/<\s*ul\s*>([\s\S]*?)<\s*\/\s*ul\s*>/gi, (_m, inner: string) => {
    const items = inner.replace(
      /<\s*li\s*>([\s\S]*?)<\s*\/\s*li\s*>/gi,
      (_itemMatch, item: string) => `- ${stripTags(item).replace(/\s+/g, " ").trim()}\n`,
    );
    return `\n${items}\n`;
  });
  return next;
}

export function richTextToMarkdown(value: string): string {
  if (!value) return "";
  if (!looksLikeRichText(value)) return value;

  let html = sanitizeRichText(value);
  html = html.replace(/<\s*br\s*\/?>/gi, "\n");
  html = html
    .replace(/<\s*strong\s*>/gi, "**")
    .replace(/<\s*\/\s*strong\s*>/gi, "**")
    .replace(/<\s*em\s*>/gi, "*")
    .replace(/<\s*\/\s*em\s*>/gi, "*");
  html = convertLists(html);
  html = html.replace(/<\s*\/\s*p\s*>/gi, "\n\n").replace(/<\s*p\s*>/gi, "");
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

type LooseSection = {
  type: string;
  title: string;
  content: Record<string, unknown>;
};

function sanitizeBulletList(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((item) =>
    typeof item === "string" ? sanitizeRichText(item) : item,
  );
}

export function sanitizeResumeSections<T extends LooseSection>(sections: T[]): T[] {
  return sections.map((section) => {
    const content = { ...section.content };
    if (section.type === "summary" && typeof content.text === "string") {
      content.text = sanitizeRichText(content.text);
    }
    if (section.type === "custom") {
      const body =
        typeof content.body === "string"
          ? content.body
          : typeof content.text === "string"
            ? content.text
            : "";
      content.body = sanitizeRichText(body);
      delete content.text;
    }
    if (
      section.type === "education" ||
      section.type === "experience" ||
      section.type === "projects"
    ) {
      const items = content.items;
      if (Array.isArray(items)) {
        content.items = items.map((item) => {
          if (!item || typeof item !== "object") return item;
          const next = { ...(item as Record<string, unknown>) };
          if ("bullets" in next) next.bullets = sanitizeBulletList(next.bullets);
          if ("highlights" in next) next.highlights = sanitizeBulletList(next.highlights);
          return next;
        });
      }
    }
    const title =
      section.type === "custom"
        ? section.title.trim() || "Custom section"
        : section.title;
    return { ...section, title, content };
  });
}
