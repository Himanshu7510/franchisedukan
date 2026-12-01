// SQLite database (built into Node 22+, no native build needed)
process.removeAllListeners('warning');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DB_FILE = process.env.DB_FILE || (process.env.VERCEL ? '/tmp/franchisedukan.db' : path.join(__dirname, '..', 'data', 'franchisedukan.db'));
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
let db;
function open() { db = new DatabaseSync(DB_FILE); db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;'); }
open();

// ---------- helpers ----------
// A per-request journal of writes lets lib/persist.js replay this request's changes on top of a newer
// saved copy (new rows get fresh ids; references to them are remapped).
let journal = null, internal = false;
const MUTATING = /^\s*(INSERT|UPDATE|DELETE|REPLACE)\b/i;
const all = (sql, ...p) => db.prepare(sql).all(...p);
const get = (sql, ...p) => db.prepare(sql).get(...p);
const run = (sql, ...p) => {
  const r = db.prepare(sql).run(...p);
  if (journal && !internal && MUTATING.test(sql)) journal.push({ op: 'run', sql, p });
  return r;
};
function insert(table, obj) {
  const keys = Object.keys(obj);
  internal = true;
  let r; try { r = run(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map(() => '?').join(',')})`, ...keys.map(k => obj[k] ?? null)); } finally { internal = false; }
  const id = Number(r.lastInsertRowid);
  if (journal) journal.push({ op: 'insert', table, obj: { ...obj }, id });
  return id;
}
function update(table, id, obj) {
  const keys = Object.keys(obj);
  if (!keys.length) return;
  internal = true;
  try { run(`UPDATE ${table} SET ${keys.map(k => k + '=?').join(',')} WHERE id=?`, ...keys.map(k => obj[k] ?? null), id); } finally { internal = false; }
  if (journal) journal.push({ op: 'update', table, id, obj: { ...obj } });
}
const startJournal = () => { journal = []; };
const takeJournal = () => { const j = journal; journal = null; return j; };
// which table a *_id column points to
const FK = { lead_id: 'leads', brand_id: 'brands', partner_id: 'partners', property_id: 'properties', resale_id: 'resales', category_id: 'categories', assigned_to: 'admins', admin_id: 'admins' };
function replay(entries) {
  const map = {};
  const remap = (table, col, v) => { const t = col === 'id' ? table : FK[col]; return t && map[t] && map[t][v] !== undefined ? map[t][v] : v; };
  const fix = (table, obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, remap(table, k, v)]));
  for (const e of entries) {
    try {
      if (e.op === 'insert') { const { id, ...o } = fix(e.table, e.obj); const nid = insert(e.table, o); (map[e.table] = map[e.table] || {})[e.id] = nid; }
      else if (e.op === 'update') update(e.table, remap(e.table, 'id', e.id), fix(e.table, e.obj));
      else {
        const t = (e.sql.match(/^\s*(?:UPDATE|DELETE\s+FROM|INSERT\s+(?:OR\s+\w+\s+)?INTO|REPLACE\s+INTO)\s+(\w+)/i) || [])[1];
        const ids = Object.values(map).length ? e.p.map(v => (t && map[t] && map[t][v] !== undefined && /\bid\s*=\s*\?/i.test(e.sql)) ? map[t][v] : v) : e.p;
        run(e.sql, ...ids);
      }
    } catch (err) { console.error('[db] replay skipped:', err.message); }
  }
}
function columns(table) { return all(`PRAGMA table_info(${table})`).map(c => c.name); }


// ---------- schema, migrations and seed (runs at start and after loading a saved copy) ----------
function setup() {
db.exec(`
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, password TEXT,
  role TEXT DEFAULT 'admin', state TEXT, city TEXT, active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY, name TEXT, slug TEXT UNIQUE, icon TEXT, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);

CREATE TABLE IF NOT EXISTS brands (
  id INTEGER PRIMARY KEY, name TEXT, slug TEXT UNIQUE, tagline TEXT, logo TEXT, cover TEXT,
  category_id INTEGER, description TEXT, highlights TEXT,
  investment_min REAL, investment_max REAL, franchise_fee REAL, royalty TEXT,
  area_min INTEGER, area_max INTEGER, roi_months INTEGER, payback TEXT,
  outlets INTEGER DEFAULT 0, cities INTEGER DEFAULT 0, established INTEGER,
  model TEXT DEFAULT 'FOFO', states_served TEXT, expansion_cities TEXT,
  success_rate INTEGER DEFAULT 0, growth_data TEXT, revenue_growth TEXT,
  support TEXT, loan_available INTEGER DEFAULT 1,
  owner_name TEXT, owner_phone TEXT, owner_email TEXT, website TEXT,
  featured INTEGER DEFAULT 0, verified INTEGER DEFAULT 0, trending INTEGER DEFAULT 0,
  status TEXT DEFAULT 'pending', views INTEGER DEFAULT 0,
  meta_title TEXT, meta_description TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY, brand_id INTEGER, name TEXT, city TEXT, phone TEXT, rating INTEGER,
  title TEXT, comment TEXT, is_franchisee INTEGER DEFAULT 0, status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS resales (
  id INTEGER PRIMARY KEY, title TEXT, slug TEXT UNIQUE, brand_name TEXT, category_id INTEGER, image TEXT,
  state TEXT, city TEXT, locality TEXT, asking_price REAL, monthly_revenue REAL, monthly_profit REAL,
  running_since INTEGER, area_sqft INTEGER, reason TEXT, description TEXT,
  seller_name TEXT, seller_phone TEXT, seller_email TEXT,
  featured INTEGER DEFAULT 0, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS properties (
  id INTEGER PRIMARY KEY, title TEXT, slug TEXT UNIQUE, type TEXT, image TEXT,
  state TEXT, city TEXT, locality TEXT, address TEXT, area_sqft INTEGER, floor TEXT, frontage TEXT,
  rent REAL, deposit REAL, suitable_for TEXT, description TEXT,
  owner_name TEXT, owner_phone TEXT, owner_email TEXT, commission_pct REAL,
  featured INTEGER DEFAULT 0, status TEXT DEFAULT 'pending', created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY, type TEXT, name TEXT, phone TEXT, email TEXT, state TEXT, city TEXT,
  brand_id INTEGER, property_id INTEGER, resale_id INTEGER, investment TEXT, message TEXT, data TEXT,
  status TEXT DEFAULT 'new', priority TEXT DEFAULT 'normal', assigned_to INTEGER,
  commission_amount REAL DEFAULT 0, commission_status TEXT DEFAULT 'na',
  referrer_name TEXT, referrer_phone TEXT,
  utm_source TEXT, utm_medium TEXT, utm_campaign TEXT, utm_term TEXT, utm_content TEXT,
  gclid TEXT, fbclid TEXT, referrer TEXT, landing_page TEXT, page_url TEXT, device TEXT, ip TEXT,
  follow_up TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS lead_notes (
  id INTEGER PRIMARY KEY, lead_id INTEGER, admin_name TEXT, note TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY, lead_id INTEGER, channel TEXT, recipient TEXT, status TEXT, response TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS testimonials (
  id INTEGER PRIMARY KEY, name TEXT, role TEXT, city TEXT, photo TEXT, quote TEXT, rating INTEGER DEFAULT 5,
  sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);

CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY, question TEXT, answer TEXT, page TEXT DEFAULT 'home', sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY, title TEXT, slug TEXT UNIQUE, excerpt TEXT, image TEXT, content TEXT,
  author TEXT, status TEXT DEFAULT 'published', meta_title TEXT, meta_description TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS pages (
  id INTEGER PRIMARY KEY, title TEXT, slug TEXT UNIQUE, content TEXT, meta_title TEXT, meta_description TEXT,
  active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS lenders (
  id INTEGER PRIMARY KEY, name TEXT, logo TEXT, rate TEXT, max_amount TEXT, tenure TEXT, features TEXT,
  sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);

CREATE TABLE IF NOT EXISTS slides (
  id INTEGER PRIMARY KEY, title TEXT, subtitle TEXT, tag TEXT, image TEXT, icon TEXT,
  button_text TEXT, button_link TEXT, button2_text TEXT, button2_link TEXT,
  theme TEXT DEFAULT 'navy', sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);

CREATE TABLE IF NOT EXISTS partners (
  id INTEGER PRIMARY KEY, name TEXT, phone TEXT UNIQUE, email TEXT UNIQUE, password TEXT,
  city TEXT, state TEXT, investor_pct REAL, property_pct REAL,
  upi_id TEXT, bank_name TEXT, account_name TEXT, account_number TEXT, ifsc TEXT, pan TEXT,
  notes TEXT, active INTEGER DEFAULT 1, last_login TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS commission_categories (
  id INTEGER PRIMARY KEY, slug TEXT UNIQUE, name TEXT, icon TEXT, rate_type TEXT DEFAULT 'percent',
  rate REAL DEFAULT 0, base_label TEXT, public_text TEXT, description TEXT, sort INTEGER DEFAULT 0, active INTEGER DEFAULT 1);

CREATE INDEX IF NOT EXISTS idx_leads_type ON leads(type);
CREATE INDEX IF NOT EXISTS idx_leads_state ON leads(state, city);
CREATE INDEX IF NOT EXISTS idx_brands_status ON brands(status);
`);

// ---------- migrations (add new columns to existing databases) ----------
function ensureColumn(table, col, type) {
  if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
}
ensureColumn('brands', 'opportunity_types', "TEXT DEFAULT 'Unit Franchise'");
ensureColumn('brands', 'revenue_share', 'TEXT');
ensureColumn('brands', 'master_fee', 'REAL');
ensureColumn('brands', 'master_territory', 'TEXT');
ensureColumn('brands', 'distributor_investment', 'REAL');
ensureColumn('brands', 'distributor_margin', 'TEXT');
ensureColumn('leads', 'partner_id', 'INTEGER');
ensureColumn('leads', 'deal_value', 'REAL');
ensureColumn('leads', 'commission_pct', 'REAL');
ensureColumn('leads', 'paid_at', 'TEXT');
ensureColumn('leads', 'payout_ref', 'TEXT');
db.exec('CREATE INDEX IF NOT EXISTS idx_leads_partner ON leads(partner_id)');

// ---------- seed ----------
function seed() {
  if (get('SELECT COUNT(*) c FROM admins').c === 0) {
    insert('admins', { name: 'Super Admin', email: process.env.ADMIN_EMAIL || 'admin@franchisedukan.com', password: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'Admin@123', 10), role: 'superadmin' });
  }
  const defaults = require('./defaults');
  for (const [k, v] of Object.entries(defaults.settings)) {
    run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', k, typeof v === 'string' ? v : JSON.stringify(v));
  }
  if (get('SELECT COUNT(*) c FROM categories').c === 0) defaults.categories.forEach((c, i) => insert('categories', { ...c, sort: i }));
  const demo = JSON.parse(get("SELECT value FROM settings WHERE key='demo_ids'")?.value || '{}');
  const mark = (t, id) => { (demo[t] = demo[t] || []).push(id); return id; };
  let seeded = false;
  if (get('SELECT COUNT(*) c FROM brands').c === 0) {
    seeded = true;
    const cat = slug => get('SELECT id FROM categories WHERE slug=?', slug)?.id;
    defaults.brands.forEach(b => {
      const { category, reviews = [], ...rest } = b;
      const id = mark('brands', insert('brands', { ...rest, category_id: cat(category), status: 'approved' }));
      reviews.forEach(r => mark('reviews', insert('reviews', { ...r, brand_id: id, status: 'approved' })));
    });
  }
  if (get('SELECT COUNT(*) c FROM properties').c === 0) { seeded = true; defaults.properties.forEach(p => mark('properties', insert('properties', { ...p, status: 'approved' }))); }
  if (get('SELECT COUNT(*) c FROM resales').c === 0) { seeded = true; defaults.resales.forEach(p => mark('resales', insert('resales', { ...p, status: 'approved' }))); }
  if (get('SELECT COUNT(*) c FROM testimonials').c === 0) { seeded = true; defaults.testimonials.forEach((t, i) => mark('testimonials', insert('testimonials', { ...t, sort: i }))); }
  if (seeded) run("UPDATE settings SET value=? WHERE key='demo_ids'", JSON.stringify(demo));
  if (get('SELECT COUNT(*) c FROM faqs').c === 0) defaults.faqs.forEach((t, i) => insert('faqs', { ...t, sort: i }));
  if (get('SELECT COUNT(*) c FROM posts').c === 0) defaults.posts.forEach(t => insert('posts', t));
  if (get('SELECT COUNT(*) c FROM pages').c === 0) defaults.pages.forEach(t => insert('pages', t));
  if (get('SELECT COUNT(*) c FROM lenders').c === 0) defaults.lenders.forEach((t, i) => insert('lenders', { ...t, sort: i }));
}
seed();
// default banner carousel slides (added in a later version)
if (get('SELECT COUNT(*) c FROM slides').c === 0) {
  [
    { tag: 'Refer & Earn', icon: '💰', title: 'Refer an Investor, Earn Commission', subtitle: 'Know someone who wants to start a business? Refer them and earn up to 5% of the franchise fee on every closed deal.', button_text: 'Refer & Earn Now', button_link: '#refer', button2_text: 'How it works', button2_link: '/earn-commission', theme: 'gold' },
    { tag: 'Property Partners', icon: '🏬', title: 'Refer a Shop for Lease, Get Paid', subtitle: 'Share a vacant shop or commercial space. When it is leased to a franchise brand, you earn up to one month rent.', button_text: 'Refer a Property', button_link: '#refer-property', button2_text: 'View properties', button2_link: '/property-on-lease', theme: 'navy' },
    { tag: 'Master Franchise', icon: '👑', title: 'Own a City or State Territory', subtitle: 'Become a master franchisee, appoint sub-franchisees and earn from every outlet in your area.', button_text: 'Explore Master Franchise', button_link: '/master-franchise', theme: 'purple' },
    { tag: 'For Brands', icon: '🏗️', title: 'Franchise Your Business With Experts', subtitle: 'Brand positioning, franchise model, ROI, SOPs, marketing and sales support — all under one roof.', button_text: 'Book Free Consultation', button_link: '/brand-consulting', theme: 'teal' },
    { tag: 'Franchise Loan', icon: '🏦', title: 'Funding Up to ₹50 Lakhs', subtitle: 'Get your franchise financed through partner banks, NBFCs and government schemes. Quick approval, minimal paperwork.', button_text: 'Check Eligibility', button_link: '/franchise-loan', theme: 'green' },
  ].forEach((sl, i) => insert('slides', { ...sl, sort: i }));
}
// commission categories (partner programme)
if (get('SELECT COUNT(*) c FROM commission_categories').c === 0) {
  insert('commission_categories', { slug: 'investor_referral', name: 'Refer Investor', icon: '👤', rate_type: 'percent', rate: 5, base_label: 'of franchise fee', public_text: 'Up to 5% of franchise fee', description: 'Refer someone who wants to buy a franchise. Commission is paid when they buy a franchise through FranchiseDukan.', sort: 1 });
  insert('commission_categories', { slug: 'property_referral', name: 'Refer Property on Lease', icon: '🏬', rate_type: 'percent', rate: 100, base_label: 'of one month rent', public_text: 'Up to 1 month rent', description: 'Refer a shop or commercial space. Commission is paid when it is leased to a franchise brand through FranchiseDukan.', sort: 2 });
}
// consulting FAQs (added in a later version)
if (!get("SELECT id FROM faqs WHERE page='consulting' LIMIT 1")) {
  [['Which businesses can be franchised?', 'Any business with a proven, profitable outlet and a process that can be repeated — food, retail, salons, education, services and more. We assess your business first and tell you honestly if it is ready.'],
   ['How long does it take to launch a franchise?', 'Typically 6–12 weeks to build the model, documents and marketing kit, after which we start investor lead generation and sales.'],
   ['Do you also find franchisees for us?', 'Yes. Your brand is listed on FranchiseDukan and promoted to verified investors. Our team qualifies leads and supports you until the deal closes.'],
   ['How are consulting fees charged?', 'We share a fixed-scope proposal after the first free consultation. Sales support can also be offered on a success-fee basis.']
  ].forEach(([q, a], i) => insert('faqs', { question: q, answer: a, page: 'consulting', sort: i }));
}

}
setup();

// ---------- persistence support (see lib/persist.js) ----------
const changes = () => Number(db.prepare('SELECT total_changes() c').get().c);
// consistent copy of the database as a Buffer
function snapshot() {
  const tmp = DB_FILE + '.snap';
  try { fs.unlinkSync(tmp); } catch (e) {}
  db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
  const buf = fs.readFileSync(tmp); try { fs.unlinkSync(tmp); } catch (e) {}
  return buf;
}
// replace the live database with a saved copy, then apply any new migrations
function load(buf) {
  db.close();
  for (const f of [DB_FILE, DB_FILE + '-wal', DB_FILE + '-shm']) { try { fs.unlinkSync(f); } catch (e) {} }
  fs.writeFileSync(DB_FILE, buf);
  open();
  setup();
}
module.exports = { get db() { return db; }, all, get, run, insert, update, columns, changes, snapshot, load, DB_FILE, startJournal, takeJournal, replay };
