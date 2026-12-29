import { useEffect, useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router-dom";
import { api } from "../../api.js";

// Wraps every /recruiter/* page except login: checks the session once, sends
// logged-out (or wrong-role) visitors to the login page, and hands `user` and
// `onLogout` to the child pages through useOutletContext().
export default function RecruiterLayout() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    api("/auth/me")
      .then((data) => data.user.role === "recruiter" && setUser(data.user))
      .catch((err) => {
        // 401 = not logged in (go to login). Anything else is the server/network being down.
        if (err.status !== 401) setServerError("Can't reach the server. Check your connection and refresh.");
      })
      .finally(() => setChecking(false));
  }, []);

  async function onLogout() {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    navigate("/recruiter/auth");
  }

  if (checking) {
    return <p className="p-8 text-sm text-ink-light">Loading...</p>;
  }
  if (serverError) return <p className="p-8 text-sm font-semibold text-red">{serverError}</p>;
  if (!user) return <Navigate to="/recruiter/auth" replace />;

  if (["pending", "rejected"].includes(user.recruiterStatus)) {
    return (
      <div className="mx-auto max-w-sm space-y-4 p-8 text-sm text-ink">
        <p>
          {user.recruiterStatus === "pending"
            ? "Your account is waiting for admin approval."
            : "Your recruiter access has not been approved."}
        </p>
        <div className="flex gap-4">
          <button type="button" className="underline" onClick={() => window.location.reload()}>Check again</button>
          <button type="button" className="underline" onClick={onLogout}>Log out</button>
        </div>
      </div>
    );
  }

  return <Outlet context={{ user, onLogout }} />;
}
