import type { TemplateId } from "@resume-lab/shared";

export const TEMPLATE_LABELS: Record<TemplateId, string> = {
  classic: "Classic — serif headline, traditional layout",
  compact: "Compact — dense single column",
  modern: "Modern — accent rule under name",
  sidebar: "Sidebar — skills in left column",
  timeline: "Timeline — vertical accent markers",
  academic: "Academic — centred name, double rules",
  banner: "Banner — dark header band",
  split: "Split — two-column body",
  mono: "Mono — technical monospace",
  editorial: "Editorial — display name, pull-quote summary",
  minimal: "Minimal — airy type, hairline labels",
  ledger: "Ledger — dates aligned to the right",
  pills: "Pills — skills shown as chips",
  swiss: "Swiss — bold grid, red accent bars",
  folio: "Folio — cream paper, gold rules",
};
