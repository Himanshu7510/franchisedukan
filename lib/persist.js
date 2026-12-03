// Keeps the SQLite database (and uploaded images) in private Vercel Blob storage,
// so data survives serverless restarts.
//
// - Before handling a request the latest saved copy is loaded if it changed (checked at most every few seconds,
//   and always before a form submission).
// - After a request that changed data, a fresh copy is saved before the response is sent.
// - If another server instance saved in the meantime, the latest copy is loaded and this request's own
//   writes are replayed on top (new rows get fresh ids), so neither instance overwrites the other.
// Enabled automatically on Vercel when BLOB_READ_WRITE_TOKEN is set.
const fs = require('fs');
const path = require('path');
const D = require('./db');

const ENABLED = !!process.env.BLOB_READ_WRITE_TOKEN && (!!process.env.VERCEL || process.env.BLOB_PERSIST === '1');
const KEY = process.env.BLOB_DB_KEY || 'db/franchisedukan.sqlite';
const CHECK_MS = 3000;
let etag = null, saved = 0, lastCheck = 0, booted = false;
let pending = []; // write journals not yet stored; replayed whenever a newer copy is loaded
const applyAll = () => { for (const j of pending) D.replay(j); };
let lock = Promise.resolve();
const serial = fn => { const p = lock.then(fn, fn); lock = p.catch(() => {}); return p; };
const blob = () => require(process.env.BLOB_MOCK || '@vercel/blob'); // BLOB_MOCK: test double for local testing
const toBuf = async stream => Buffer.from(await new Response(stream).arrayBuffer());

// load the latest saved copy if it differs from ours; returns true when reloaded
async function pull(force) {
  const r = await blob().get(KEY, { access: 'private', useCache: false, ...(etag && !force ? { ifNoneMatch: etag } : {}) });
  lastCheck = Date.now();
  if (!r) return null;                       // nothing saved yet
  if (r.statusCode === 304) return false;    // unchanged
  D.load(await toBuf(r.stream));
  etag = r.blob.etag; saved = D.changes();
  if (pending.length) applyAll();   // keep our not-yet-stored changes
  return true;
}

// save our copy; on conflict load the newer copy and replay our pending writes on top
async function push(journal) {
  if (journal && journal.length) pending.push(journal);
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const res = await blob().put(KEY, D.snapshot(), {
        access: 'private', addRandomSuffix: false, contentType: 'application/x-sqlite3', cacheControlMaxAge: 60,
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      etag = res.etag; saved = D.changes(); lastCheck = Date.now(); pending = [];
      return true;
    } catch (e) {
      const conflict = e && (e.name === 'BlobPreconditionFailedError' || /precondition|already exists/i.test(e.message || ''));
      if (!conflict) throw e;
      await new Promise(r => setTimeout(r, 40 + Math.random() * 160 * (attempt + 1)));
      await pull(true);                       // someone else saved first: load theirs (our pending changes are re-applied)
      if (!pending.length && D.changes() === saved) return false;
    }
  }
  throw new Error('could not save database after retries (changes kept and retried with the next save)');
}

async function boot() {
  if (booted) return; booted = true;
  const got = await pull(true);
  if (got === null) await push(null);         // first run: save the seeded database
}

function middleware() {
  if (!ENABLED) return (req, res, next) => next();
  return async (req, res, next) => {
    const write = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    if (!write) {
      // page views: refresh from storage now and then (admin/partner pages more often)
      const every = /^\/(admin|partner)/.test(req.path) ? CHECK_MS : 15000;
      try { await serial(async () => { if (!booted) await boot(); else if (Date.now() - lastCheck > every) await pull(false); }); }
      catch (e) { console.error('[persist] load failed:', e.message); }
      return next();
    }
    // form submissions: one at a time per instance, always on the latest data, saved before replying
    let release; const held = new Promise(r => { release = r; });
    const prev = lock; lock = prev.then(() => held, () => held);
    await prev.catch(() => {});
    try { if (!booted) await boot(); else await pull(false); } catch (e) { console.error('[persist] load failed:', e.message); }
    D.startJournal();
    const end = res.end;
    let done = false;
    const finish = () => { D.takeJournal(); release(); };
    res.on('close', () => { if (!done) { done = true; const cs = grab(); (D.changes() !== saved ? push(cs) : Promise.resolve()).catch(e => console.error('[persist] save failed:', e.message)).finally(finish); } });
    const grab = () => D.takeJournal();
    res.end = function (...args) {
      if (done) return end.apply(this, args);
      done = true;
      const self = this;
      if (D.changes() === saved) { finish(); return end.apply(self, args); }
      const cs = grab();
      push(cs).catch(e => console.error('[persist] save failed:', e.message)).finally(() => { finish(); end.apply(self, args); });
      return self;
    };
    next();
  };
}

// ---------- uploaded images ----------
async function saveUploads(files) {
  if (!ENABLED) return;
  for (const f of files) {
    try { await blob().put('uploads/' + f.filename, fs.readFileSync(f.path), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: f.mimetype }); }
    catch (e) { console.error('[persist] upload save failed:', e.message); }
  }
}
// fetch an uploaded image from storage into the local folder when it isn't there (after a restart)
function uploadsFallback(dir) {
  return async (req, res, next) => {
    if (!ENABLED) return next();
    const name = path.basename(decodeURIComponent(req.path));
    if (!/^[\w.-]+$/.test(name)) return next();
    const local = path.join(dir, name);
    if (fs.existsSync(local)) return next();
    try {
      const r = await blob().get('uploads/' + name, { access: 'private' });
      if (r && r.statusCode === 200) { fs.writeFileSync(local, await toBuf(r.stream)); }
    } catch (e) { console.error('[persist] upload fetch failed:', e.message); }
    next();
  };
}

module.exports = { ENABLED, middleware, saveUploads, uploadsFallback };
