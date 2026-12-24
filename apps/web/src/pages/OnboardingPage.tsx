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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!profile || hydrated) return;
    setLocal(profile);
    setStep(
      profile.onboardingStep >= STEPS.length
        ? STEPS.length - 1
        : profile.onboardingStep,
    );
    setHydrated(true);
  }, [profile, hydrated]);

  if (!local) return <p>Loading…</p>;

  async function saveAndAdvance() {
    if (!local || busy) return;
    setBusy(true);
    setError("");
    try {
      const nextStep = step + 1;
      const merged: Profile = {
        ...local,
        onboardingStep: nextStep,
        onboardingComplete: nextStep >= STEPS.length || profileMeetsMinimum(local),
      };
      const saved = await api.patchProfile(merged);
      setLocal(saved);
      setProfile(saved);
      if (nextStep >= STEPS.length) {
        const existing = await api.listResumes();
        if (existing.length === 0) {
          const resume = await api.createResume(
            saved.identity.fullName.trim()
              ? `${saved.identity.fullName.trim()} CV`
              : "My CV",
            "classic",
          );
          navigate(`/studio/${resume.id}`);
          return;
        }
        navigate("/");
        return;
      }
      setStep(nextStep);
    } catch (err) {
      setError((err as Error).message || "Could not save the wizard");
    } finally {
      setBusy(false);
    }
  }

  async function goToStep(next: number) {
    if (!local || busy) return;
    const n = Math.max(0, Math.min(STEPS.length - 1, next));
    if (n === step) return;
    setBusy(true);
    setError("");
    try {
      const saved = await api.patchProfile({ ...local, onboardingStep: n });
      setLocal(saved);
      setProfile(saved);
      setStep(n);
    } catch (err) {
      setError((err as Error).message || "Could not save the wizard");
    } finally {
      setBusy(false);
    }
  }

  async function back() {
    await goToStep(step - 1);
  }

  return (
    <div className="card">
      <h1 className="page-title">Onboarding wizard</h1>
      <div className="wizard-steps">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            className={i === step ? "active" : ""}
            disabled={busy}
            onClick={() => void goToStep(i)}
          >
            {i + 1}. {label}
          </button>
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

      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}

      <div style={{ display: "flex", gap: "0.5rem", marginTop: "1rem" }}>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={step === 0 || busy}
          onClick={() => void back()}
        >
          Back
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() => void saveAndAdvance()}
        >
          {busy
            ? "Saving…"
            : step === STEPS.length - 1
              ? "Finish"
              : "Save & continue"}
        </button>
      </div>
      {step === 2 && (
        <p className="hint">Skills recorded: {countOnboardingSkills(local)} (minimum 3)</p>
      )}
    </div>
  );
}
