import bcrypt from "bcryptjs";
import type Database from "better-sqlite3";
import { ProfileSchema } from "@resume-lab/shared";
import { newId, nowIso } from "./util.js";

export function seedDemoUser(
  db: Database.Database,
  email: string,
  password: string,
): void {
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email) as { id: string } | undefined;
  if (existing) return;

  const id = newId();
  const hash = bcrypt.hashSync(password, 10);
  db.prepare(
    "INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)",
  ).run(id, email, hash, nowIso());

  const profile = ProfileSchema.parse({
    identity: {
      fullName: "Alex Morgan",
      email,
      phone: "+44 7700 900123",
      location: "Manchester, UK",
      linkedIn: "linkedin.com/in/alexmorgan",
      portfolio: "alexmorgan.dev",
      summary:
        "Final-year Computer Science student with practical experience in full-stack development and collaborative research projects.",
    },
    education: [
      {
        id: newId(),
        institution: "University of Manchester",
        degree: "BSc Computer Science",
        field: "Software Engineering",
        startYear: "2022",
        endYear: "2026",
        grade: "First-class trajectory",
        highlights: ["Dean's List 2024", "Industrial placement year"],
      },
    ],
    skills: [
      {
        id: newId(),
        category: "Languages",
        items: ["TypeScript", "Python", "SQL"],
      },
      {
        id: newId(),
        category: "Tools",
        items: ["Git", "Docker", "PostgreSQL"],
      },
    ],
    projects: [
      {
        id: newId(),
        name: "Campus Events Platform",
        role: "Lead developer",
        bullets: [
          "Built a React and Node service used by 2,000+ students for society events",
          "Reduced sign-up friction by redesigning the registration flow",
        ],
      },
    ],
    experience: [
      {
        id: newId(),
        organisation: "Northwest Digital Ltd",
        role: "Software engineering intern",
        startDate: "Jun 2024",
        endDate: "Aug 2024",
        bullets: [
          "Delivered API integrations for a customer dashboard used by 40 clients",
          "Wrote unit tests that raised coverage on core modules to 85%",
        ],
      },
    ],
    extras: [
      {
        id: newId(),
        kind: "Society",
        title: "Tech Society committee",
        detail: "Workshops organiser",
        year: "2024",
      },
    ],
    onboardingStep: 6,
    onboardingComplete: true,
  });

  db.prepare(
    "INSERT INTO profiles (user_id, data) VALUES (?, ?)",
  ).run(id, JSON.stringify(profile));
}