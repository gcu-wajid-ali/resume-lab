import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatHeaderContact, formatItemDates } from "./resumeDisplay.js";

describe("formatItemDates", () => {
  it("shows education years", () => {
    assert.equal(
      formatItemDates({ startYear: "2022", endYear: "2026" }),
      "2022 – 2026",
    );
  });

  it("keeps experience and project dates", () => {
    assert.equal(
      formatItemDates({ startDate: "Jun 2024", endDate: "Aug 2024" }),
      "Jun 2024 – Aug 2024",
    );
  });
});

describe("formatHeaderContact", () => {
  it("includes LinkedIn and portfolio on the generated line", () => {
    assert.equal(
      formatHeaderContact({
        email: "demo@resume-lab.local",
        phone: "+44 7700 900123",
        location: "Manchester, UK",
        linkedIn: "linkedin.com/in/alexmorgan",
        portfolio: "alexmorgan.dev",
        contact: "demo@resume-lab.local · +44 7700 900123 · Manchester, UK",
      }),
      "demo@resume-lab.local · +44 7700 900123 · Manchester, UK · linkedin.com/in/alexmorgan · alexmorgan.dev",
    );
  });

  it("keeps a custom contact and still appends missing links", () => {
    assert.equal(
      formatHeaderContact({
        contact: "Reach me at studio@example.com",
        linkedIn: "linkedin.com/in/alexmorgan",
        portfolio: "alexmorgan.dev",
      }),
      "Reach me at studio@example.com · linkedin.com/in/alexmorgan · alexmorgan.dev",
    );
  });

  it("does not duplicate links already in a custom contact", () => {
    assert.equal(
      formatHeaderContact({
        contact: "studio@example.com · alexmorgan.dev",
        linkedIn: "linkedin.com/in/alexmorgan",
        portfolio: "alexmorgan.dev",
      }),
      "studio@example.com · alexmorgan.dev · linkedin.com/in/alexmorgan",
    );
  });
});
