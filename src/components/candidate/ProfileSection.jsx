import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api.js";

/* ---------- styles (reuse the app's existing neo-brutal tokens) ---------- */
const fieldClass =
  "w-full border-2 border-ink bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-blue/30";
const labelClass = "text-xs font-semibold uppercase tracking-wide text-ink-light";
const smallButton =
  "border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream disabled:cursor-not-allowed disabled:opacity-40";
const subCard = "space-y-3 border-2 border-ink bg-cream p-4";

/* ---------- constants & helpers ---------- */
const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_SKILLS = 20;
const RESUME_MIME = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

let counter = 0;
const uid = () => `${Date.now()}-${counter++}`;
const emptyJob = () => ({ id: uid(), title: "", company: "", period: "", description: "" });
const emptySchool = () => ({ id: uid(), degree: "", school: "", year: "" });

const emptyProfile = {
  fullName: "",
  headline: "",
  location: "",
  about: "",
  skills: [],
  experience: [],
  education: [],
  links: { linkedin: "", github: "", portfolio: "" },
  resume: null, // { name, url, uploadedAt }
};

// Make sure whatever the server returns has every field and a stable key per list item.
// Copy of a row without its local-only id.
function withoutId(row) {
  const copy = { ...row };
  delete copy.id;
  return copy;
}

function normalize(data) {
  const d = data || {};
  return {
    ...emptyProfile,
    ...d,
    skills: d.skills || [],
    experience: (d.experience || []).map((x) => ({ ...emptyJob(), ...x, id: x.id || uid() })),
    education: (d.education || []).map((x) => ({ ...emptySchool(), ...x, id: x.id || uid() })),
    links: { ...emptyProfile.links, ...(d.links || {}) },
    resume: d.resume || null,
  };
}

function initials(name) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function formatSize(bytes) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
}

