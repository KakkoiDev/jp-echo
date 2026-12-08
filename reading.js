// The Reading page (owner, 8 Dec: "a reading page with texts matching the current level, a New and a Read section;
// a text can move back and forth"). The texts are the owner's private ones (tools/reading-texts.mjs, ranked by
// text-level.js), brought from the secret gist by official-papers.js. What has been read is `read` in the game state,
// {id: {t, on}}: the later change wins on a sync (mergeRead, used by mergeGame), and Start over keeps it (FRESH_KEEP).
// Pure: no DOM, no storage.
export const isRead = (state = {}, id) => !!state.read?.[id]?.on;
// Read or back to new: one dated mark per text, kept even when it goes back (the date decides a sync).
export function setRead(state = {}, id, on = true, now = Date.now()) {
  return {...state, read: {...(state.read || {}), [id]: {t: now, on: !!on}}};
}
// New: the level's texts not read, shortest first (as built). Read: the latest read first.
export function readingShelf(texts = [], state = {}) {
  const fresh = texts.filter(t => !isRead(state, t.id));
  const read = texts.filter(t => isRead(state, t.id)).sort((a, b) => (state.read[b.id].t || 0) - (state.read[a.id].t || 0));
  return {fresh, read};
}
export function mergeRead(a = {}, b = {}) {
  const out = {...a};
  for (const [id, y] of Object.entries(b || {})) if (!out[id] || (y?.t || 0) > (out[id].t || 0)) out[id] = y;
  return out;
}
// About how long a text takes: 300 characters a minute at N5, a little faster each level up (a guide, not a clock).
const PACE = {N5: 250, N4: 300, N3: 350, N2: 400, N1: 450};
export const readMinutes = (text = {}) => Math.max(1, Math.round((text.chars || text.text?.length || 0) / (PACE[text.level] || 350)));
