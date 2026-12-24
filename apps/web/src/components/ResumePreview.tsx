import type { FocusEvent } from "react";
import type { Resume, ResumeSection, TemplateId } from "@resume-lab/shared";
import { richTextToPlain } from "@resume-lab/shared";
import { RichTextEditor } from "./RichTextEditor";

type Props = {
  resume: Resume;
  editable?: boolean;
  onEdit?: (sectionId: string, field: string, value: string) => void;
  /** Currently selected AI apply target (sectionId + field). */
  selectedTarget?: { sectionId: string; field: string } | null;
  onSelectTarget?: (sectionId: string, field: string, currentText: string) => void;
};

const SPLIT_LEFT = new Set(["summary", "education", "skills", "extras"]);

function orderedSections(resume: Resume): ResumeSection[] {
  return resume.sectionOrder
    .map((id) => resume.sections.find((s) => s.id === id))
    .filter((s): s is ResumeSection => !!s && s.visible);
}

function customBody(section: ResumeSection): string {
  const c = section.content as { body?: string; text?: string };
  return c.body ?? c.text ?? "";
}

export function ResumePreview({
  resume,
  editable,
  onEdit,
  selectedTarget,
  onSelectTarget,
}: Props) {
  const tpl = resume.templateId as TemplateId;
  const sections = orderedSections(resume);
  const header = sections.find((s) => s.type === "header");
  const rest = sections.filter((s) => s.type !== "header");

  const headerContent = (header?.content ?? {}) as Record<string, string>;
  const contactLine =
    headerContent.contact?.trim() ||
    [headerContent.email, headerContent.phone, headerContent.location]
      .filter(Boolean)
      .join(" · ");

  const isSelected = (sectionId: string, field: string) =>
    selectedTarget?.sectionId === sectionId && selectedTarget?.field === field;

  const editProps = (sectionId: string, field: string, currentText: string) =>
    editable
      ? {
          className: `editable${isSelected(sectionId, field) ? " editable-selected" : ""}`,
          contentEditable: true,
          suppressContentEditableWarning: true,
          onFocus: () => onSelectTarget?.(sectionId, field, currentText),
          onClick: () => onSelectTarget?.(sectionId, field, currentText),
          onBlur: (e: FocusEvent<HTMLElement>) =>
            onEdit?.(sectionId, field, e.currentTarget.innerText),
        }
      : {};

  const renderBullets = (section: ResumeSection) => {
    const c = section.content as {
      items?: Array<{
        organisation?: string;
        role?: string;
        name?: string;
        degree?: string;
        institution?: string;
        bullets?: string[];
        highlights?: string[];
        startDate?: string;
        endDate?: string;
      }>;
    };
    return (c.items ?? []).map((item, i) => {
      const heading = (
        <strong>
          {item.name || item.role || item.degree} —{" "}
          {item.name
            ? item.role || ""
            : item.organisation || item.institution || ""}
        </strong>
      );
      const dates = (item.startDate || item.endDate) && (
        <div className="hint">
          {[item.startDate, item.endDate].filter(Boolean).join(" – ")}
        </div>
      );
      return (
        <div
          key={i}
          className={
            tpl === "timeline" ? "tl-item" : tpl === "ledger" ? "ledger-item" : ""
          }
        >
          {tpl === "ledger" ? (
            <div className="ledger-head">
              {heading}
              {dates}
            </div>
          ) : (
            <>
              {heading}
              {dates}
            </>
          )}
          <ul>
            {(item.bullets ?? item.highlights ?? []).map((b, j) => (
              <li key={j}>
                <RichTextEditor
                  value={b}
                  editable={editable}
                  lists={false}
                  selected={isSelected(section.id, `bullet:${i}:${j}`)}
                  onFocus={(text) =>
                    onSelectTarget?.(section.id, `bullet:${i}:${j}`, richTextToPlain(text) || text)
                  }
                  onChange={(html) => onEdit?.(section.id, `bullet:${i}:${j}`, html)}
                />
              </li>
            ))}
          </ul>
        </div>
      );
    });
  };

  const renderSections = (list: ResumeSection[]) => (
    <>
      {list.map((section) => {
        if (section.type === "summary") {
          const text = (section.content as { text?: string }).text ?? "";
          return (
            <section key={section.id} className="cv-summary">
              <h2>{section.title}</h2>
              <RichTextEditor
                value={text}
                editable={editable}
                lists
                className="cv-summary-body"
                selected={isSelected(section.id, "summaryText")}
                placeholder="Write a short profile"
                onFocus={(current) =>
                  onSelectTarget?.(section.id, "summaryText", richTextToPlain(current) || current)
                }
                onChange={(html) => onEdit?.(section.id, "summaryText", html)}
              />
            </section>
          );
        }
        if (section.type === "skills") {
          const flat =
            (section.content as { flat?: string[] }).flat ??
            [];
          return (
            <section key={section.id}>
              <h2>{section.title}</h2>
              <p {...editProps(section.id, "skillsText", flat.join(" · "))}>
                {tpl === "pills"
                  ? flat.map((skill, i) => (
                      <span key={`${skill}-${i}`}>
                        {i > 0 ? <span className="skill-join"> · </span> : null}
                        <span className="skill-pill">{skill}</span>
                      </span>
                    ))
                  : flat.join(" · ")}
              </p>
            </section>
          );
        }
        if (
          section.type === "experience" ||
          section.type === "projects" ||
          section.type === "education"
        ) {
          return (
            <section key={section.id}>
              <h2>{section.title}</h2>
              {renderBullets(section)}
            </section>
          );
        }
        if (section.type === "extras") {
          const items = (section.content as { items?: Array<{ title: string; detail?: string }> })
            .items ?? [];
          return (
            <section key={section.id}>
              <h2>{section.title}</h2>
              <ul>
                {items.map((it, i) => (
                  <li key={i}>
                    <strong>{it.title}</strong>
                    {it.detail ? ` — ${it.detail}` : ""}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        if (section.type === "custom") {
          const body = customBody(section);
          return (
            <section key={section.id} className="cv-custom">
              <h2>{section.title}</h2>
              <RichTextEditor
                value={body}
                editable={editable}
                lists
                selected={isSelected(section.id, "customBody")}
                placeholder="Add details for this section"
                onFocus={(current) =>
                  onSelectTarget?.(section.id, "customBody", richTextToPlain(current) || current)
                }
                onChange={(html) => onEdit?.(section.id, "customBody", html)}
              />
            </section>
          );
        }
        return null;
      })}
    </>
  );

  const mainBody = renderSections(rest);

  const skillsSection = rest.find((s) => s.type === "skills");
  const sidebarSkills =
    (skillsSection?.content as { flat?: string[] })?.flat?.join(", ") ?? "";

  const splitLeft = rest.filter((s) => SPLIT_LEFT.has(s.type));
  const splitRight = rest.filter((s) => !SPLIT_LEFT.has(s.type));

  return (
    <div className={`preview-pane template-${tpl}`}>
      <header>
        <h1
          {...editProps(
            header?.id ?? "",
            "fullName",
            headerContent.fullName || "Your name",
          )}
        >
          {headerContent.fullName || "Your name"}
        </h1>
        {headerContent.headline ? (
          <p
            className="hint"
            {...editProps(header?.id ?? "", "headline", headerContent.headline)}
          >
            {headerContent.headline}
          </p>
        ) : null}
        <p
          className="hint"
          {...editProps(header?.id ?? "", "contact", contactLine)}
        >
          {contactLine}
        </p>
      </header>

      {tpl === "sidebar" ? (
        <div className="template-sidebar">
          <div className="sidebar-col">
            <h3>Contact & skills</h3>
            <p>{headerContent.email}</p>
            <p>{sidebarSkills}</p>
          </div>
          <div>{mainBody}</div>
        </div>
      ) : tpl === "split" ? (
        <div className="template-split-grid">
          <div className="split-col">{renderSections(splitLeft)}</div>
          <div className="split-col">{renderSections(splitRight)}</div>
        </div>
      ) : (
        mainBody
      )}
    </div>
  );
}
