import { useState } from "react";
import type { Profile } from "@resume-lab/shared";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { FullProfileEditor } from "../components/ProfileFields";

export function ProfilePage() {
  const { profile, setProfile } = useAuth();
  const [saved, setSaved] = useState(false);
  const [local, setLocal] = useState<Profile | null>(null);

  if (!profile) return <p>Loading…</p>;
  const working = local ?? profile;

  async function save(p: Profile) {
    const updated = await api.patchProfile(p);
    setProfile(updated);
    setLocal(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div>
      <h1 className="page-title">Your profile</h1>
      <p className="hint">
        Same fields as the onboarding wizard — edit everything here any time. Changes feed new CVs
        via “generate from profile”.
      </p>
      {saved ? <p style={{ color: "var(--accent)" }}>Saved.</p> : null}
      <div className="card">
        <FullProfileEditor
          profile={working}
          onChange={(p) => {
            setLocal(p);
          }}
        />
        <div style={{ marginTop: "1.25rem" }}>
          <button type="button" className="btn btn-primary" onClick={() => void save(working)}>
            Save profile
          </button>
        </div>
      </div>
    </div>
  );
}
