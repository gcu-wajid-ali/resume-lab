import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { templateIds, type TemplateId } from "@resume-lab/shared";
import { api } from "../api";
import { TEMPLATE_LABELS } from "../templates";

export function NewResumePage() {
  const [title, setTitle] = useState("My CV");
  const [templateId, setTemplateId] = useState<TemplateId>("classic");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  async function create() {
    setBusy(true);
    setError("");
    try {
      const resume = await api.createResume(title, templateId);
      navigate(`/studio/${resume.id}`);
    } catch (err) {
      setError((err as Error).message || "Could not create CV");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h1 style={{ fontFamily: "var(--serif)" }}>New CV</h1>
      <div className="field">
        <label>Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="field">
        <label>Template</label>
        <select
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value as TemplateId)}
        >
          {templateIds.map((id) => (
            <option key={id} value={id}>
              {TEMPLATE_LABELS[id]}
            </option>
          ))}
        </select>
      </div>
      {error ? <p style={{ color: "var(--danger)" }}>{error}</p> : null}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void create()}>
        Generate from profile
      </button>
    </div>
  );
}