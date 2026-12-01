try { process.loadEnvFile(require('path').join(__dirname, '.env')); } catch (e) { /* no .env file */ }
require('./lib/db'); // init + seed
const express = require('express');
const session = require('cookie-session');
const compression = require('compression');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const H = require('./lib/helpers');
const { all } = require('./lib/db');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.use(compression());
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));

// Session (signed cookie — works on serverless too). Set SESSION_SECRET in production.
const IS_VERCEL = !!process.env.VERCEL;
const DATA_DIR = process.env.DATA_DIR || (IS_VERCEL ? '/tmp/fd-data' : path.join(__dirname, 'data'));
fs.mkdirSync(DATA_DIR, { recursive: true });
const secretFile = path.join(DATA_DIR, '.session-secret');
if (!process.env.SESSION_SECRET && !fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(32).toString('hex'));
app.use(session({
  name: 'fd_sess',
  keys: [process.env.SESSION_SECRET || fs.readFileSync(secretFile, 'utf8')],
  httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 12, secure: process.env.COOKIE_SECURE === '1' || IS_VERCEL,
}));
// Uploaded images: local folder; on Vercel they are also kept in private Blob storage and restored on demand
const persist = require('./lib/persist');
const { UPLOAD_DIR } = require('./lib/upload');
app.use('/uploads', persist.uploadsFallback(UPLOAD_DIR), express.static(UPLOAD_DIR, { maxAge: '7d' }));
// Database persistence (Vercel Blob) — loads the latest saved data, saves after every change
app.use(persist.middleware());

// Globals for every view
app.use((req, res, next) => {
  res.locals.s = H.settings();
  // commission text on the website comes from Admin → Commission Categories
  all("SELECT slug, public_text FROM commission_categories WHERE public_text IS NOT NULL AND public_text<>''").forEach(c => {
    if (c.slug === 'investor_referral') res.locals.s.commission_investor_pct = c.public_text;
    if (c.slug === 'property_referral') res.locals.s.commission_property_pct = c.public_text;
  });
  res.locals.H = H;
  res.locals.path = req.path;
  res.locals.query = req.query;
  res.locals.admin = req.session.admin || null;
  res.locals.flash = req.session.flash || null; if (req.session.flash) req.session.flash = null;
  res.locals.navCategories = all('SELECT * FROM categories WHERE active=1 ORDER BY sort, name');
  res.locals.navBrands = req.path.startsWith('/admin') ? [] : all("SELECT id, name FROM brands WHERE status='approved' ORDER BY name");
  res.locals.meta = {};
  next();
});

// Old URLs from previous site (/en, /en/...) → new
app.get(['/en', '/en/*splat'], (req, res) => res.redirect(301, req.path.replace(/^\/en/, '') || '/'));

// Let Vercel's CDN cache public pages briefly (never admin pages, never pages with a personal message)
app.use((req, res, next) => {
  if ((req.method === 'GET' || req.method === 'HEAD') && !req.path.startsWith('/admin') && !req.path.startsWith('/partner') && !req.path.startsWith('/thank-you') && !res.locals.flash && !req.session.admin) {
    res.set('Cache-Control', 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
  } else res.set('Cache-Control', 'private, no-store');
  next();
});

app.use('/admin', require('./routes/admin'));
app.use('/partner', require('./routes/partner'));
app.use('/', require('./routes/public'));

app.use((req, res) => res.status(404).render('pages/404', { meta: { title: 'Page not found' } }));
app.use((err, req, res, next) => { console.error(err); res.status(500).send('Something went wrong. Please try again.'); });

if (require.main === module) if (!IS_VERCEL) app.listen(PORT, () => console.log(`FranchiseDukan running on http://localhost:${PORT}  (admin: /admin)`));
module.exports = app;
module.exports = app;
