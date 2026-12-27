import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Profile, Resume } from "@resume-lab/shared";
import { emptyProfile } from "@resume-lab/shared";
import { createResumeFromProfile, resumeToMarkdown } from "./resumeBuilder.js";
import { syncResumeFromProfile } from "./profileResumeSync.js";

function sampleProfile(): Profile {
  const profile = emptyProfile();
  profile.identity = {
    fullName: "Alex Morgan",
    email: "demo@resume-lab.local",
    phone: "+44 7700 900123",
    location: "Manchester, UK",
    linkedIn: "linkedin.com/in/alexmorgan",
    portfolio: "alexmorgan.dev",
    headline: "Student",
    summary: "Summary",
  };
  profile.education = [
    {
      id: "edu-1",
      institution: "University of Manchester",
      degree: "BSc Computer Science",
      field: "Software Engineering",
      startYear: "2022",
      endYear: "2026",
      grade: "First",
      highlights: ["Dean's List 2024"],
    },
  ];
  profile.experience = [
    {
      id: "exp-1",
      organisation: "Northwest Digital Ltd",
      role: "Intern",
      startDate: "Jun 2024",
      endDate: "Aug 2024",
      bullets: ["Delivered APIs"],
    },
  ];
  profile.projects = [
    {
      id: "proj-1",
      name: "Campus Events Platform",
      role: "Lead developer",
      startDate: "Jan 2025",
      endDate: "May 2025",
      bullets: ["Built a React service"],
      description: "",
    },
  ];
  return profile;
}

describe("resume markdown and profile sync", () => {
  it("exports education years and keeps experience dates", () => {
    const resume = createResumeFromProfile("user-1", "My CV", "classic", sampleProfile());
    const md = resumeToMarkdown(resume);
    assert.match(md, /2022 – 2026/);
    assert.match(md, /Jun 2024 – Aug 2024/);
    assert.match(md, /Jan 2025 – May 2025/);
    assert.match(md, /linkedin.com\/in\/alexmorgan/);
    assert.match(md, /alexmorgan.dev/);
  });

  it("updates matching profile fields and leaves studio edits and custom sections", () => {
    const oldProfile = sampleProfile();
    const resume = createResumeFromProfile("user-1", "My CV", "classic", oldProfile);
    const header = resume.sections.find((s) => s.type === "header")!;
    header.content = {
      ...header.content,
      fullName: "Studio Name",
      contact: "Custom studio contact",
    };
    const education = resume.sections.find((s) => s.type === "education")!;
    const eduItems = (education.content as { items: Array<Record<string, unknown>> }).items;
    education.content = {
      items: eduItems.map((item, index) =>
        index === 0 ? { ...item, degree: "Studio Degree" } : { ...item },
      ),
    };
    resume.sections.push({
      id: "custom-1",
      type: "custom",
      title: "Awards",
      visible: true,
      content: { body: "Kept custom section" },
    });
    resume.sectionOrder.push("custom-1");

    const newProfile = sampleProfile();
    newProfile.identity.fullName = "Alexandra Morgan";
    newProfile.identity.location = "Leeds, UK";
    newProfile.identity.linkedIn = "linkedin.com/in/alexandra";
    newProfile.education[0].endYear = "2027";
    newProfile.education[0].degree = "MSc Computer Science";
    newProfile.experience[0].endDate = "Sep 2024";

    const synced = syncResumeFromProfile(resume, oldProfile, newProfile);
    const syncedHeader = synced.sections.find((s) => s.type === "header")!.content as Record<
      string,
      string
    >;
    assert.equal(syncedHeader.fullName, "Studio Name");
    assert.equal(syncedHeader.location, "Leeds, UK");
    assert.equal(syncedHeader.linkedIn, "linkedin.com/in/alexandra");
    assert.equal(syncedHeader.contact, "Custom studio contact");

    const syncedEdu = (
      synced.sections.find((s) => s.type === "education")!.content as {
        items: Array<Record<string, unknown>>;
      }
    ).items[0];
    assert.equal(syncedEdu.degree, "Studio Degree");
    assert.equal(syncedEdu.endYear, "2027");

    const syncedExp = (
      synced.sections.find((s) => s.type === "experience")!.content as {
        items: Array<Record<string, unknown>>;
      }
    ).items[0];
    assert.equal(syncedExp.endDate, "Sep 2024");

    const custom = synced.sections.find((s) => s.id === "custom-1");
    assert.equal((custom?.content as { body?: string }).body, "Kept custom section");
  });
});
