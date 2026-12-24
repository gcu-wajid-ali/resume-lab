import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { profileMeetsMinimum } from "@resume-lab/shared";
import { api } from "../api";
import { useAuth } from "../AuthContext";

export function DashboardPage() {
  const { profile, email } = useAuth();
  const [resumes, setResumes] = useState<
    Array<{ id: string; title: string; templateId: string; updatedAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    void api
      .listResumes()
      .then(setResumes)
      .catch(() => setResumes([]))
      .finally(() => setLoading(false));
  }, []);

  const ready = profile && profileMeetsMinimum(profile);

  return (
    <div>
      <h1 className="page-title">Your workspace</h1>
      <p className="hint">Signed in as {email}</p>

      {!ready ? (
        <div className="card" style={{ marginTop: "1rem" }}>
          <p>
            Complete onboarding (name, email, degree, and at least three skills) before
            your first CV is fully ready.
          </p>
          <Link to="/onboarding" className="btn btn-primary">
            Open wizard
          </Link>
        </div>
      ) : null}

      <div style={{ display: "flex", gap: "0.75rem", margin: "1.25rem 0" }}>
        <Link to="/resumes/new" className="btn btn-primary">
          New CV
        </Link>
        <Link to="/profile" className="btn btn-ghost">
          Edit profile
        </Link>
      </div>

      <h2>Your CVs</h2>
      {loading ? (
        <p className="hint">Loading CVs…</p>
      ) : resumes.length === 0 ? (
        <p className="hint">No CVs yet — create one from your profile.</p>
      ) : (
        <ul className="cv-list">
          {resumes.map((r) => (
            <li key={r.id}>
              <div style={{ flex: 1 }}>
                <strong>{r.title}</strong>
                <p className="hint">
                  {r.templateId} · updated {new Date(r.updatedAt).toLocaleString("en-GB")}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => navigate(`/studio/${r.id}`)}
              >
                Studio
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => navigate(`/analyse/${r.id}`)}
              >
                Analyse
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}