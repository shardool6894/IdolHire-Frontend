// Production builds must say where the API is; only dev falls back to localhost.
if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  throw new Error("VITE_API_URL is not set. Set it (e.g. https://api.example.com/api) before building for production.");
}
export const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";

// Tabs of one browser share the login cookie, so each tab sends its own id (sessionStorage is per tab and
// survives a reload). The server lets only one tab at a time use a candidate session.
function makeTabId() {
  try {
    const saved = sessionStorage.getItem("idolhire-tab");
    if (saved) return saved;
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem("idolhire-tab", id);
    return id;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`; // storage blocked: unique per page load
  }
}
export const TAB_ID = makeTabId();
export const OTHER_TAB_EVENT = "idolhire:other-tab";

// Hands the session back when this tab goes away, so another tab can start straight away.
export function releaseTab() {
  fetch(`${API}/auth/release-tab`, { method: "POST", credentials: "include", keepalive: true, headers: { "X-Tab-Id": TAB_ID } }).catch(() => {});
}

export async function api(path, { method = "GET", body } = {}) {
  const isFormData = body instanceof FormData;

  const res = await fetch(`${API}${path}`, {
    method,
    credentials: "include",
    headers: { "X-Tab-Id": TAB_ID, ...(body && !isFormData ? { "Content-Type": "application/json" } : {}) },
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 423 && data.code === "SESSION_OTHER_TAB") window.dispatchEvent(new Event(OTHER_TAB_EVENT));
  if (!res.ok) {
    const err = new Error(data.error || "Something went wrong. Please try again.");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

// Downloads a file the API protects with the login cookie (a plain link can't send it cross-origin).
export async function downloadFile(path, filename) {
  const res = await fetch(`${API}${path}`, { credentials: "include", headers: { "X-Tab-Id": TAB_ID } });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data.error || "Download failed. Please try again.");
    err.status = res.status;
    throw err;
  }
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
