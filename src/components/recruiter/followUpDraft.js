// Helpers for the follow-up drafts the examiner reviews (see FollowUpReview.jsx).
// `draft.items[i]` holds the AI's drafts for main question i. The examiner can lower or raise a question's number
// after drafting, so every helper takes `counts` (the wanted number per question) and only looks at the first
// counts[i] drafts of question i.

// The drafts that count: the first counts[i] of each question (none where counts[i] is 0).
export function activeItems(draft, counts) {
  const out = {};
  if (!draft) return out;
  counts.forEach((n, i) => {
    if (n > 0 && draft.items[i]?.length) out[i] = draft.items[i].slice(0, n);
  });
  return out;
}

// Questions that want more follow-ups than are drafted: [{ index, have, want }].
export function missingFollowUps(draft, counts) {
  return counts.flatMap((want, index) => {
    const have = draft?.items[index]?.length ?? 0;
    return want > 0 && have < want && !draft?.skipped.includes(index) ? [{ index, have, want }] : [];
  });
}

// How many follow-ups still wait for the examiner's OK. Used by the form to block "Create assessment".
export function pendingFollowUps(draft, counts) {
  return Object.values(activeItems(draft, counts)).flat().filter((f) => !f.approved).length;
}

// The approved follow-ups as the server wants them: a flat list, in question order.
export function followUpPayload(draft, counts) {
  const items = activeItems(draft, counts);
  return Object.keys(items)
    .map(Number)
    .sort((a, b) => a - b)
    .flatMap((index) => items[index].map((f) => ({ index, prompt: f.prompt.trim(), guidance: f.guidance.trim() || undefined })));
}
