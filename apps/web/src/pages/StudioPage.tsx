import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Resume, TemplateId } from "@resume-lab/shared";
import { templateIds } from "@resume-lab/shared";
import { api } from "../api";
import { ResumePreview } from "../components/ResumePreview";
import { TEMPLATE_LABELS } from "../templates";
import { useDebouncedCallback } from "../useDebouncedCallback";

type AiTarget = {
  sectionId: string;
  field: string;
  /** Original text used when rewriting a bullet */
  sourceText: string;
  kind: "bullet" | "summary" | "other";
};

function collectBullets(
  resume: Resume,
): Array<{ sectionId: string; field: string; text: string }> {
  const out: Array<{ sectionId: string; field: string; text: string }> = [];
  for (const s of resume.sections) {
    const c = s.content as { items?: Array<{ bullets?: string[]; highlights?: string[] }> };
    (c.items ?? []).forEach((item, i) => {
      (item.bullets ?? item.highlights ?? []).forEach((text, j) => {
        out.push({ sectionId: s.id, field: `bullet:${i}:${j}`, text });
      });
    });
  }
  return out;
}

export function StudioPage() {
  const { id } = useParams<{ id: string }>();
  const [resume, setResume] = useState<Resume | null>(null);
  const [title, setTitle] = useState("");
  const [snapshots, setSnapshots] = useState<
    Array<{ id: string; label: string; createdAt: string }>
  >([]);
  const [aiSuggestion, setAiSuggestion] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiTarget, setAiTarget] = useState<AiTarget | null>(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    if (!id) return;
    const r = await api.getResume(id);
    setResume(r);
    setTitle(r.title);
    setSnapshots(await api.listSnapshots(id));
  }, [id]);

  useEffect(() => {
    void load().catch(() => setResume(null));
  }, [load]);

  const persist = useDebouncedCallback(async (patch: Partial<Resume>) => {
    if (!id) return;
    const updated = await api.patchResume(id, patch);
    setResume(updated);
  }, 500);

  function applyLocal(updated: Resume) {
    setResume(updated);
    void persist(updated);
  }

  function handleEdit(sectionId: string, field: string, value: string) {
    if (!resume) return;
    const sections = resume.sections.map((s) => {
      if (s.id !== sectionId) return s;
      if (field === "summaryText") {
        return { ...s, content: { ...s.content, text: value } };
      }
      if (field === "fullName") {
        return { ...s, content: { ...s.content, fullName: value } };
      }
      if (field === "skillsText") {
        return {
          ...s,
          content: {
            ...s.content,
            flat: value.split("·").map((x) => x.trim()).filter(Boolean),
          },
        };
      }
      if (field.startsWith("bullet:")) {
        const [, itemIdx, bulletIdx] = field.split(":");
        const c = s.content as { items?: Array<{ bullets?: string[]; highlights?: string[] }> };
        const items = (c.items ?? []).map((item, i) => {
          if (i !== Number(itemIdx)) return item;
          const bullets = [...(item.bullets ?? item.highlights ?? [])];
          bullets[Number(bulletIdx)] = value;
          return { ...item, bullets };
        });
        return { ...s, content: { ...c, items } };
      }
      return { ...s, content: { ...s.content, [field]: value } };
    });
    applyLocal({ ...resume, sections });
  }

  function moveSection(sectionId: string, dir: -1 | 1) {
    if (!resume) return;
    const order = [...resume.sectionOrder];
    const idx = order.indexOf(sectionId);
    const swap = idx + dir;
    if (swap < 0 || swap >= order.length) return;
    [order[idx], order[swap]] = [order[swap], order[idx]];
    applyLocal({ ...resume, sectionOrder: order });
  }

  function toggleVisible(sectionId: string) {
    if (!resume) return;
    const sections = resume.sections.map((s) =>
      s.id === sectionId ? { ...s, visible: !s.visible } : s,
    );
    applyLocal({ ...resume, sections });
  }

  function selectTarget(sectionId: string, field: string, currentText: string) {
    const kind = field === "summaryText" ? "summary" : field.startsWith("bullet:") ? "bullet" : "other";
    setAiTarget({ sectionId, field, sourceText: currentText, kind });
  }

  async function runAi(fn: () => Promise<{ suggestion: string }>, target?: AiTarget | null) {
    setAiBusy(true);
    try {
      const { suggestion } = await fn();
      setAiSuggestion(suggestion);
      if (target) setAiTarget(target);
    } finally {
      setAiBusy(false);
    }
  }

  async function applySuggestion() {
    if (!resume || !aiSuggestion || !aiTarget) return;
    if (aiTarget.kind === "other") return;
    const updated = await api.aiApply({
      resumeId: resume.id,
      sectionId: aiTarget.sectionId,
      field: aiTarget.field,
      value: aiSuggestion,
    });
    setResume(updated);
    setAiSuggestion("");
    setSnapshots(await api.listSnapshots(resume.id));
  }

  if (!resume) return <p className="hint">Loading CV…</p>;

  const applyLabel =
    aiTarget?.kind === "bullet"
      ? "Apply to selected bullet"
      : aiTarget?.kind === "summary"
        ? "Apply to summary"
        : "Select a bullet or summary first";

  return (
    <div className="studio-page">
      <div className="studio-toolbar no-print">
        <input
          className="studio-title-input"
          value={title}
          aria-label="CV title"
          onChange={(e) => {
            setTitle(e.target.value);
            applyLocal({ ...resume, title: e.target.value });
          }}
        />
        <select
          value={resume.templateId}
          aria-label="Template"
          onChange={(e) =>
            applyLocal({ ...resume, templateId: e.target.value as TemplateId })
          }
        >
          {templateIds.map((t) => (
            <option key={t} value={t}>
              {TEMPLATE_LABELS[t]}
            </option>
          ))}
        </select>
        <a className="btn btn-ghost btn-sm" href={api.markdownUrl(resume.id)}>
          Export Markdown
        </a>
        <Link className="btn btn-ghost btn-sm" to={`/print/${resume.id}`} target="_blank">
          Print / PDF
        </Link>
        <Link className="btn btn-primary btn-sm" to={`/analyse/${resume.id}`}>
          Analyse JD
        </Link>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={async () => {
            const copy = await api.duplicateResume(resume.id);
            navigate(`/studio/${copy.id}`);
          }}
        >
          Duplicate
        </button>
        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={async () => {
            await api.deleteResume(resume.id);
            navigate("/");
          }}
        >
          Delete
        </button>
      </div>

      <div className="studio-layout">
        <aside className="studio-rail no-print">
          <div className="card rail-block">
            <h3>Sections</h3>
            <ul className="section-list">
              {resume.sectionOrder.map((sid) => {
                const s = resume.sections.find((x) => x.id === sid);
                if (!s) return null;
                return (
                  <li key={sid}>
                    <span className="sec-title">{s.title}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => moveSection(sid, -1)}
                      aria-label="Move up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => moveSection(sid, 1)}
                      aria-label="Move down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleVisible(sid)}
                    >
                      {s.visible ? "Hide" : "Show"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="card rail-block">
            <h3>Snapshots</h3>
            {snapshots.length === 0 ? (
              <p className="hint">Created automatically before AI applies.</p>
            ) : (
              <ul className="section-list">
                {snapshots.map((sn) => (
                  <li key={sn.id}>
                    <span className="sec-title hint">{sn.label}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={async () => {
                        const restored = await api.restoreSnapshot(resume.id, sn.id);
                        setResume(restored);
                        setSnapshots(await api.listSnapshots(resume.id));
                      }}
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card rail-block">
            <h3>AI assists</h3>
            <p className="hint">
              Click a bullet or the summary on the preview, then run an assist. Uses Groq when
              `GROQ_API_KEY` is set.
            </p>
            {aiTarget ? (
              <p className="hint">
                Selected: <strong>{aiTarget.kind}</strong>
                {aiTarget.sourceText
                  ? ` — “${aiTarget.sourceText.slice(0, 60)}${aiTarget.sourceText.length > 60 ? "…" : ""}”`
                  : ""}
              </p>
            ) : (
              <p className="hint">No selection yet.</p>
            )}
            <div className="ai-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={aiBusy}
                onClick={() => {
                  const bullets = collectBullets(resume);
                  const selected =
                    aiTarget?.kind === "bullet"
                      ? aiTarget
                      : bullets[0]
                        ? {
                            sectionId: bullets[0].sectionId,
                            field: bullets[0].field,
                            sourceText: bullets[0].text,
                            kind: "bullet" as const,
                          }
                        : null;
                  const text =
                    selected?.sourceText ?? "Collaborated on a team software project.";
                  void runAi(() => api.aiRewriteBullet(text), selected);
                }}
              >
                Rewrite bullet
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={aiBusy}
                onClick={() =>
                  void runAi(() =>
                    api.aiExpandProject("Student hackathon web application"),
                  )
                }
              >
                Expand project
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={aiBusy}
                onClick={() => {
                  const summary = resume.sections.find((s) => s.type === "summary");
                  const text = (summary?.content as { text?: string })?.text ?? "";
                  const target = summary
                    ? {
                        sectionId: summary.id,
                        field: "summaryText",
                        sourceText: text,
                        kind: "summary" as const,
                      }
                    : null;
                  void runAi(() => api.aiDraftSummary(), target);
                }}
              >
                Draft summary
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={aiBusy}
                onClick={() =>
                  void runAi(() => api.aiCoverLetter(undefined, "Graduate role"))
                }
              >
                Cover letter
              </button>
            </div>
            {aiSuggestion ? (
              <div className="ai-suggestion">
                <p className="hint">Suggestion — review before applying</p>
                <pre>{aiSuggestion}</pre>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!aiTarget || aiTarget.kind === "other"}
                  onClick={() => void applySuggestion()}
                >
                  {applyLabel}
                </button>
              </div>
            ) : null}
          </div>
        </aside>

        <div className="preview-shell">
          <div className="preview-meta no-print">
            <span>Live preview · click text to select &amp; edit</span>
            <span>{resume.templateId}</span>
          </div>
          <ResumePreview
            resume={resume}
            editable
            onEdit={handleEdit}
            selectedTarget={
              aiTarget
                ? { sectionId: aiTarget.sectionId, field: aiTarget.field }
                : null
            }
            onSelectTarget={selectTarget}
          />
        </div>
      </div>
    </div>
  );
}
