// Quick round's N2 card pool, kept on the device between launches (owner, 3 Dec: "cache the card pool").
// gamePool is deterministic: the same app version, papers sat and grammar switch give the same cards. The key
// names all three; the version is the one the worker in control is serving (`servingVersion`, reports.js), so
// a waiting update never reads a pool built by the old code, and with no worker (development) nothing is kept.
// One record, replaced whenever the key changes. Never learning data: never synced, exported or backed up.
const DB = "jp-echo-pool", STORE = "pool", ID = "n2";

export const poolKey = ({version = "", sat = [], grammar = false} = {}) =>
  version ? [version, [...sat].sort().join(","), grammar ? "blocks" : "plain"].join("|") : "";

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, {keyPath: "id"});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// The kept cards for this key, or null (another key, nothing kept, no IndexedDB).
export async function readPool(key) {
  if (!key || typeof indexedDB === "undefined") return null;
  try {
    const db = await open();
    const row = await new Promise((resolve, reject) => { const r = db.transaction(STORE).objectStore(STORE).get(ID); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
    db.close();
    return row?.key === key && Array.isArray(row.cards) ? row.cards : null;
  } catch { return null; }
}

// Keep the cards under this key. Call it right after the build, before any card is changed by play: put() takes
// its copy at once. A failure (storage full, private mode) only means the next launch builds again.
export async function keepPool(key, cards) {
  if (!key || typeof indexedDB === "undefined") return false;
  try {
    const db = await open();
    await new Promise((resolve, reject) => { const tx = db.transaction(STORE, "readwrite"); tx.objectStore(STORE).put({id: ID, key, cards, at: Date.now()}); tx.oncomplete = resolve; tx.onabort = tx.onerror = () => reject(tx.error); });
    db.close();
    return true;
  } catch { return false; }
}
