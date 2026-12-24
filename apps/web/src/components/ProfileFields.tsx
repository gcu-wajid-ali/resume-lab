import type { Profile } from "@resume-lab/shared";

function newId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

export function IdentityFields({
  identity,
  onChange,
}: {
  identity: Profile["identity"];
  onChange: (i: Profile["identity"]) => void;
}) {
  return (
    <>
      <div className="field">
        <label>Full name</label>
        <input
          value={identity.fullName}
          onChange={(e) => onChange({ ...identity, fullName: e.target.value })}
        />
      </div>
      <div className="field">
        <label>Email</label>
        <input
          type="email"
          value={identity.email}
          onChange={(e) => onChange({ ...identity, email: e.target.value })}
        />
      </div>
      <div className="grid-2">
        <div className="field">
          <label>Phone</label>
          <input
            value={identity.phone ?? ""}
            onChange={(e) => onChange({ ...identity, phone: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Location</label>
          <input
            value={identity.location ?? ""}
            onChange={(e) => onChange({ ...identity, location: e.target.value })}
          />
        </div>
      </div>
      <div className="grid-2">
        <div className="field">
          <label>LinkedIn</label>
          <input
            value={identity.linkedIn ?? ""}
            onChange={(e) => onChange({ ...identity, linkedIn: e.target.value })}
          />
        </div>
        <div className="field">
          <label>Portfolio / GitHub</label>
          <input
            value={identity.portfolio ?? ""}
            onChange={(e) => onChange({ ...identity, portfolio: e.target.value })}
          />
        </div>
      </div>
      <div className="field">
        <label>Headline</label>
        <input
          value={identity.headline ?? ""}
          onChange={(e) => onChange({ ...identity, headline: e.target.value })}
          placeholder="e.g. Final-year CS student · full-stack developer"
        />
      </div>
      <div className="field">
        <label>Summary (optional)</label>
        <textarea
          value={identity.summary ?? ""}
          onChange={(e) => onChange({ ...identity, summary: e.target.value })}
        />
      </div>
    </>
  );
}

export function EducationFields({
  items,
  onChange,
}: {
  items: Profile["education"];
  onChange: (e: Profile["education"]) => void;
}) {
  const list =
    items.length > 0
      ? items
      : [{ id: newId(), institution: "", degree: "", highlights: [] as string[] }];

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {list.map((item, idx) => (
        <div key={item.id} className="card" style={{ boxShadow: "none" }}>
          <div className="field">
            <label>Institution</label>
            <input
              value={item.institution}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, institution: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Degree</label>
            <input
              value={item.degree}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, degree: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Field</label>
              <input
                value={item.field ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, field: e.target.value };
                  onChange(next);
                }}
              />
            </div>
            <div className="field">
              <label>Grade</label>
              <input
                value={item.grade ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, grade: e.target.value };
                  onChange(next);
                }}
              />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Start year</label>
              <input
                value={item.startYear ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, startYear: e.target.value };
                  onChange(next);
                }}
              />
            </div>
            <div className="field">
              <label>End year</label>
              <input
                value={item.endYear ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, endYear: e.target.value };
                  onChange(next);
                }}
              />
            </div>
          </div>
          <div className="field">
            <label>Modules / highlights (comma-separated)</label>
            <input
              value={(item.highlights ?? []).join(", ")}
              onChange={(e) => {
                const next = [...list];
                next[idx] = {
                  ...item,
                  highlights: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                };
                onChange(next);
              }}
            />
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() =>
          onChange([
            ...list,
            { id: newId(), institution: "", degree: "", highlights: [] },
          ])
        }
      >
        Add education
      </button>
    </div>
  );
}

export function SkillsFields({
  groups,
  onChange,
}: {
  groups: Profile["skills"];
  onChange: (s: Profile["skills"]) => void;
}) {
  const g = groups[0] ?? { id: newId(), category: "Core", items: [] as string[] };
  const items = groups.flatMap((group) => group.items);
  return (
    <div className="field">
      <label>Skills (comma-separated)</label>
      <textarea
        value={items.join(", ")}
        onChange={(e) =>
          onChange([
            {
              ...g,
              items: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            },
          ])
        }
      />
    </div>
  );
}

export function ProjectFields({
  items,
  onChange,
}: {
  items: Profile["projects"];
  onChange: (p: Profile["projects"]) => void;
}) {
  const list = items.length > 0 ? items : [{ id: newId(), name: "", bullets: [] as string[] }];
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {list.map((item, idx) => (
        <div key={item.id} className="card" style={{ boxShadow: "none" }}>
          <div className="field">
            <label>Project name</label>
            <input
              value={item.name}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, name: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Role (optional)</label>
            <input
              value={item.role ?? ""}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, role: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>URL (optional)</label>
            <input
              value={item.url ?? ""}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, url: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Start date</label>
              <input
                value={item.startDate ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, startDate: e.target.value };
                  onChange(next);
                }}
              />
            </div>
            <div className="field">
              <label>End date</label>
              <input
                value={item.endDate ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, endDate: e.target.value };
                  onChange(next);
                }}
              />
            </div>
          </div>
          <div className="field">
            <label>Description (optional)</label>
            <textarea
              value={item.description ?? ""}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, description: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Bullets (one per line)</label>
            <textarea
              value={(item.bullets ?? []).join("\n")}
              onChange={(e) => {
                const next = [...list];
                next[idx] = {
                  ...item,
                  bullets: e.target.value
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                };
                onChange(next);
              }}
            />
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => onChange([...list, { id: newId(), name: "", bullets: [] }])}
      >
        Add project
      </button>
    </div>
  );
}

