import { useEffect, useState } from "react";
import type { Profile } from "@resume-lab/shared";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { FullProfileEditor } from "../components/ProfileFields";

export function ProfilePage() {
  const { profile, setProfile } = useAuth();
  const [saved, setSaved] = useState(false);
  const [local, setLocal] = useState<Profile | null>(profile);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!profile);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void api
      .getProfile()
      .then((p) => {
        if (cancelled) return;
        setLocal(p);
        setProfile(p);
        setError("");
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setError(err.message || "Could not load profile");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [setProfile]);

  if (loading && !local) return <p>Loading…</p>;
  if (!local) {
    return <p className="hint">{error || "Could not load profile."}</p>;
  }

  async function save(p: Profile) {
    setSaving(true);
    setError("");
    try {
      const updated = await api.patchProfile(p);
      setProfile(updated);
      setLocal(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError((err as Error).message || "Could not save profile");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 className="page-title">Your profile</h1>
      <p className="hint">
        Same fields as the onboarding wizard — edit everything here any time. Saving updates
        matching details on existing CVs, and new CVs still start from this profile. Phone,
        location, LinkedIn, portfolio, and headline are stored on your Postgres profile.
      </p>
      {saved ? <p style={{ color: "var(--accent)" }}>Saved.</p> : null}
      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
      <div className="card">
        <FullProfileEditor
          profile={local}
          onChange={(p) => {
            setLocal(p);
          }}
        />
        <div style={{ marginTop: "1.25rem" }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={saving}
            onClick={() => void save(local)}
          >
            {saving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </div>
    </div>
  );
}
