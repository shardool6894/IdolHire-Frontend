// Static sample content for the landing-page preview. Nothing here talks to a server.

export const SESSION = { id: "session_0482", seconds: 24 * 60 + 18 };

export const FILE = { name: "sliding-window-rate-limiter.ts", language: "TypeScript" };

export const CODE = `export class RateLimiter {
  private hits = new Map<string, number[]>();

  constructor(
    private limit: number,
    private windowMs: number,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    if (!key) throw new Error("client key required");
    const cutoff = now - this.windowMs;
    const live = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    if (live.length >= this.limit) return false;
    live.push(now);
    this.hits.set(key, live);
    return true;
  }
}`.split("\n");

// [test name, ms]. The times add up to the runtime shown in the telemetry line.
export const TESTS = [
  ["allows requests under limit", 3],
  ["blocks burst over cap", 4],
  ["resets window after TTL", 4],
  ["rejects empty client key", 1],
];
export const TELEMETRY = { runtime: "12 ms", memory: "18.4 MB" };

export const BRIEF = {
  title: "Diagnose the checkout latency alert",
  text: "p95 on /checkout rose from 220 ms to 1.4 s after the Tuesday 14:05 deploy. Use the AI helper to find the likeliest causes. Only claims the logs support count.",
};

export const VERSIONS = [
  { id: "v1", label: "Prompt v1 (Vague)" },
  { id: "v2", label: "Prompt v2 (Structured)" },
];

export const EVAL = {
  v1: {
    prompt: "why is checkout slow? fix it",
    output: "Checkout is probably slow because of database load. Try adding indexes, caching more, or scaling up the servers.",
    bars: [
      ["Reasoning", 52, "52%"],
      ["Prompt Efficiency", 25, "Low"],
      ["Constraints Met", 50, "2/4"],
    ],
    check: { label: "Flagged", tone: "warn" },
    note: "v1 asks for a fix with no timeframe, format or evidence, so the answer cannot be checked.",
  },
  v2: {
    prompt: [
      "Context: /checkout p95 rose from 220 ms to 1.4 s after the Tue 14:05 deploy.",
      "Task: rank the 3 likeliest causes using only the logs below (14:00-15:00 UTC).",
      "Output: JSON list of {cause, evidence_line, confidence}.",
      'Verify: cite a log line for every claim. If none supports it, answer "unknown".',
    ].join("\n"),
    output: [
      "1. N+1 query in cart pricing",
      "   evidence: 14:07 db.query x212 on /checkout",
      "   confidence: 0.8",
      "2. Cold cache after deploy",
      "   evidence: 14:05 cache.miss_rate 0.91",
      "   confidence: 0.6",
      "+ 1 more, marked unknown",
    ].join("\n"),
    bars: [
      ["Reasoning", 92, "92%"],
      ["Prompt Efficiency", 90, "High"],
      ["Constraints Met", 100, "4/4"],
    ],
    check: { label: "Passed", tone: "ok" },
    note: "v2 scopes timeframe, output schema, and verification rules before asking for conclusions.",
  },
};
