function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Education uses startYear/endYear; experience and projects use startDate/endDate. */
export function formatItemDates(item: Record<string, unknown>): string {
  const start = asText(item.startDate) || asText(item.startYear);
  const end = asText(item.endDate) || asText(item.endYear);
  return [start, end].filter(Boolean).join(" – ");
}

export function generatedContactLine(header: Record<string, unknown>): string {
  return [asText(header.email), asText(header.phone), asText(header.location)]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Contact line for studio, print, and Markdown.
 * A saved header.contact overrides email · phone · location.
 * LinkedIn and portfolio are appended when present and not already in the line.
 */
export function formatHeaderContact(header: Record<string, unknown>): string {
  const custom = asText(header.contact);
  const base = custom || generatedContactLine(header);
  const extras = [asText(header.linkedIn), asText(header.portfolio)].filter(
    (value) => value && !base.includes(value),
  );
  return [base, ...extras].filter(Boolean).join(" · ");
}
