import { useEffect, useState } from "react";
import { api } from "../../api.js";

const input = "w-full border border-line bg-cream-light px-3 py-2 text-sm text-ink";

export default function AdminPage() {
  const [rows, setRows] = useState(null); // null = not signed in as admin
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    const data = await api("/admin/recruiters");
    setRows(data.recruiters);
  }

  useEffect(() => {
    api("/admin/recruiters")
      .then((data) => setRows(data.recruiters))
      .catch((err) => ![401, 403].includes(err.status) && setError(err.message))
      .finally(() => setChecking(false));
  }, []);

  async function run(action) {
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
  }

  function login(e) {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(e.currentTarget));
    run(async () => {
      await api("/auth/login", { method: "POST", body: { email, password, role: "admin" } });
      await load();
    });
  }

  const setStatus = (id, status) =>
    run(async () => {
      await api(`/admin/recruiters/${id}/status`, { method: "POST", body: { status } });
      await load();
    });

  const logout = () =>
    run(async () => {
      await api("/auth/logout", { method: "POST" });
      setRows(null);
    });

  if (checking) return <p className="p-8 text-sm text-ink-light">Loading...</p>;

  return (
    <main className="mx-auto max-w-xl px-4 py-12 text-ink">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-semibold">{rows ? "Recruiters" : "Admin"}</h1>
        {rows && <button type="button" className="text-sm underline" onClick={logout}>Log out</button>}
      </div>
      {error && <p role="alert" className="mb-4 text-sm text-red">{error}</p>}

      {!rows ? (
        <form onSubmit={login} className="space-y-3">
          <input name="email" type="email" required placeholder="Email" aria-label="Email" className={input} />
          <input name="password" type="password" required placeholder="Password" aria-label="Password" className={input} />
          <button className="border border-line bg-ink px-4 py-2 text-sm text-cream">Log in</button>
        </form>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {rows.length === 0 && <li className="py-3 text-sm text-ink-light">No recruiters yet.</li>}
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{r.name}</span>
                <span className="block truncate text-xs text-ink-light">{r.email} · {r.status}</span>
              </span>
              {r.status !== "approved" && (
                <button type="button" className="underline" onClick={() => setStatus(r.id, "approved")}>Approve</button>
              )}
              {r.status !== "rejected" && (
                <button type="button" className="underline" onClick={() => setStatus(r.id, "rejected")}>
                  {r.status === "pending" ? "Reject" : "Revoke"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
