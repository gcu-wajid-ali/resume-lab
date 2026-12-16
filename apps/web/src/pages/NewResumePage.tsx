import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { templateIds, type TemplateId } from "@resume-lab/shared";
import { api } from "../api";

const LABELS: Record<TemplateId, string> = {
  classic: "Classic — serif headline, traditional layout",
  compact: "Compact — dense single column",
  modern: "Modern — accent rule under name",
  sidebar: "Sidebar — skills in left column",
  timeline: "Timeline — vertical accent markers",
};

export function NewResumePage() {
  const [title, setTitle] = useState("My CV");
  const [templateId, setTemplateId] = useState<TemplateId>("classic");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function create() {
    setBusy(true);
    try {
      const resume = await api.createResume(title, templateId);
      navigate(`/studio/${resume.id}`);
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
              {LABELS[id]}
            </option>
          ))}
        </select>
      </div>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void create()}>
        Generate from profile
      </button>
    </div>
  );
}