export function ExperienceFields({
  items,
  onChange,
}: {
  items: Profile["experience"];
  onChange: (e: Profile["experience"]) => void;
}) {
  const list =
    items.length > 0
      ? items
      : [{ id: newId(), organisation: "", role: "", bullets: [] as string[] }];
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {list.map((item, idx) => (
        <div key={item.id} className="card" style={{ boxShadow: "none" }}>
          <div className="field">
            <label>Organisation</label>
            <input
              value={item.organisation}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, organisation: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Role</label>
            <input
              value={item.role}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, role: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Location (optional)</label>
            <input
              value={item.location ?? ""}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, location: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label>Start date</label>
              <input
                value={item.startDate ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, startDate: e.target.value };
                  onChange(next);
                }}
              />
            </div>
            <div className="field">
              <label>End date</label>
              <input
                value={item.endDate ?? ""}
                onChange={(e) => {
                  const next = [...list];
                  next[idx] = { ...item, endDate: e.target.value };
                  onChange(next);
                }}
              />
            </div>
          </div>
          <div className="field">
            <label>Bullets (one per line)</label>
            <textarea
              value={(item.bullets ?? []).join("\n")}
              onChange={(e) => {
                const next = [...list];
                next[idx] = {
                  ...item,
                  bullets: e.target.value
                    .split("\n")
                    .map((s) => s.trim())
                    .filter(Boolean),
                };
                onChange(next);
              }}
            />
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() =>
          onChange([...list, { id: newId(), organisation: "", role: "", bullets: [] }])
        }
      >
        Add experience
      </button>
    </div>
  );
}

export function ExtrasFields({
  items,
  onChange,
}: {
  items: Profile["extras"];
  onChange: (e: Profile["extras"]) => void;
}) {
  const list = items.length > 0 ? items : [{ id: newId(), kind: "Award", title: "" }];
  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      {list.map((item, idx) => (
        <div key={item.id} className="grid-2">
          <div className="field">
            <label>Kind</label>
            <input
              value={item.kind}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, kind: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Title</label>
            <input
              value={item.title}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, title: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Detail (optional)</label>
            <input
              value={item.detail ?? ""}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, detail: e.target.value };
                onChange(next);
              }}
            />
          </div>
          <div className="field">
            <label>Year (optional)</label>
            <input
              value={item.year ?? ""}
              onChange={(e) => {
                const next = [...list];
                next[idx] = { ...item, year: e.target.value };
                onChange(next);
              }}
            />
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-ghost"
        onClick={() => onChange([...list, { id: newId(), kind: "Award", title: "" }])}
      >
        Add extra
      </button>
    </div>
  );
}

export function FullProfileEditor({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
}) {
  return (
    <div style={{ display: "grid", gap: "1.5rem" }}>
      <section>
        <h2 className="page-title" style={{ fontSize: "1.25rem" }}>
          Identity
        </h2>
        <IdentityFields
          identity={profile.identity}
          onChange={(identity) => onChange({ ...profile, identity })}
        />
      </section>
      <section>
        <h2 className="page-title" style={{ fontSize: "1.25rem" }}>
          Education
        </h2>
        <EducationFields
          items={profile.education}
          onChange={(education) => onChange({ ...profile, education })}
        />
      </section>
      <section>
        <h2 className="page-title" style={{ fontSize: "1.25rem" }}>
          Skills
        </h2>
        <SkillsFields
          groups={profile.skills}
          onChange={(skills) => onChange({ ...profile, skills })}
        />
      </section>
      <section>
        <h2 className="page-title" style={{ fontSize: "1.25rem" }}>
          Projects
        </h2>
        <ProjectFields
          items={profile.projects}
          onChange={(projects) => onChange({ ...profile, projects })}
        />
      </section>
      <section>
        <h2 className="page-title" style={{ fontSize: "1.25rem" }}>
          Experience
        </h2>
        <ExperienceFields
          items={profile.experience}
          onChange={(experience) => onChange({ ...profile, experience })}
        />
      </section>
      <section>
        <h2 className="page-title" style={{ fontSize: "1.25rem" }}>
          Extras
        </h2>
        <ExtrasFields
          items={profile.extras}
          onChange={(extras) => onChange({ ...profile, extras })}
        />
      </section>
    </div>
  );
}
