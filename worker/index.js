// Forwards /api/* to the backend so the login cookie stays first-party. Everything else is the built site.
export default {
  async fetch(request, env) {
    const { pathname, search } = new URL(request.url);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!env.BACKEND_ORIGIN) {
      return Response.json({ error: "BACKEND_ORIGIN is not set on the Worker." }, { status: 500 });
    }
    const target = new URL(pathname + search, env.BACKEND_ORIGIN);
    return fetch(new Request(target, request), { redirect: "manual" });
  },
};