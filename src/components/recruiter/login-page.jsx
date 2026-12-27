import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import GoogleButton from "../../components/GoogleButton.jsx"; // adjust path if needed
import { api } from "../../api.js";
import Logo from "../Logo.jsx";

const ROLE = "recruiter";
// Quick client-side check for fast feedback; the backend validates again.
const EMAIL_RE = /^[^\s@]+@([a-z0-9-]+\.)+[a-z]{2,}$/i;

const inputClass =
  "w-full border border-line bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-ink/20";

export default function RecruiterLoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // "login" | "signup" | "forgot"
  const [name, setName] = useState(""); // signup only
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api("/auth/me")
      .then((data) => data.user.role === ROLE && setUser(data.user))
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  function onAuthenticated(u) {
    setUser(u);
    setPassword("");
    navigate("/recruiter/assessments");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === "forgot") {
      setLoading(true);
      try {
        // Same answer whether or not the email has an account.
        const data = await api("/auth/forgot-password", { method: "POST", body: { email } });
        setNotice(data.message);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === "signup" && !name.trim()) {
      setError("Enter your name");
      return;
    }
    if (mode === "signup" && !EMAIL_RE.test(email.trim())) {
      setError("Enter a valid email address, like name@example.com");
      return;
    }

    setLoading(true);
    try {
      const path = mode === "login" ? "/auth/login" : "/auth/register";
      const data = await api(path, {
        method: "POST",
        body: mode === "login" ? { email, password, role: ROLE } : { name: name.trim(), email, password, role: ROLE },
      });
      if (!data.user) {
        // Registration answers generically so it can't be used to discover which emails have accounts.
        setMode("login");
        setError(data.message || "Account created. Please sign in.");
        return;
      }
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // GoogleButton keeps the latest handlers in a ref, so this doesn't need to be memoized.
  async function handleGoogle(response) {
    setError(null);
    try {
      const data = await api("/auth/google", { method: "POST", body: { credential: response.credential, role: ROLE } });
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleMode() {
    setError(null);
    setNotice(null);
    setMode((m) => (m === "login" ? "signup" : "login"));
  }

  if (!checking && user) {
    return <Navigate to="/recruiter/assessments" replace />;
  }

  return (
    <div className="min-h-screen">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-8">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-line px-4 py-4 sm:px-8">
          <div className="flex items-baseline gap-3">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="transition-opacity hover:opacity-70"
            >
              <Logo className="text-base" />
            </button>
            <span className="hidden text-xs text-ink-light sm:inline">
              Recruiter
            </span>
          </div>
        </div>

        <div className="mt-8">
          <div className="mx-auto max-w-sm space-y-5 border border-line bg-cream-light p-6 shadow-hard">
            {checking ? (
              <p className="text-sm text-ink-light">Loading...</p>
            ) : (
              /* Login / signup */
              <>
                <div className="space-y-1">
                  <h2 className="font-display text-lg text-ink">
                    {mode === "login" ? "Log in" : mode === "forgot" ? "Reset password" : "Create your account"}
                  </h2>
                  <p className="text-sm text-ink-light">Recruiter account</p>
                </div>

                {mode === "forgot" && !notice && (
                  <p className="text-sm text-ink-light">Enter your email and we'll send you a link to set a new password.</p>
                )}
                {notice && <div className="border border-line bg-blue/10 px-4 py-3 text-sm text-ink">{notice}</div>}

                {error && (
                  <div className="border border-red bg-red/10 px-4 py-3 text-sm text-red-dark">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === "signup" && (
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-ink-light">
                        Full name
                      </span>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        maxLength={100}
                        className={inputClass}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                  )}

                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-ink-light">
                      Email
                    </span>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      className={inputClass}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>

                  {mode !== "forgot" && (
                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-ink-light">
                        Password
                      </span>
                      <input
                        type="password"
                        required
                        minLength={8}
                        maxLength={72}
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        className={inputClass}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="button-brutal inline-flex w-full items-center justify-center gap-2 border border-line bg-ink px-5 py-2.5 text-sm font-bold text-cream hover:bg-ink-light disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {loading ? "Working..." : mode === "login" ? "Log in" : mode === "forgot" ? "Send reset link" : "Sign up"}
                  </button>
                </form>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => { setError(null); setNotice(null); setMode("forgot"); }}
                    className="block text-sm text-ink-light transition-colors hover:text-ink"
                  >
                    Forgot password?
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleMode}
                  className="text-sm text-ink-light transition-colors hover:text-ink"
                >
                  {mode === "login" ? "Need an account? Sign up" : mode === "forgot" ? "Back to log in" : "Already have an account? Log in"}
                </button>

                {/* Divider */}
                <div className="flex items-center gap-3">
                  <span className="h-0.5 flex-1 bg-ink/15" />
                  <span className="text-xs text-ink-light">or</span>
                  <span className="h-0.5 flex-1 bg-ink/15" />
                </div>

                <div className="flex justify-center">
                  <GoogleButton
                    onSuccess={handleGoogle}
                    onError={() => setError("Google sign-in failed. Please try again.")}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}