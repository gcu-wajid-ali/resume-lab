import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Profile } from "@resume-lab/shared";
import { countOnboardingSkills, profileMeetsMinimum } from "@resume-lab/shared";
import { api } from "../api";
import { useAuth } from "../AuthContext";

const STEPS = [
  "Identity",
  "Education",
  "Skills",
  "Projects",
  "Experience",
  "Extras",
] as const;

function newId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

export function OnboardingPage() {
  const { profile, setProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [local, setLocal] = useState<Profile | null>(profile);
  const navigate = useNavigate();

  useEffect(() => {
    if (profile) {
      setLocal(profile);
      setStep(
        profile.onboardingStep >= STEPS.length
          ? STEPS.length - 1
          : profile.onboardingStep,
      );
    }
  }, [profile]);

  if (!local) return <p>Loading…</p>;

  async function saveAndAdvance() {
    if (!local) return;
    const nextStep = step + 1;
    const merged = {
      ...local,
      onboardingStep: nextStep,
      onboardingComplete: nextStep >= STEPS.length || profileMeetsMinimum(local),
    };
    const saved = await api.patchProfile(merged);
    setLocal(saved);
    setProfile(saved);
    if (nextStep >= STEPS.length) navigate("/");
    else setStep(nextStep);
  }

  async function back() {
    if (!local) return;
    const n = Math.max(0, step - 1);
    setStep(n);
    const saved = await api.patchProfile({ ...local, onboardingStep: n });
    setLocal(saved);
    setProfile(saved);
  }

  return (
    <div className="card">
      <h1 style={{ fontFamily: "var(--serif)" }}>Onboarding wizard</h1>
      <div className="wizard-steps">
        {STEPS.map((label, i) => (
          <span key={label} className={i === step ? "active" : ""}>
            {i + 1}. {label}
          </span>
        ))}
      </div>

      {step === 0 && (
        <IdentityFields
          identity={local.identity}
          onChange={(identity) => setLocal({ ...local, identity })}
        />
      )}
      {step === 1 && (
        <EducationFields
          items={local.education}
          onChange={(education) => setLocal({ ...local, education })}
        />
      )}
      {step === 2 && (
        <SkillsFields
          groups={local.skills}
          onChange={(skills) => setLocal({ ...local, skills })}
        />
      )}
      {step === 3 && (
        <ProjectFields
          items={local.projects}
          onChange={(projects) => setLocal({ ...local, projects })}
        />
      )}
      {step === 4 && (
        <ExperienceFields
          items={local.experience}
          onChange={(experience) => setLocal({ ...local, experience })}
        />
      )}
      {step === 5 && (
        <ExtrasFields
          items={local.extras}
          onChange={(extras) => setLocal({ ...local, extras })}
        />
      )}

      <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={step === 0}
          onClick={() => void back()}
        >
          Back
        </button>
        <button type="button" className="btn btn-primary" onClick={() => void saveAndAdvance()}>
          {step === STEPS.length - 1 ? "Finish" : "Save & continue"}
        </button>
      </div>
      {step === 2 && (
        <p className="hint">Skills recorded: {countOnboardingSkills(local)} (minimum 3)</p>
      )}
    </div>
  );
}

function IdentityFields({
  identity,
  onChange,
}: {
  identity: Profile["identity"];
  onChange: (i: Profile["identity"]) => void;
}) {
  return (
    <>
      <div className="field">
        <label>Full name</label>
        <input
          value={identity.fullName}
          onChange={(e) => onChange({ ...identity, fullName: e.target.value })}
        />
      </div>
      <div className="field">
        <label>Email</label>
        <input
          type="email"
          value={identity.email}
          onChange={(e) => onChange({ ...identity, email: e.target.value })}
        />
      </div>
      <div className="grid-2">
        <div className="field">
          <label>Phone</label>
          <input
            value={identity.phone ?? ""}
            onChange={(e) => onChange({ ...identity, phone: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Location</label>
          <input
            value={identity.location ?? ""}
            onChange={(e) => onChange({ ...identity, location: e.target.value })}
          />
        </div>
      </div>
      <div className="field">
        <label>Summary (optional)</label>
        <textarea
          value={identity.summary ?? ""}
          onChange={(e) => onChange({ ...identity, summary: e.target.value })}
        />
      </div>
    </>
  );
}

function EducationFields({
  items,
  onChange,
}: {
  items: Profile["education"];
  onChange: (e: Profile["education"]) => void;
}) {
  const item = items[0] ?? {
    id: newId(),
    institution: "",
    degree: "",
    highlights: [],
  };
  return (
    <>
      <div className="field">
        <label>Institution</label>
        <input
          value={item.institution}
          onChange={(e) =>
            onChange([{ ...item, institution: e.target.value }, ...items.slice(1)])
          }
        />
      </div>
      <div className="field">
        <label>Degree</label>
        <input
          value={item.degree}
          onChange={(e) => onChange([{ ...item, degree: e.target.value }, ...items.slice(1)])}
        />
      </div>
    </>
  );
}

function SkillsFields({
  groups,
  onChange,
}: {
  groups: Profile["skills"];
  onChange: (s: Profile["skills"]) => void;
}) {
  const g = groups[0] ?? { id: newId(), category: "Core", items: [] };
  const text = g.items.join(", ");
  return (
    <div className="field">
      <label>Skills (comma-separated)</label>
      <textarea
        value={text}
        onChange={(e) =>
          onChange([
            {
              ...g,
              items: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            },
            ...groups.slice(1),
          ])
        }
      />
    </div>
  );
}

function ProjectFields({
  items,
  onChange,
}: {
  items: Profile["projects"];
  onChange: (p: Profile["projects"]) => void;
}) {
  const item = items[0] ?? { id: newId(), name: "", bullets: [] };
  return (
    <>
      <div className="field">
        <label>Project name</label>
        <input
          value={item.name}
          onChange={(e) => onChange([{ ...item, name: e.target.value }, ...items.slice(1)])}
        />
      </div>
      <div className="field">
        <label>Highlight bullet</label>
        <textarea
          value={item.bullets[0] ?? ""}
          onChange={(e) =>
            onChange([
              { ...item, bullets: [e.target.value, ...item.bullets.slice(1)] },
              ...items.slice(1),
            ])
          }
        />
      </div>
    </>
  );
}

function ExperienceFields({
  items,
  onChange,
}: {
  items: Profile["experience"];
  onChange: (e: Profile["experience"]) => void;
}) {
  const item = items[0] ?? { id: newId(), organisation: "", role: "", bullets: [] };
  return (
    <>
      <div className="field">
        <label>Organisation</label>
        <input
          value={item.organisation}
          onChange={(e) => onChange([{ ...item, organisation: e.target.value }, ...items.slice(1)])}
        />
      </div>
      <div className="field">
        <label>Role</label>
        <input
          value={item.role}
          onChange={(e) => onChange([{ ...item, role: e.target.value }, ...items.slice(1)])}
        />
      </div>
    </>
  );
}

function ExtrasFields({
  items,
  onChange,
}: {
  items: Profile["extras"];
  onChange: (e: Profile["extras"]) => void;
}) {
  const item = items[0] ?? { id: newId(), kind: "Award", title: "" };
  return (
    <div className="field">
      <label>Extra (society, award, etc.)</label>
      <input
        value={item.title}
        onChange={(e) => onChange([{ ...item, title: e.target.value }, ...items.slice(1)])}
      />
    </div>
  );
}