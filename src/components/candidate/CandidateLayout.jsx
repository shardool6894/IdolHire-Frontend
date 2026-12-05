import { useEffect, useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { api, OTHER_TAB_EVENT, releaseTab } from "../../api.js";

// Wraps every /candidate/* page except login: checks the session once, sends
// logged-out (or wrong-role) visitors to the login page, and draws the shared
// header (logo, email, log out). Child pages get `user` via useOutletContext().
export default function CandidateLayout() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [serverError, setServerError] = useState("");
  const [otherTab, setOtherTab] = useState(false);

  useEffect(() => {
    api("/auth/me")
      .then((data) => data.user.role === "candidate" && setUser(data.user))
      .catch((err) => {
        // 401 = not logged in (go to login). Anything else is the server/network being down.
        if (err.status !== 401) setServerError("Can't reach the server. Check your connection and refresh.");
      })
      .finally(() => setChecking(false));
  }, []);

  // One tab at a time: the server answers 423 to any other tab that shares this login.
  useEffect(() => {
    const block = () => setOtherTab(true);
    window.addEventListener(OTHER_TAB_EVENT, block);
    window.addEventListener("pagehide", releaseTab);
    return () => {
      window.removeEventListener(OTHER_TAB_EVENT, block);
      window.removeEventListener("pagehide", releaseTab);
    };
  }, []);

  async function onLogout() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    navigate("/candidate/auth");
  }

  if (checking) {
    return <p className="p-8 text-sm text-ink-light">Loading...</p>;
  }
  if (otherTab) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <h1 className="font-display text-xl uppercase text-ink">Open in another tab</h1>
        <p className="mt-3 text-sm text-ink-light">
          This account is already being used in another tab or window. Only one is allowed at a time, so finish or
          close it there first. If you closed it just now, wait a moment and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="button-brutal mt-5 border-2 border-ink bg-cream-light px-4 py-2 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
        >
          Try again
        </button>
      </div>
    );
  }
  if (serverError) return <p className="p-8 text-sm font-semibold text-red">{serverError}</p>;
  if (!user) return <Navigate to="/candidate/auth" replace />;

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">
        <div className="flex items-center justify-between border-b-2 border-ink px-1 py-4 sm:px-0">
          <div className="flex items-baseline gap-3">
            <button type="button" onClick={() => navigate("/")} className="transition-opacity hover:opacity-70">
              <span className="flex items-center gap-2 font-display text-base uppercase tracking-tight text-ink">
                <span className="inline-block h-2.5 w-2.5 shrink-0 border-2 border-ink bg-red" />
                idolHire
              </span>
            </button>
            <span className="hidden font-mono text-xs uppercase tracking-widest text-ink-light sm:inline">
              Candidate
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[14rem] truncate font-mono text-xs text-ink-light sm:inline">
              {user.email}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="button-brutal border-2 border-ink bg-cream-light px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-ink hover:bg-ink hover:text-cream"
            >
              Log out
            </button>
          </div>
        </div>
        <Outlet context={{ user }} />
      </div>
    </div>
  );
}
