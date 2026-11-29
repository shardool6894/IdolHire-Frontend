import { useEffect, useRef, useState } from "react";
import { api } from "../../api.js";
import MessageThread from "../MessageThread.jsx";

// Slide-over opened from the candidate search. Two tabs: the candidate's whole profile, and the
// conversation where the recruiter can send a meeting code.
const LINK_LABELS = { linkedin: "LinkedIn", github: "GitHub", portfolio: "Portfolio" };

const isHttpUrl = (v) => /^https?:\/\//i.test(v || "");

function initials(name) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function Block({ title, children }) {
  return (
    <section className="space-y-2 border-t-[3px] border-ink pt-4">
      <h3 className="font-display text-base uppercase tracking-tight text-ink">{title}</h3>
      {children}
    </section>
  );
}

function ProfileView({ profile, hasProfile }) {
  const links = Object.entries(profile.links || {}).filter(([, v]) => isHttpUrl(v));
  const empty =
    !profile.about &&
    !profile.skills.length &&
    !profile.experience.length &&
    !profile.education.length &&
    !links.length &&
    !profile.resume;

  return (
    <div className="space-y-5">
      {!hasProfile && (
        <p className="border-2 border-ink bg-cream p-3 text-sm text-ink-light">
          This candidate hasn’t filled in their profile yet.
        </p>
      )}
      {hasProfile && empty && <p className="text-sm text-ink-light">Nothing added to this profile yet.</p>}

      {profile.resume && (
        <Block title="Resume">
          <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-cream p-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{profile.resume.name}</p>
              {profile.resume.uploadedAt && (
                <p className="text-xs text-ink-light">Uploaded {new Date(profile.resume.uploadedAt).toLocaleDateString()}</p>
              )}
            </div>
            <a
              href={profile.resume.url}
              target="_blank"
              rel="noopener noreferrer"
              className="border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
            >
              Open resume
            </a>
          </div>
        </Block>
      )}

      {profile.about && (
        <Block title="Summary">
          <p className="whitespace-pre-wrap break-words text-sm text-ink">{profile.about}</p>
        </Block>
      )}

      {profile.skills.length > 0 && (
        <Block title="Skills">
          <ul className="flex flex-wrap gap-2">
            {profile.skills.map((s) => (
              <li key={s} className="border-2 border-ink bg-cream px-2.5 py-1 text-xs font-semibold text-ink">
                {s}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {profile.experience.length > 0 && (
        <Block title="Experience">
          <ul className="space-y-3">
            {profile.experience.map((job, i) => (
              <li key={i} className="space-y-0.5 border-2 border-ink bg-cream p-3">
                <p className="text-sm font-bold text-ink">{job.title}</p>
                <p className="text-sm text-ink">{job.company}</p>
                {job.period && <p className="font-mono text-xs text-ink-light">{job.period}</p>}
                {job.description && <p className="whitespace-pre-wrap break-words pt-1 text-sm text-ink">{job.description}</p>}
              </li>
            ))}
          </ul>
        </Block>
      )}

      {profile.education.length > 0 && (
        <Block title="Education">
          <ul className="space-y-3">
            {profile.education.map((ed, i) => (
              <li key={i} className="border-2 border-ink bg-cream p-3">
                <p className="text-sm font-bold text-ink">{ed.degree}</p>
                <p className="text-sm text-ink">
                  {ed.school}
                  {ed.year && <span className="font-mono text-xs text-ink-light"> &middot; {ed.year}</span>}
                </p>
              </li>
            ))}
          </ul>
        </Block>
      )}

      {links.length > 0 && (
        <Block title="Links">
          <ul className="flex flex-wrap gap-3">
            {links.map(([key, url]) => (
              <li key={key}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
                >
                  {LINK_LABELS[key] || key}
                </a>
              </li>
            ))}
          </ul>
        </Block>
      )}
    </div>
  );
}

const tabClass = (on) =>
  `border-[3px] border-ink px-5 py-2 text-xs font-bold uppercase tracking-wide ${
    on ? "bg-ink text-cream" : "bg-cream-light text-ink hover:bg-cream-dark"
  }`;

export default function CandidateProfileModal({ candidateId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("profile");
  const closeRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    setTab("profile");
    api(`/talent/${candidateId}`)
      .then((d) => !cancelled && setData(d))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [candidateId]);

  // Escape closes, the page behind doesn't scroll, and focus starts on the close button.
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCloseRef.current();
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, []);

  const name = data?.profile.fullName || data?.candidate.name || "Candidate";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${name} profile`}
        className="h-full w-full max-w-2xl space-y-6 overflow-y-auto border-l-[3px] border-ink bg-cream-light p-6 shadow-hard-lg sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 shrink-0 items-center justify-center border-[3px] border-ink bg-blue font-display text-xl text-cream"
            >
              {initials(name)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-2xl uppercase tracking-tight text-ink">{data ? name : "Loading..."}</h2>
              {data?.profile.headline && <p className="truncate text-sm text-ink-light">{data.profile.headline}</p>}
              {data?.profile.location && <p className="truncate text-xs text-ink-light">{data.profile.location}</p>}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="button-brutal shrink-0 border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
          >
            Close
          </button>
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red">
            {error}
          </p>
        )}

        {data && (
          <>
            <div role="tablist" className="flex gap-3">
              <button type="button" role="tab" aria-selected={tab === "profile"} className={tabClass(tab === "profile")} onClick={() => setTab("profile")}>
                Profile
              </button>
              <button type="button" role="tab" aria-selected={tab === "messages"} className={tabClass(tab === "messages")} onClick={() => setTab("messages")}>
                Message
              </button>
            </div>

            {tab === "profile" ? (
              <ProfileView profile={data.profile} hasProfile={data.hasProfile} />
            ) : (
              <MessageThread
                path={`/talent/${candidateId}/messages`}
                viewer="recruiter"
                canAttachCode
                emptyText={`No messages yet. Send ${name.split(" ")[0]} the meeting code for the interview.`}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}