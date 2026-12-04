// Production builds must say where the API is; only dev falls back to localhost.
if (import.meta.env.PROD && !import.meta.env.VITE_API_URL) {
  throw new Error("VITE_API_URL is not set. Set it (e.g. https://api.example.com/api) before building for production.");
}
export const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api";

export async function api(path, { method = "GET", body } = {}) {
  const isFormData = body instanceof FormData;

  const res = await fetch(`${API}${path}`, {
    method,
    credentials: "include",
    headers: body && !isFormData ? { "Content-Type": "application/json" } : undefined,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const data = await res.json().catch(() => ({}));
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
  const res = await fetch(`${API}${path}`, { credentials: "include" });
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