// Each item is one thing a recruiter looks for. Percentage = items done / total.
function completeness(p) {
  const checks = [
    { label: "Full name", done: !!p.fullName.trim() },
    { label: "Headline", done: !!p.headline.trim() },
    { label: "Location", done: !!p.location.trim() },
    { label: "About", done: p.about.trim().length >= 40 },
    { label: "At least 3 skills", done: p.skills.length >= 3 },
    { label: "Work experience", done: p.experience.some((x) => x.title.trim() && x.company.trim()) },
    { label: "Education", done: p.education.some((x) => x.degree.trim() && x.school.trim()) },
    { label: "A profile link", done: Object.values(p.links).some((v) => v.trim()) },
    { label: "Resume", done: !!p.resume },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  return { checks, percent: Math.round((doneCount / checks.length) * 100) };
}

/* ---------- small building blocks ---------- */
function Field({ label, children }) {
  return (
    <label className="block space-y-1.5">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

function Section({ title, hint, action, children }) {
  return (
    <section className="space-y-3 border-t-[3px] border-ink pt-5">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-display text-lg uppercase tracking-tight text-ink">{title}</h2>
          {hint && <p className="text-xs text-ink-light">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/* ---------- main component ---------- */
export default function ProfileSection() {
  const [profile, setProfile] = useState(emptyProfile);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState("");

  const [skillDraft, setSkillDraft] = useState("");

  const [uploading, setUploading] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Load any existing profile.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api("/candidates/me/profile");
        if (!cancelled) setProfile(normalize(data?.profile));
      } catch {
        // No profile yet (or not reachable): start with an empty form.
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { checks, percent } = useMemo(() => completeness(profile), [profile]);
  const missing = checks.filter((c) => !c.done);

  const update = (patch) => {
    setSaveMessage("");
    setProfile((p) => ({ ...p, ...patch }));
  };
  const updateLink = (key, value) => update({ links: { ...profile.links, [key]: value } });

  /* skills */
  function addSkills(raw) {
    const incoming = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!incoming.length) return;
    const existing = new Set(profile.skills.map((s) => s.toLowerCase()));
    const next = [...profile.skills];
    for (const s of incoming) {
      if (next.length >= MAX_SKILLS) break;
      if (!existing.has(s.toLowerCase())) {
        existing.add(s.toLowerCase());
        next.push(s);
      }
    }
    update({ skills: next });
    setSkillDraft("");
  }

  function handleSkillKeyDown(e) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkills(skillDraft);
    } else if (e.key === "Backspace" && !skillDraft && profile.skills.length) {
      update({ skills: profile.skills.slice(0, -1) });
    }
  }

  /* experience & education */
  const updateItem = (key, id, patch) =>
    update({ [key]: profile[key].map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const removeItem = (key, id) => update({ [key]: profile[key].filter((x) => x.id !== id) });

  /* resume */
  async function uploadResume(file) {
    if (!file) return;
    setResumeError("");

    const typeOk = RESUME_MIME.includes(file.type) || /\.(pdf|docx?)$/i.test(file.name);
    if (!typeOk) {
      setResumeError("Upload a PDF, DOC or DOCX file.");
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setResumeError(`That file is ${formatSize(file.size)}. The limit is 5 MB.`);
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.append("resume", file);
      const { resume } = await api("/candidates/me/resume", { method: "POST", body: form });
      update({
        resume: {
          name: resume?.name ?? file.name,
          url: resume?.url ?? "",
          uploadedAt: resume?.uploadedAt ?? new Date().toISOString(),
        },
      });
    } catch (err) {
      setResumeError(err.message || "Upload failed. Try again.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function removeResume() {
    setResumeError("");
    setUploading(true);
    try {
      await api("/candidates/me/resume", { method: "DELETE" });
      update({ resume: null });
    } catch (err) {
      setResumeError(err.message || "Could not remove the resume.");
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragging(false);
    uploadResume(e.dataTransfer.files?.[0]);
  }

  /* save */
  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError("");
    setSaveMessage("");
    try {
      // Drop empty rows and local-only ids before sending.
      const body = {
        fullName: profile.fullName.trim(),
        headline: profile.headline.trim(),
        location: profile.location.trim(),
        about: profile.about.trim(),
        skills: profile.skills,
        experience: profile.experience
          .filter((x) => x.title.trim() || x.company.trim())
          .map(withoutId),
        education: profile.education
          .filter((x) => x.degree.trim() || x.school.trim())
          .map(withoutId),
        links: profile.links,
      };
      await api("/candidates/me/profile", { method: "PUT", body });
      setSaveMessage("Profile saved. Recruiters whose assessments you join can see it.");
    } catch (err) {
      setSaveError(err.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loadingProfile) {
    return (
      <div className="mx-auto max-w-2xl border-[3px] border-ink bg-cream-light p-8 shadow-hard-lg">
        <p className="text-sm text-ink-light">Loading your profile...</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSave}
      className="mx-auto max-w-2xl space-y-6 border-[3px] border-ink bg-cream-light p-6 shadow-hard-lg sm:p-8"
    >
      {/* Header card: updates live, shows how recruiters will see you */}
      <header className="flex items-center gap-4">
        <div
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center border-[3px] border-ink bg-blue font-display text-xl text-cream"
        >
          {initials(profile.fullName)}
        </div>
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl uppercase tracking-tight text-ink">
            {profile.fullName.trim() || "Your profile"}
          </h1>
          <p className="truncate text-sm text-ink-light">
            {profile.headline.trim() || "Add a headline so recruiters know what you do"}
          </p>
          {profile.location.trim() && <p className="truncate text-xs text-ink-light">{profile.location}</p>}
        </div>
      </header>

      {/* Completeness */}
      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className={labelClass}>Profile strength</span>
          <span className="font-mono text-sm font-bold text-ink">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Profile strength"
          className="h-3 border-2 border-ink bg-cream"
        >
          <div className="h-full bg-blue transition-all" style={{ width: `${percent}%` }} />
        </div>
        {missing.length > 0 && (
          <p className="text-xs text-ink-light">
            Still missing: {missing.map((m) => m.label.toLowerCase()).join(", ")}.
          </p>
        )}
      </div>

      {/* Resume */}
      <Section title="Resume" hint="PDF, DOC or DOCX, up to 5 MB. Recruiters whose assessments you join can open it.">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          onChange={(e) => uploadResume(e.target.files?.[0])}
          tabIndex={-1}
        />

        {profile.resume ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-cream p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{profile.resume.name}</p>
              {profile.resume.uploadedAt && (
                <p className="text-xs text-ink-light">
                  Uploaded {new Date(profile.resume.uploadedAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {profile.resume.url && (
                <a
                  href={profile.resume.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`${smallButton} inline-flex items-center`}
                >
                  View
                </a>
              )}
              <button
                type="button"
                className={smallButton}
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? "Working..." : "Replace"}
              </button>
              <button type="button" className={smallButton} disabled={uploading} onClick={removeResume}>
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`flex w-full flex-col items-center justify-center gap-1 border-2 border-dashed border-ink px-4 py-8 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue/50 disabled:cursor-not-allowed disabled:opacity-60 ${
              dragging ? "bg-blue/10" : "bg-cream hover:bg-cream-light"
            }`}
          >
            <span className="text-sm font-bold text-ink">
              {uploading ? "Uploading..." : "Drop your resume here, or click to choose a file"}
            </span>
            <span className="text-xs text-ink-light">PDF, DOC or DOCX, up to 5 MB</span>
          </button>
        )}

        {resumeError && (
          <p role="alert" className="text-xs font-semibold text-red">
            {resumeError}
          </p>
        )}
      </Section>

      {/* Basics */}
      <Section title="About you">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <input
              className={fieldClass}
              required
              autoComplete="name"
              placeholder="e.g. Priya Sharma"
              value={profile.fullName}
              onChange={(e) => update({ fullName: e.target.value })}
            />
          </Field>
          <Field label="Location">
            <input
              className={fieldClass}
              autoComplete="address-level2"
              placeholder="e.g. Mumbai, India"
              value={profile.location}
              onChange={(e) => update({ location: e.target.value })}
            />
          </Field>
        </div>
        <Field label="Headline">
          <input
            className={fieldClass}
            maxLength={120}
            placeholder="e.g. Full-stack developer, 3 years in React and Node"
            value={profile.headline}
            onChange={(e) => update({ headline: e.target.value })}
          />
        </Field>
        <Field label="Summary">
          <textarea
            className={`${fieldClass} min-h-[96px] resize-y`}
            maxLength={600}
            placeholder="Two or three sentences on what you've built and what you're looking for."
            value={profile.about}
            onChange={(e) => update({ about: e.target.value })}
          />
          <span className="block text-right text-xs text-ink-light">{profile.about.length}/600</span>
        </Field>
      </Section>

      {/* Skills */}
      <Section title="Skills" hint={`Press Enter or comma to add. Up to ${MAX_SKILLS}.`}>
        {profile.skills.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {profile.skills.map((skill) => (
              <li
                key={skill}
                className="inline-flex items-center gap-1.5 border-2 border-ink bg-cream px-2.5 py-1 text-xs font-semibold text-ink"
              >
                {skill}
                <button
                  type="button"
                  aria-label={`Remove ${skill}`}
                  className="text-ink-light hover:text-red"
                  onClick={() => update({ skills: profile.skills.filter((s) => s !== skill) })}
                >
                  &times;
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          className={fieldClass}
          placeholder={profile.skills.length >= MAX_SKILLS ? "Skill limit reached" : "e.g. React, SQL, System design"}
          disabled={profile.skills.length >= MAX_SKILLS}
          value={skillDraft}
          onChange={(e) => setSkillDraft(e.target.value)}
          onKeyDown={handleSkillKeyDown}
          onBlur={() => addSkills(skillDraft)}
        />
      </Section>

      {/* Experience */}
      <Section
        title="Experience"
        action={
          <button type="button" className={smallButton} onClick={() => update({ experience: [...profile.experience, emptyJob()] })}>
            Add role
          </button>
        }
      >
        {profile.experience.length === 0 && (
          <p className="text-sm text-ink-light">No roles yet. Add your most recent job or internship first.</p>
        )}
        {profile.experience.map((job) => (
          <div key={job.id} className={subCard}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Job title">
                <input
                  className={fieldClass}
                  placeholder="e.g. Software engineer"
                  value={job.title}
                  onChange={(e) => updateItem("experience", job.id, { title: e.target.value })}
                />
              </Field>
              <Field label="Company">
                <input
                  className={fieldClass}
                  placeholder="e.g. Acme Corp"
                  value={job.company}
                  onChange={(e) => updateItem("experience", job.id, { company: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Dates">
              <input
                className={fieldClass}
                placeholder="e.g. Jun 2022 to Present"
                value={job.period}
                onChange={(e) => updateItem("experience", job.id, { period: e.target.value })}
              />
            </Field>
            <Field label="What you did">
              <textarea
                className={`${fieldClass} min-h-[72px] resize-y`}
                maxLength={500}
                placeholder="One or two lines on your impact."
                value={job.description}
                onChange={(e) => updateItem("experience", job.id, { description: e.target.value })}
              />
            </Field>
            <button type="button" className={smallButton} onClick={() => removeItem("experience", job.id)}>
              Remove role
            </button>
          </div>
        ))}
      </Section>

      {/* Education */}
      <Section
        title="Education"
        action={
          <button type="button" className={smallButton} onClick={() => update({ education: [...profile.education, emptySchool()] })}>
            Add school
          </button>
        }
      >
        {profile.education.length === 0 && <p className="text-sm text-ink-light">No education added yet.</p>}
        {profile.education.map((ed) => (
          <div key={ed.id} className={subCard}>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_6rem]">
              <Field label="Degree">
                <input
                  className={fieldClass}
                  placeholder="e.g. B.Tech, Computer Science"
                  value={ed.degree}
                  onChange={(e) => updateItem("education", ed.id, { degree: e.target.value })}
                />
              </Field>
              <Field label="School">
                <input
                  className={fieldClass}
                  placeholder="e.g. University of Mumbai"
                  value={ed.school}
                  onChange={(e) => updateItem("education", ed.id, { school: e.target.value })}
                />
              </Field>
              <Field label="Year">
                <input
                  className={fieldClass}
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="2024"
                  value={ed.year}
                  onChange={(e) => updateItem("education", ed.id, { year: e.target.value.replace(/\D/g, "") })}
                />
              </Field>
            </div>
            <button type="button" className={smallButton} onClick={() => removeItem("education", ed.id)}>
              Remove school
            </button>
          </div>
        ))}
      </Section>

      {/* Links */}
      <Section title="Links">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="LinkedIn">
            <input
              className={fieldClass}
              type="url"
              placeholder="https://linkedin.com/in/..."
              value={profile.links.linkedin}
              onChange={(e) => updateLink("linkedin", e.target.value)}
            />
          </Field>
          <Field label="GitHub">
            <input
              className={fieldClass}
              type="url"
              placeholder="https://github.com/..."
              value={profile.links.github}
              onChange={(e) => updateLink("github", e.target.value)}
            />
          </Field>
          <Field label="Portfolio">
            <input
              className={fieldClass}
              type="url"
              placeholder="https://..."
              value={profile.links.portfolio}
              onChange={(e) => updateLink("portfolio", e.target.value)}
            />
          </Field>
        </div>
      </Section>

      {/* Save */}
      <div className="space-y-3 border-t-[3px] border-ink pt-5">
        {saveError && (
          <p role="alert" className="text-xs font-semibold text-red">
            {saveError}
          </p>
        )}
        {saveMessage && (
          <p role="status" className="text-xs font-semibold text-blue">
            {saveMessage}
          </p>
        )}
        <button
          type="submit"
          disabled={saving || uploading}
          className="button-brutal inline-flex w-full items-center justify-center border-[3px] border-ink bg-red px-5 py-3 text-sm font-bold uppercase tracking-wide text-cream hover:bg-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          {saving ? "Saving..." : "Save profile"}
        </button>
      </div>
    </form>
  );
}