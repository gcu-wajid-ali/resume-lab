import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Resume } from "@resume-lab/shared";
import {
  applyResumeEdit,
  bulletTargetFromAnalysisIndex,
  parseAiEditTarget,
} from "./resumeEdits.js";

function sampleResume(): Resume {
  return {
    id: "r1",
    userId: "u1",
    title: "CV",
    templateId: "classic",
    sectionOrder: ["sum", "exp", "edu"],
    sections: [
      { id: "sum", type: "summary", title: "Profile", visible: true, content: { text: "Old summary" } },
      {
        id: "exp",
        type: "experience",
        title: "Experience",
        visible: true,
        content: { items: [{ role: "Intern", bullets: ["First", "Second"] }] },
      },
      {
        id: "edu",
        type: "education",
        title: "Education",
        visible: true,
        content: { items: [{ degree: "BSc", highlights: ["Dean's List"] }] },
      },
    ],
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function items(resume: Resume, sectionId: string) {
  const section = resume.sections.find((s) => s.id === sectionId)!;
  return (section.content as { items: Array<Record<string, unknown>> }).items;
}

describe("AI and analysis edits", () => {
  it("accepts only known studio fields", () => {
    assert.deepEqual(parseAiEditTarget("bullet:0:1"), {
      kind: "bullet",
      itemIndex: 0,
      bulletIndex: 1,
    });
    assert.deepEqual(parseAiEditTarget("summaryText"), { kind: "summaryText" });
    assert.equal(parseAiEditTarget("items"), null);
    assert.equal(parseAiEditTarget("bullet:-1:0"), null);
    assert.equal(parseAiEditTarget("bullet:x:0"), null);
  });

  it("replaces a bullet in place and strips unsafe markup", () => {
    const updated = applyResumeEdit(
      sampleResume(),
      "exp",
      { kind: "bullet", itemIndex: 0, bulletIndex: 1 },
      '<p>Shipped <strong>API</strong><img src=x onerror="alert(1)"></p>',
    )!;
    assert.deepEqual(items(updated, "exp")[0].bullets, [
      "First",
      "<p>Shipped <strong>API</strong></p>",
    ]);
  });

  it("edits highlights when an item has no bullets", () => {
    const updated = applyResumeEdit(
      sampleResume(),
      "edu",
      bulletTargetFromAnalysisIndex(0),
      "First-class honours",
    )!;
    assert.deepEqual(items(updated, "edu")[0], {
      degree: "BSc",
      highlights: ["First-class honours"],
    });
  });

  it("returns null for missing sections, bullets, or mismatched section types", () => {
    const resume = sampleResume();
    assert.equal(applyResumeEdit(resume, "nope", { kind: "summaryText" }, "x"), null);
    assert.equal(applyResumeEdit(resume, "exp", bulletTargetFromAnalysisIndex(5), "x"), null);
    assert.equal(applyResumeEdit(resume, "exp", bulletTargetFromAnalysisIndex(100), "x"), null);
    assert.equal(applyResumeEdit(resume, "exp", { kind: "summaryText" }, "x"), null);
  });

  it("decodes the analyser's item * 100 + bullet index", () => {
    assert.deepEqual(bulletTargetFromAnalysisIndex(203), {
      kind: "bullet",
      itemIndex: 2,
      bulletIndex: 3,
    });
  });
});
