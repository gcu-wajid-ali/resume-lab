import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Resume, ResumeSection, TemplateId } from "@resume-lab/shared";
import { richTextToPlain, templateIds } from "@resume-lab/shared";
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
        out.push({ sectionId: s.id, field: `bullet:${i}:${j}`, text: richTextToPlain(text) });
      });
    });
  }
  return out;
}

function projectItemText(item: {
  name?: string;
  role?: string;
  description?: string;
  bullets?: string[];
}): string {
  return [item.name, item.role, item.description, ...(item.bullets ?? [])]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(". ");
}

function selectedProjectText(resume: Resume, aiTarget: AiTarget | null): string {
  const projectSections = resume.sections.filter((s) => s.type === "projects");
  if (aiTarget?.kind === "bullet") {
    const section = projectSections.find((s) => s.id === aiTarget.sectionId);
    if (section) {
      const itemIdx = Number(aiTarget.field.split(":")[1]);
      const items =
        (section.content as { items?: Array<{ name?: string; role?: string; description?: string; bullets?: string[] }> })
          .items ?? [];
      const item = items[itemIdx];
      const text = item ? projectItemText(item) : "";
      if (text) return text;
      if (aiTarget.sourceText.trim()) return aiTarget.sourceText.trim();
    }
  }
  for (const section of projectSections) {
    const items =
      (section.content as { items?: Array<{ name?: string; role?: string; description?: string; bullets?: string[] }> })
        .items ?? [];
    for (const item of items) {
      const text = projectItemText(item);
      if (text) return text;
    }
  }
  return aiTarget?.sourceText.trim() ?? "";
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
  const [aiError, setAiError] = useState("");
  const [coverRole, setCoverRole] = useState("");
  const [coverJd, setCoverJd] = useState("");
  const [saveError, setSaveError] = useState("");
  const [newSectionTitle, setNewSectionTitle] = useState("");
  const resumeRef = useRef<Resume | null>(null);
  const navigate = useNavigate();

  const load = useCallback(async () => {
    if (!id) return;
    const r = await api.getResume(id);
    resumeRef.current = r;
    setResume(r);
    setTitle(r.title);
    setSnapshots(await api.listSnapshots(id));
  }, [id]);

  useEffect(() => {
    void load().catch(() => setResume(null));
  }, [load]);

  const persist = useDebouncedCallback(async (patch: Partial<Resume>) => {
    if (!id) return;
    try {
      const updated = await api.patchResume(id, {
        title: patch.title,
        templateId: patch.templateId,
        sectionOrder: patch.sectionOrder,
        sections: patch.sections,
      });
      // Keep local edits; only refresh the saved timestamp from the server.
      if (resumeRef.current) {
        resumeRef.current = { ...resumeRef.current, updatedAt: updated.updatedAt };
      }
      setResume((current) =>
        current ? { ...current, updatedAt: updated.updatedAt } : updated,
      );
      setSaveError("");
    } catch (err) {
      setSaveError((err as Error).message || "Could not save CV edits");
    }
  }, 400);

  useEffect(() => {
    const flush = () => {
      const current = resumeRef.current;
      if (!current || !id) return;
      persist.flush();
      void api.patchResume(
        id,
        {
          title: current.title,
          templateId: current.templateId,
          sectionOrder: current.sectionOrder,
          sections: current.sections,
        },
        true,
      );
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", flush);
      persist.flush();
    };
  }, [id, persist]);

  function applyLocal(updated: Resume) {
    resumeRef.current = updated;
    setResume(updated);
    persist(updated);
  }

  function handleEdit(sectionId: string, field: string, value: string) {
    const current = resumeRef.current ?? resume;
    if (!current) return;
    const sections = current.sections.map((s) => {
      if (s.id !== sectionId) return s;
      if (field === "summaryText") {
        return { ...s, content: { ...s.content, text: value } };
      }
      if (field === "customBody") {
        return { ...s, content: { ...s.content, body: value } };
      }
      if (field === "fullName") {
        return { ...s, content: { ...s.content, fullName: value } };
      }
      if (field === "contact") {
        const contact = value.replace(/\s+/g, " ").trim();
        const parts = contact.split("·").map((part) => part.trim()).filter(Boolean);
        return {
          ...s,
          content: {
            ...s.content,
            contact,
            email: parts[0] ?? "",
            phone: parts[1] ?? "",
            location: parts.slice(2).join(" · "),
          },
        };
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
    applyLocal({ ...current, sections });
  }

  function moveSection(sectionId: string, dir: -1 | 1) {
    const current = resumeRef.current ?? resume;
    if (!current) return;
    const order = [...current.sectionOrder];
    const idx = order.indexOf(sectionId);
    const swap = idx + dir;
    if (swap < 0 || swap >= order.length) return;
    [order[idx], order[swap]] = [order[swap], order[idx]];
    applyLocal({ ...current, sectionOrder: order });
  }

  function toggleVisible(sectionId: string) {
    const current = resumeRef.current ?? resume;
    if (!current) return;
    const sections = current.sections.map((s) =>
      s.id === sectionId ? { ...s, visible: !s.visible } : s,
    );
    applyLocal({ ...current, sections });
  }

  function addCustomSection() {
    const current = resumeRef.current ?? resume;
    if (!current) return;
    const title = newSectionTitle.trim() || "Custom section";
    const section: ResumeSection = {
      id: crypto.randomUUID(),
      type: "custom",
      title,
      visible: true,
      content: { body: "" },
    };
    applyLocal({
      ...current,
      sections: [...current.sections, section],
      sectionOrder: [...current.sectionOrder, section.id],
    });
    setNewSectionTitle("");
  }

  function renameSection(sectionId: string, title: string) {
    const current = resumeRef.current ?? resume;
    if (!current) return;
    const sections = current.sections.map((s) =>
      s.id === sectionId && s.type === "custom" ? { ...s, title } : s,
    );
    applyLocal({ ...current, sections });
  }

  function deleteCustomSection(sectionId: string) {
    const current = resumeRef.current ?? resume;
    if (!current) return;
    const section = current.sections.find((s) => s.id === sectionId);
    if (!section || section.type !== "custom") return;
    applyLocal({
      ...current,
      sections: current.sections.filter((s) => s.id !== sectionId),
      sectionOrder: current.sectionOrder.filter((id) => id !== sectionId),
    });
  }

  function selectTarget(sectionId: string, field: string, currentText: string) {
    const kind = field === "summaryText" ? "summary" : field.startsWith("bullet:") ? "bullet" : "other";
    setAiTarget({ sectionId, field, sourceText: currentText, kind });
  }

  async function runAi(fn: () => Promise<{ suggestion: string }>, target?: AiTarget | null) {
    setAiBusy(true);
    setAiError("");
    try {
      const { suggestion } = await fn();
      setAiSuggestion(suggestion);
      if (target) setAiTarget(target);
    } catch (err) {
      setAiError((err as Error).message || "Assist failed");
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
    resumeRef.current = updated;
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
            persist.cancel();
            await api.deleteResume(resume.id);
            navigate("/");
          }}
        >
          Delete
        </button>
        {saveError ? <span className="hint">{saveError}</span> : null}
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
                  <li key={sid} className={s.type === "custom" ? "section-custom" : undefined}>
                    {s.type === "custom" ? (
                      <input
                        className="sec-title-input"
                        value={s.title}
                        aria-label="Custom section title"
                        onChange={(e) => renameSection(sid, e.target.value)}
                      />
                    ) : (
                      <span className="sec-title">{s.title}</span>
                    )}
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
                    {s.type === "custom" ? (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => deleteCustomSection(sid)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <form
              className="add-section-form"
              onSubmit={(e) => {
                e.preventDefault();
                addCustomSection();
              }}
            >
              <input
                value={newSectionTitle}
                onChange={(e) => setNewSectionTitle(e.target.value)}
                placeholder="New section title"
                aria-label="New section title"
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Add section
              </button>
            </form>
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
                        resumeRef.current = restored;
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
                onClick={() => {
                  const text = selectedProjectText(resume, aiTarget);
                  if (!text) {
                    setAiError("Add a project to this CV before expanding it.");
                    return;
                  }
                  void runAi(() => api.aiExpandProject(text));
                }}
              >
                Expand project
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={aiBusy}
                onClick={() => {
                  const summary = resume.sections.find((s) => s.type === "summary");
                  const text = richTextToPlain(
                    (summary?.content as { text?: string })?.text ?? "",
                  );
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
              <div className="field cover-letter-fields">
                <label htmlFor="cover-role">Role</label>
                <input
                  id="cover-role"
                  value={coverRole}
                  onChange={(e) => setCoverRole(e.target.value)}
                  placeholder="e.g. Graduate software engineer"
                />
              </div>
              <div className="field cover-letter-fields">
                <label htmlFor="cover-jd">Job description</label>
                <textarea
                  id="cover-jd"
                  value={coverJd}
                  onChange={(e) => setCoverJd(e.target.value)}
                  rows={5}
                  placeholder="Paste the job description"
                />
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={aiBusy}
                onClick={() => {
                  const role = coverRole.trim();
                  const jobDescription = coverJd.trim();
                  if (!role) {
                    setAiError("Enter a role before drafting a cover letter.");
                    return;
                  }
                  void runAi(() => api.aiCoverLetter(jobDescription, role));
                }}
              >
                Cover letter
              </button>
            </div>
            {aiError ? <p className="hint" style={{ color: "var(--danger)" }}>{aiError}</p> : null}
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
