import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Profile } from "@resume-lab/shared";
import { countOnboardingSkills, profileMeetsMinimum } from "@resume-lab/shared";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import {
  EducationFields,
  ExperienceFields,
  ExtrasFields,
  IdentityFields,
  ProjectFields,
  SkillsFields,
} from "../components/ProfileFields";

const STEPS = [
  "Identity",
  "Education",
  "Skills",
  "Projects",
  "Experience",
  "Extras",
] as const;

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
      <h1 className="page-title">Onboarding wizard</h1>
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
