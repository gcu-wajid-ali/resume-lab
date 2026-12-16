import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { Resume } from "@resume-lab/shared";
import { api } from "../api";
import { ResumePreview } from "../components/ResumePreview";

export function PrintPage() {
  const { id } = useParams<{ id: string }>();
  const [resume, setResume] = useState<Resume | null>(null);

  useEffect(() => {
    if (!id) return;
    void api.getResume(id).then(setResume);
  }, [id]);

  useEffect(() => {
    if (resume) {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [resume]);

  if (!resume) return <p className="print-root">Loading…</p>;

  return (
    <div className="print-root">
      <button type="button" className="btn btn-primary no-print" onClick={() => window.print()}>
        Print / save as PDF
      </button>
      <ResumePreview resume={resume} />
    </div>
  );
}