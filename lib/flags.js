import { dbConnect } from "@/lib/db/connect";
import { FLAGS } from "@/lib/db/flags-catalog";
import FeatureFlag from "@/models/FeatureFlag";

const TTL_MS = 30_000;
const globalForFlags = globalThis;

if (!globalForFlags._iyfFlagCache) {
  globalForFlags._iyfFlagCache = { data: null, fetchedAt: 0, inflight: null };
}
const cache = globalForFlags._iyfFlagCache;

async function loadAll() {
  await dbConnect();
  const docs = await FeatureFlag.find({}).lean();
  const map = {};
  for (const doc of docs) map[doc.key] = doc;
  return map;
}

async function getAllFlags() {
  const isFresh = cache.data && Date.now() - cache.fetchedAt < TTL_MS;
  if (isFresh) return cache.data;

  if (!cache.inflight) {
    cache.inflight = loadAll()
      .then((data) => {
        cache.data = data;
        cache.fetchedAt = Date.now();
        cache.inflight = null;
        return data;
      })
      .catch((err) => {
        cache.inflight = null;
        throw err;
      });
  }

  return cache.inflight;
}

export async function getFlag(key, fallback = false) {
  try {
    const flags = await getAllFlags();
    return flags[key]?.enabled ?? fallback;
  } catch (err) {
    console.error(`[flags] failed to read "${key}", using fallback`, err);
    return fallback;
  }
}

/**
 * Every flag /admin/flags should offer a switch for: the stored ones, plus any
 * the code declares that this database has not been seeded with yet.
 *
 * Reading the collection alone was the old behaviour and it had a quiet hole —
 * a flag that shipped in a deploy but whose row nobody planted simply did not
 * appear, so the only way to turn a new feature on was to insert a document by
 * hand. A declared-but-absent flag is listed here at the value the code would
 * fall back to anyway, is marked `pending`, and `setFlag` upserts, so the first
 * flip is what creates the row.
 */
export async function getAllFlagDocs() {
  await dbConnect();
  const stored = await FeatureFlag.find({}).sort({ key: 1 }).lean();
  const seen = new Set(stored.map((doc) => doc.key));

  const missing = FLAGS.filter((flag) => !seen.has(flag.key)).map((flag) => ({
    ...flag,
    /* The model's own defaults, since there is no document to read them off
       yet and the table renders this column either way. */
    scope: flag.scope ?? "global",
    meta: { note: "", updatedBy: "", updatedAt: null, ...(flag.meta ?? {}) },
    _id: `pending:${flag.key}`,
    pending: true,
  }));

  return [...stored, ...missing].sort((a, b) => a.key.localeCompare(b.key));
}

export async function setFlag(key, enabled, { updatedBy = "", note } = {}) {
  await dbConnect();
  const update = {
    enabled,
    "meta.updatedBy": updatedBy,
    "meta.updatedAt": new Date(),
  };
  if (note !== undefined) update["meta.note"] = note;

  /* `upsert` because a flag declared in the code may not have reached this
     database yet — a fresh environment, or a deploy that shipped a new flag
     before anyone ran `npm run seed:flags`. Without it the admin switch writes
     nothing and silently fails, which is the worst possible behaviour for a
     kill switch. */
  const doc = await FeatureFlag.findOneAndUpdate(
    { key },
    { $set: update },
    { returnDocument: "after", upsert: true }
  );
  cache.data = null;
  return doc;
}
