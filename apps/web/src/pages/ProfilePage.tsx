import { useState } from "react";
import type { Profile } from "@resume-lab/shared";
import { api } from "../api";
import { useAuth } from "../AuthContext";

export function ProfilePage() {
  const { profile, setProfile } = useAuth();
  const [saved, setSaved] = useState(false);

  if (!profile) return <p>Loading…</p>;

  async function save(p: Profile) {
    const updated = await api.patchProfile(p);
    setProfile(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div>
      <h1 style={{ fontFamily: "var(--serif)" }}>Your profile</h1>
      <p className="hint">
        Edit contact details and skills here, or reopen the{" "}
        <a href="/onboarding">onboarding wizard</a> for projects and experience.
      </p>
      {saved ? <p style={{ color: "var(--accent)" }}>Saved.</p> : null}
      <ProfileEditor profile={profile} onSave={(p) => void save(p)} />
    </div>
  );
}

function ProfileEditor({
  profile,
  onSave,
}: {
  profile: Profile;
  onSave: (p: Profile) => void;
}) {
  const [local, setLocal] = useState(profile);
  const degree = local.education[0]?.degree ?? "";
  const skillText = local.skills.flatMap((g) => g.items).join(", ");

  return (
    <div className="card" style={{ display: "grid", gap: "0.85rem" }}>
      <div className="field">
        <label>Full name</label>
        <input
          value={local.identity.fullName}
          onChange={(e) =>
            setLocal({
              ...local,
              identity: { ...local.identity, fullName: e.target.value },
            })
          }
        />
      </div>
      <div className="field">
        <label>Email</label>
        <input
          value={local.identity.email}
          onChange={(e) =>
            setLocal({
              ...local,
              identity: { ...local.identity, email: e.target.value },
            })
          }
        />
      </div>
      <div className="field">
        <label>Phone</label>
        <input
          value={local.identity.phone ?? ""}
          onChange={(e) =>
            setLocal({
              ...local,
              identity: { ...local.identity, phone: e.target.value },
            })
          }
        />
      </div>
      <div className="field">
        <label>Location</label>
        <input
          value={local.identity.location ?? ""}
          onChange={(e) =>
            setLocal({
              ...local,
              identity: { ...local.identity, location: e.target.value },
            })
          }
        />
      </div>
      <div className="field">
        <label>Degree</label>
        <input
          value={degree}
          onChange={(e) => {
            const education =
              local.education.length > 0
                ? local.education.map((row, i) =>
                    i === 0 ? { ...row, degree: e.target.value } : row,
                  )
                : [
                    {
                      id: crypto.randomUUID(),
                      institution: "",
                      degree: e.target.value,
                      start: "",
                      end: "",
                      modules: [] as string[],
                    },
                  ];
            setLocal({ ...local, education });
          }}
        />
      </div>
      <div className="field">
        <label>Skills (comma-separated)</label>
        <input
          value={skillText}
          onChange={(e) => {
            const items = e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
            setLocal({
              ...local,
              skills: [
                {
                  id: local.skills[0]?.id ?? crypto.randomUUID(),
                  label: "Core",
                  items,
                },
              ],
            });
          }}
        />
      </div>
      <div className="field">
        <label>Summary</label>
        <textarea
          value={local.identity.summary ?? ""}
          onChange={(e) =>
            setLocal({
              ...local,
              identity: { ...local.identity, summary: e.target.value },
            })
          }
        />
      </div>
      <button type="button" className="btn btn-primary" onClick={() => onSave(local)}>
        Save profile
      </button>
    </div>
  );
}
