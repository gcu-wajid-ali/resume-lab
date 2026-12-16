import type { FocusEvent } from "react";
import type { Resume, ResumeSection, TemplateId } from "@resume-lab/shared";

type Props = {
  resume: Resume;
  editable?: boolean;
  onEdit?: (sectionId: string, field: string, value: string) => void;
};

function orderedSections(resume: Resume): ResumeSection[] {
  return resume.sectionOrder
    .map((id) => resume.sections.find((s) => s.id === id))
    .filter((s): s is ResumeSection => !!s && s.visible);
}

export function ResumePreview({ resume, editable, onEdit }: Props) {
  const tpl = resume.templateId as TemplateId;
  const sections = orderedSections(resume);
  const header = sections.find((s) => s.type === "header");
  const rest = sections.filter((s) => s.type !== "header");

  const headerContent = (header?.content ?? {}) as Record<string, string>;

  const editProps = (sectionId: string, field: string) =>
    editable
      ? {
          className: "editable",
          contentEditable: true,
          suppressContentEditableWarning: true,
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
    return (c.items ?? []).map((item, i) => (
      <div key={i} className={tpl === "timeline" ? "tl-item" : ""}>
        <strong>
          {item.role || item.name || item.degree} —{" "}
          {item.organisation || item.institution || ""}
        </strong>
        {(item.startDate || item.endDate) && (
          <div className="hint">
            {[item.startDate, item.endDate].filter(Boolean).join(" – ")}
          </div>
        )}
        <ul>
          {(item.bullets ?? item.highlights ?? []).map((b, j) => (
            <li key={j} {...editProps(section.id, `bullet:${i}:${j}`)}>
              {b}
            </li>
          ))}
        </ul>
      </div>
    ));
  };

  const mainBody = (
    <>
      {rest.map((section) => {
        if (section.type === "summary") {
          const text = (section.content as { text?: string }).text ?? "";
          return (
            <section key={section.id}>
              <h2>{section.title}</h2>
              <p {...editProps(section.id, "summaryText")}>{text}</p>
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
              <p {...editProps(section.id, "skillsText")}>{flat.join(" · ")}</p>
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
        return null;
      })}
    </>
  );

  const skillsSection = rest.find((s) => s.type === "skills");
  const sidebarSkills =
    (skillsSection?.content as { flat?: string[] })?.flat?.join(", ") ?? "";

  return (
    <div className={`preview-pane template-${tpl}`}>
      <header>
        <h1 {...editProps(header?.id ?? "", "fullName")}>
          {headerContent.fullName || "Your name"}
        </h1>
        <p className="hint" {...editProps(header?.id ?? "", "contact")}>
          {[headerContent.email, headerContent.phone, headerContent.location]
            .filter(Boolean)
            .join(" · ")}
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
      ) : (
        mainBody
      )}
    </div>
  );
}