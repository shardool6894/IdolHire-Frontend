import { useState } from "react";
import { api } from "../../api.js";
import { activeItems, missingFollowUps, pendingFollowUps } from "./followUpDraft.js";

const inputClass =
  "w-full border-2 border-ink bg-cream-light px-3 py-2 text-sm text-ink outline-none transition-colors placeholder:text-ink-light/50 focus:border-blue focus:ring-2 focus:ring-blue/30";
const smallBtn =
  "border-2 border-ink px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest transition-colors disabled:cursor-not-allowed disabled:opacity-40";

const toItems = (items) => items.map((f) => ({ prompt: f.prompt, guidance: f.guidance ?? "", approved: false }));
const without = (obj, index) => Object.fromEntries(Object.entries(obj).filter(([i]) => Number(i) !== index));

/**
 * The AI drafts follow-ups for each written main question; the examiner approves, edits or redoes each one.
 * Every question has its own number of follow-ups (`counts[i]`, 0-4, set on the question list above).
 * `request` is the assessment form so far (type, sequence, count, own questions). `mains` is [{ index, prompt }].
 * The draft lives in the parent. It stays valid while the main questions are unchanged (`signature`), so changing one
 * question's number only drafts what is missing and keeps everything already approved.
 */
export default function FollowUpReview({ request, counts, mains, draft, setDraft, signature }) {
  const [busy, setBusy] = useState(""); // "all" | "slot-3" | "item-3-1"
  const [error, setError] = useState("");
  const [notes, setNotes] = useState({}); // optional steer per main question, used when regenerating

  const current = draft && draft.signature === signature ? draft : null; // stale once the questions changed
  const missing = missingFollowUps(current, counts);
  const active = activeItems(current, counts);

  async function post(body) {
    return api("/assessments/follow-ups", { method: "POST", body: { ...request, ...body } });
  }

  // Drafts what is missing. `fresh` throws the old drafts away first and drafts every question again.
  async function draftMissing(fresh = false) {
    setBusy("all");
    setError("");
    try {
      const base = fresh || !current ? { signature, items: {}, failed: {}, skipped: [] } : current;
      const todo = fresh || !current ? counts.map((want, index) => ({ index, have: 0, want })).filter((t) => t.want > 0) : missing;
      const whole = todo.filter((t) => t.have === 0);
      const partial = todo.filter((t) => t.have > 0);
      let next = { ...base, items: { ...base.items }, failed: { ...base.failed } };

      if (whole.length) {
        const wanted = counts.map((n, i) => (whole.some((t) => t.index === i) ? n : 0));
        const data = await post({ followUpCounts: wanted });
        for (const f of data.followUps) next.items[f.index] = toItems(f.items);
        for (const f of data.failed) next.failed[f.index] = f.message;
        next.skipped = [...new Set([...base.skipped, ...data.skipped])];
        for (const f of data.followUps) delete next.failed[f.index];
      }
      // A question that already has some drafts and now wants more: ask for only the extra ones.
      for (const t of partial) {
        const group = next.items[t.index];
        const data = await post({ regenerate: { index: t.index, count: t.want - t.have, existing: group.map((f) => f.prompt), rejected: [] } });
        if (data.followUps[0]) next.items[t.index] = [...group, ...toItems(data.followUps[0].items)];
        else next.failed[t.index] = data.failed[0]?.message || "Could not draft follow-ups";
      }
      setDraft(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  // Redo one question's follow-ups (all of them, or just item `only`), keeping the ones the examiner likes.
  async function regenerate(index, only) {
    setBusy(only === undefined ? `slot-${index}` : `item-${index}-${only}`);
    setError("");
    const group = active[index] ?? [];
    const keep = only === undefined ? [] : group.filter((_, k) => k !== only);
    const drop = only === undefined ? group : [group[only]];
    try {
      const data = await post({
        regenerate: {
          index,
          count: drop.length || counts[index],
          existing: keep.map((f) => f.prompt),
          rejected: drop.map((f) => f.prompt),
          note: notes[index] || undefined,
        },
      });
      const fresh = data.followUps[0]?.items ?? [];
      if (data.failed.length || !fresh.length) throw new Error(data.failed[0]?.message || "Could not draft follow-ups");
      setDraft((d) => {
        const next = only === undefined ? toItems(fresh) : group.map((f, k) => (k === only ? toItems(fresh)[0] : f));
        return { ...d, items: { ...d.items, [index]: next }, failed: without(d.failed, index) };
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }

  const patch = (index, k, change) =>
    setDraft((d) => ({ ...d, items: { ...d.items, [index]: d.items[index].map((f, j) => (j === k ? { ...f, ...change } : f)) } }));
  const approveAll = () =>
    setDraft((d) => ({
      ...d,
      items: Object.fromEntries(
        Object.entries(d.items).map(([i, list]) => [i, list.map((f, k) => ({ ...f, approved: f.approved || (k < counts[i] && Boolean(f.prompt.trim())) }))])
      ),
    }));

  const pending = pendingFollowUps(current, counts);
  const totalDrafted = Object.values(active).flat().length;
  const wantedTotal = counts.reduce((a, b) => a + b, 0);
  const shown = mains.filter(({ index }) => counts[index] > 0);

  return (
    <div className="space-y-3 border-2 border-dashed border-blue bg-blue/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-blue">
          Follow-ups: {wantedTotal} across {shown.length} question{shown.length === 1 ? "" : "s"}
        </p>
        <span className="flex gap-1.5">
          {current && (
            <button type="button" onClick={() => draftMissing(true)} disabled={busy !== ""} className={`${smallBtn} hover:bg-ink hover:text-cream`}>
              Start over
            </button>
          )}
          <button
            type="button"
            onClick={() => draftMissing()}
            disabled={busy !== "" || (current && missing.length === 0)}
            className={`${smallBtn} bg-blue text-cream hover:bg-ink`}
          >
            {busy === "all" ? "Drafting…" : current ? (missing.length ? "Draft the missing ones" : "All drafted") : "Draft with AI"}
          </button>
        </span>
      </div>

      {!current && (
        <p className="text-xs text-ink-light">
          {draft ? "You changed the questions, so the earlier follow-ups no longer fit. " : ""}
          The AI writes the number of follow-ups you chose for each question, and you approve every one. Candidates get each
          main question followed by its follow-ups. Coding and multiple-choice questions get none.
        </p>
      )}

      {current && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-ink-light">
            <span>
              {request.questionCount} main + {wantedTotal} follow-ups = <b className="text-ink">{request.questionCount + wantedTotal} questions</b> &middot;{" "}
              <b className={pending || missing.length ? "text-red" : "text-ink"}>
                {missing.length ? `${missing.length} question${missing.length === 1 ? "" : "s"} still to draft` : pending ? `${pending} waiting for your OK` : "all approved"}
              </b>
            </span>
            {pending > 0 && (
              <button type="button" onClick={approveAll} className={`${smallBtn} hover:bg-ink hover:text-cream`}>
                Approve all
              </button>
            )}
          </div>

          <ol className="space-y-3">
            {shown.map(({ index, prompt }) => {
              const group = active[index];
              const failed = current.failed[index];
              if (current.skipped.includes(index)) {
                return (
                  <li key={index} className="border-2 border-ink/30 bg-cream-light p-2 text-xs text-ink-light">
                    <span className="font-mono font-bold">Q{index + 1}</span> has no follow-ups: coding and multiple-choice questions can't have them.
                  </li>
                );
              }
              return (
                <li key={index} className="space-y-2 border-2 border-ink/30 bg-cream-light p-2">
                  <p className="text-xs text-ink">
                    <span className="font-mono font-bold text-ink-light">Q{index + 1}</span>{" "}
                    <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-blue">
                      {counts[index]} follow-up{counts[index] === 1 ? "" : "s"}
                    </span>{" "}
                    <span className="line-clamp-2 whitespace-pre-wrap">{prompt}</span>
                  </p>
                  {failed && (
                    <p className="text-xs font-semibold text-red">
                      Couldn't draft these: {failed}{" "}
                      <button type="button" className="underline" onClick={() => draftMissing()} disabled={busy !== ""}>
                        Try again
                      </button>
                    </p>
                  )}
                  {!group && !failed && <p className="text-xs text-ink-light">Not drafted yet.</p>}
                  {group?.map((f, k) => (
                    <div key={k} className={`space-y-1.5 border-2 px-2 py-2 ${f.approved ? "border-ink bg-cream" : "border-red/60"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink-light">
                          Follow-up {k + 1} &middot; {f.approved ? "approved" : "needs your OK"}
                        </span>
                        <span className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={busy !== "" || !f.prompt.trim()}
                            onClick={() => patch(index, k, { approved: !f.approved })}
                            className={`${smallBtn} ${f.approved ? "hover:bg-ink hover:text-cream" : "bg-ink text-cream hover:bg-blue"}`}
                          >
                            {f.approved ? "Undo" : "Approve"}
                          </button>
                          <button type="button" disabled={busy !== ""} onClick={() => regenerate(index, k)} className={`${smallBtn} hover:bg-ink hover:text-cream`}>
                            {busy === `item-${index}-${k}` ? "…" : "Another"}
                          </button>
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={f.prompt}
                        onChange={(e) => patch(index, k, { prompt: e.target.value, approved: false })}
                        className={inputClass}
                        aria-label={`Follow-up ${k + 1} to question ${index + 1}`}
                      />
                      <textarea
                        rows={2}
                        maxLength={2000}
                        value={f.guidance}
                        onChange={(e) => patch(index, k, { guidance: e.target.value, approved: false })}
                        placeholder="What a strong answer covers (only you and the scorer see this)"
                        className={inputClass}
                        aria-label={`Grading notes for follow-up ${k + 1} to question ${index + 1}`}
                      />
                    </div>
                  ))}
                  {group && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        className={`${inputClass} flex-1 !py-1 !text-xs`}
                        maxLength={300}
                        value={notes[index] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [index]: e.target.value }))}
                        placeholder="Optional: tell the AI what to change (e.g. more practical, harder)"
                      />
                      <button type="button" disabled={busy !== ""} onClick={() => regenerate(index)} className={`${smallBtn} hover:bg-ink hover:text-cream`}>
                        {busy === `slot-${index}` ? "Drafting…" : "Redo all"}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="text-xs text-ink-light">{totalDrafted} follow-up{totalDrafted === 1 ? "" : "s"} drafted so far.</p>
        </>
      )}
      {error && <p className="text-xs font-semibold text-red">{error}</p>}
    </div>
  );
}
