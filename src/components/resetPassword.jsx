import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import Logo from "./Logo.jsx";

const inputClass =
  "w-full border border-line bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-ink/20";

// Landing page for the link in the password-reset email: /reset-password?token=...
export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }
    setLoading(true);
    try {
      await api("/auth/reset-password", { method: "POST", body: { token, password } });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
        <div className="flex items-center border-b border-line px-4 py-4 sm:px-8">
          <button type="button" onClick={() => navigate("/")} className="transition-opacity hover:opacity-70">
            <Logo className="text-base" />
          </button>
        </div>

        <div className="mt-8 mx-auto max-w-sm space-y-5 border border-line bg-cream-light p-6 shadow-hard">
          <h2 className="font-display text-lg text-ink">Set a new password</h2>

          {done ? (
            <>
              <div className="border border-line bg-blue/10 px-4 py-3 text-sm text-ink">
                Password updated. You've been signed out everywhere; log in with your new password.
              </div>
              <div className="flex gap-4 text-sm">
                <Link to="/candidate/auth" className="text-ink underline hover:text-ink">Candidate log in</Link>
                <Link to="/recruiter/auth" className="text-ink underline hover:text-ink">Recruiter log in</Link>
              </div>
            </>
          ) : !token ? (
            <p className="text-sm text-ink-light">This reset link is invalid. Request a new one from the log in page.</p>
          ) : (
            <>
              {error && <div className="border border-red bg-red/10 px-4 py-3 text-sm text-red-dark">{error}</div>}
              <form onSubmit={handleSubmit} className="space-y-4">
                {[["New password", password, setPassword], ["Confirm password", confirm, setConfirm]].map(([label, value, set]) => (
                  <label key={label} className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink-light">{label}</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      maxLength={72}
                      autoComplete="new-password"
                      className={inputClass}
                      value={value}
                      onChange={(e) => set(e.target.value)}
                    />
                  </label>
                ))}
                <button
                  type="submit"
                  disabled={loading}
                  className="button-brutal inline-flex w-full items-center justify-center gap-2 border border-line bg-ink px-5 py-2.5 text-sm font-bold text-cream hover:bg-ink-light disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {loading ? "Working..." : "Update password"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
