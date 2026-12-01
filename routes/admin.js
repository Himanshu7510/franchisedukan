const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { all, get, run, insert, update, columns } = require('../lib/db');
const H = require('../lib/helpers');
const R = require('../lib/resources');
const upload = require('../lib/upload');
const { notifyLead, sendEmail, sendWhatsApp } = require('../lib/notify');

// ---------------- auth ----------------
const loginHits = new Map();
router.get('/login', (req, res) => res.render('admin/login', { error: null }));
router.post('/login', (req, res) => {
  const k = req.ip, now = Date.now(); const arr = (loginHits.get(k) || []).filter(t => now - t < 15 * 60 * 1000);
  if (arr.length >= 10) return res.render('admin/login', { error: 'Too many attempts. Try again in 15 minutes.' });
  const u = get('SELECT * FROM admins WHERE email=? AND active=1', String(req.body.email || '').trim().toLowerCase());
  if (!u || !bcrypt.compareSync(String(req.body.password || ''), u.password)) { arr.push(now); loginHits.set(k, arr); return res.render('admin/login', { error: 'Invalid email or password' }); }
  req.session.admin = { id: u.id, name: u.name, email: u.email, role: u.role, state: u.state, city: u.city }; res.redirect('/admin');
});
router.get('/logout', (req, res) => { req.session = null; res.redirect('/admin/login'); });

router.use((req, res, next) => {
  if (!req.session.admin) return res.redirect('/admin/login');
  res.locals.admin = req.session.admin;
  res.locals.R = R;
  res.locals.path = req.path;
  res.locals.counts = {
    newLeads: get("SELECT COUNT(*) n FROM leads WHERE status='new'" + scopeSql(req.session.admin).sql, ...scopeSql(req.session.admin).p).n,
    pendingBrands: get("SELECT COUNT(*) n FROM brands WHERE status='pending'").n,
    pendingReviews: get("SELECT COUNT(*) n FROM reviews WHERE status='pending'").n,
    pendingProps: get("SELECT COUNT(*) n FROM properties WHERE status='pending'").n,
    pendingResales: get("SELECT COUNT(*) n FROM resales WHERE status='pending'").n,
  };
  next();
});
const isManager = a => a.role === 'manager';
function requireAdmin(req, res, next) { if (isManager(req.session.admin)) return res.status(403).render('admin/denied'); next(); }
function requireSuper(req, res, next) { if (req.session.admin.role !== 'superadmin') return res.status(403).render('admin/denied'); next(); }
function flash(req, type, msg) { req.session.flash = { type, msg }; }

// Division scoping: managers only see leads from their states/cities
function scopeSql(a, alias = '') {
  if (!a || !isManager(a)) return { sql: '', p: [] };
  const states = String(a.state || '').split(',').map(s => s.trim()).filter(Boolean);
  const cities = String(a.city || '').split(',').map(s => s.trim()).filter(Boolean);
  let sql = ''; const p = [];
  if (states.length) { sql += ` AND ${alias}state IN (${states.map(() => '?').join(',')})`; p.push(...states); } else sql += ' AND 1=0';
  if (cities.length) { sql += ` AND ${alias}city IN (${cities.map(() => '?').join(',')})`; p.push(...cities); }
  return { sql, p };
}

// ---------------- dashboard ----------------
router.get('/', (req, res) => {
  const sc = scopeSql(req.session.admin);
  const q = (sql, ...p) => get(sql + sc.sql, ...p, ...sc.p).n;
  const stats = {
    today: q("SELECT COUNT(*) n FROM leads WHERE date(created_at)=date('now')"),
    week: q("SELECT COUNT(*) n FROM leads WHERE created_at >= datetime('now','-7 days')"),
    month: q("SELECT COUNT(*) n FROM leads WHERE created_at >= datetime('now','-30 days')"),
    total: q('SELECT COUNT(*) n FROM leads WHERE 1=1'),
    converted: q("SELECT COUNT(*) n FROM leads WHERE status='converted'"),
    brands: get("SELECT COUNT(*) n FROM brands WHERE status='approved'").n,
    commissionPending: get("SELECT COALESCE(SUM(commission_amount),0) n FROM leads WHERE commission_status IN ('pending','approved')" + sc.sql, ...sc.p).n,
    commissionPaid: get("SELECT COALESCE(SUM(commission_amount),0) n FROM leads WHERE commission_status='paid'" + sc.sql, ...sc.p).n,
  };
  const days = all(`SELECT date(created_at) d, COUNT(*) n FROM leads WHERE created_at >= datetime('now','-13 days') ${sc.sql} GROUP BY d`, ...sc.p);
  const series = []; for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); series.push({ d, n: days.find(x => x.d === d)?.n || 0 }); }
  const byType = all(`SELECT type, COUNT(*) n FROM leads WHERE 1=1 ${sc.sql} GROUP BY type ORDER BY n DESC`, ...sc.p);
  const byState = all(`SELECT COALESCE(state,'Unknown') state, COUNT(*) n FROM leads WHERE 1=1 ${sc.sql} GROUP BY state ORDER BY n DESC LIMIT 8`, ...sc.p);
  const bySource = all(`SELECT COALESCE(utm_source,'direct') src, COUNT(*) n FROM leads WHERE 1=1 ${sc.sql} GROUP BY src ORDER BY n DESC LIMIT 8`, ...sc.p);
  const byStatus = all(`SELECT status, COUNT(*) n FROM leads WHERE 1=1 ${sc.sql} GROUP BY status`, ...sc.p);
  const recent = all(`SELECT l.*, b.name brand_name FROM leads l LEFT JOIN brands b ON b.id=l.brand_id WHERE 1=1 ${scopeSql(req.session.admin, 'l.').sql} ORDER BY l.id DESC LIMIT 8`, ...sc.p);
  const topBrands = all("SELECT b.name, b.slug, b.views, (SELECT COUNT(*) FROM leads l WHERE l.brand_id=b.id) leads FROM brands b WHERE b.status='approved' ORDER BY leads DESC, views DESC LIMIT 6");
  const demo = JSON.parse(H.settings().demo_ids || '{}'); const hasDemo = Object.values(demo).some(a => a && a.length);
  const s = H.settings(); const setup = { email: s.notify_email_enabled === '1' && s.smtp_user, whatsapp: s.notify_whatsapp_enabled === '1' && s.wa_access_token, ga: s.ga4_id || s.gtm_id, pixel: s.meta_pixel_id, gsc: s.google_site_verification };
  res.render('admin/dashboard', { stats, series, byType, byState, bySource, byStatus, recent, topBrands, hasDemo, setup, title: 'Dashboard' });
});

router.post('/demo/purge', requireSuper, (req, res) => {
  const demo = JSON.parse(H.settings().demo_ids || '{}');
  for (const [t, ids] of Object.entries(demo)) if (ids && ids.length && R[t]) run(`DELETE FROM ${t} WHERE id IN (${ids.map(Number).join(',')})`);
  if (demo.brands?.length) run(`DELETE FROM reviews WHERE brand_id IN (${demo.brands.map(Number).join(',')})`);
  H.saveSettings({ demo_ids: '{}' });
  flash(req, 'success', 'Sample data removed. Add your real brands from Brands → Add new.');
  res.redirect('/admin');
});

// ---------------- leads ----------------
function leadFilters(req, skipStatus) {
  const f = req.query; const w = ['1=1']; const p = [];
  if (f.type) { w.push('l.type=?'); p.push(f.type); }
  if (f.status && !skipStatus) { w.push('l.status=?'); p.push(f.status); }
  if (f.state) { w.push('l.state=?'); p.push(f.state); }
  if (f.city) { w.push('l.city LIKE ?'); p.push('%' + f.city + '%'); }
  if (f.source) { w.push("COALESCE(l.utm_source,'direct')=?"); p.push(f.source); }
  if (f.brand) { w.push('l.brand_id=?'); p.push(Number(f.brand)); }
  if (f.assigned) { w.push('l.assigned_to=?'); p.push(Number(f.assigned)); }
  if (f.priority) { w.push('l.priority=?'); p.push(f.priority); }
  if (f.from) { w.push('date(l.created_at)>=?'); p.push(f.from); }
  if (f.to) { w.push('date(l.created_at)<=?'); p.push(f.to); }
  if (f.q) { w.push('(l.name LIKE ? OR l.phone LIKE ? OR l.email LIKE ? OR l.message LIKE ?)'); p.push(...Array(4).fill('%' + f.q + '%')); }
  if (f.followup === 'due') { w.push("l.follow_up IS NOT NULL AND date(l.follow_up)<=date('now') AND l.status NOT IN ('converted','lost')"); }
  const sc = scopeSql(req.session.admin, 'l.');
  return { where: w.join(' AND ') + sc.sql, p: [...p, ...sc.p] };
}
router.get('/leads', (req, res) => {
  const { where, p } = leadFilters(req);
  const page = Math.max(1, Number(req.query.page) || 1), per = 30;
  const total = get(`SELECT COUNT(*) n FROM leads l WHERE ${where}`, ...p).n;
  const leads = all(`SELECT l.*, b.name brand_name, a.name assignee FROM leads l LEFT JOIN brands b ON b.id=l.brand_id LEFT JOIN admins a ON a.id=l.assigned_to WHERE ${where} ORDER BY l.id DESC LIMIT ${per} OFFSET ${(page - 1) * per}`, ...p);
  const sources = all("SELECT DISTINCT COALESCE(utm_source,'direct') s FROM leads ORDER BY s").map(r => r.s);
  const team = all('SELECT id, name FROM admins WHERE active=1');
  const sf = leadFilters(req, true);
  const statusCounts = all(`SELECT l.status, COUNT(*) n FROM leads l WHERE ${sf.where} GROUP BY l.status`, ...sf.p);
  res.render('admin/leads', { leads, total, page, per, sources, team, statusCounts, title: 'Leads' });
});
router.get('/leads.csv', (req, res) => {
  const { where, p } = leadFilters(req);
  const rows = all(`SELECT l.*, b.name brand_name FROM leads l LEFT JOIN brands b ON b.id=l.brand_id WHERE ${where} ORDER BY l.id DESC`, ...p);
  const cols = ['id', 'created_at', 'type', 'status', 'priority', 'name', 'phone', 'email', 'state', 'city', 'brand_name', 'investment', 'message', 'data', 'referrer_name', 'referrer_phone', 'commission_amount', 'commission_status', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'gclid', 'fbclid', 'referrer', 'landing_page', 'page_url', 'device', 'follow_up'];
  const escv = v => { v = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="leads-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send('﻿' + cols.join(',') + '\n' + rows.map(r => cols.map(c => escv(c === 'type' ? H.LEAD_TYPES[r.type] || r.type : r[c])).join(',')).join('\n'));
});
router.post('/leads/bulk', (req, res) => {
  const ids = [].concat(req.body.ids || []).map(Number).filter(Boolean);
  if (ids.length) {
    const sc = scopeSql(req.session.admin);
    if (req.body.action === 'delete' && !isManager(req.session.admin)) run(`DELETE FROM leads WHERE id IN (${ids.join(',')})`);
    else if (H.LEAD_STATUSES.includes(req.body.action)) run(`UPDATE leads SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id IN (${ids.join(',')}) ${sc.sql}`, req.body.action, ...sc.p);
    else if (req.body.action === 'assign' && req.body.assign_to) run(`UPDATE leads SET assigned_to=? WHERE id IN (${ids.join(',')}) ${sc.sql}`, Number(req.body.assign_to), ...sc.p);
    flash(req, 'success', `${ids.length} lead(s) updated`);
  }
  res.redirect(req.get('referer') || '/admin/leads');
});
function loadLead(req) {
  const sc = scopeSql(req.session.admin, 'l.');
  return get(`SELECT l.*, b.name brand_name, b.slug brand_slug, p.title property_title, p.slug property_slug, r.title resale_title, r.slug resale_slug FROM leads l LEFT JOIN brands b ON b.id=l.brand_id LEFT JOIN properties p ON p.id=l.property_id LEFT JOIN resales r ON r.id=l.resale_id WHERE l.id=? ${sc.sql}`, Number(req.params.id), ...sc.p);
}
router.get('/leads/:id', (req, res, next) => {
  const lead = loadLead(req); if (!lead) return next();
  const notes = all('SELECT * FROM lead_notes WHERE lead_id=? ORDER BY id DESC', lead.id);
  const notifs = all('SELECT * FROM notifications WHERE lead_id=? ORDER BY id DESC', lead.id);
  const team = all('SELECT id, name, role, state FROM admins WHERE active=1');
  const dupes = lead.phone ? all('SELECT id, type, created_at, status FROM leads WHERE phone=? AND id<>? ORDER BY id DESC LIMIT 10', lead.phone, lead.id) : [];
  if (lead.status === 'new') { /* opened = still new until status changed */ }
  const C = require('../lib/commission');
  const partners = all('SELECT id, name, phone, investor_pct, property_pct FROM partners ORDER BY name');
  const partner = lead.partner_id ? get('SELECT * FROM partners WHERE id=?', lead.partner_id) : null;
  const rate = C.CATEGORY_TYPES.includes(lead.type) ? C.rateFor(partner, lead.type) : null;
  const partnerRates = Object.fromEntries(partners.map(p => [p.id, C.rateFor(p, lead.type)]));
  res.render('admin/lead', { lead, notes, notifs, team, dupes, partners, partner, rate, partnerRates, defaultRate: C.rateFor(null, lead.type), data: JSON.parse(lead.data || '{}'), title: 'Lead #' + lead.id });
});
router.post('/leads/:id', (req, res, next) => {
  const lead = loadLead(req); if (!lead) return next();
  const b = req.body; const upd = {};
  ['status', 'priority', 'commission_status'].forEach(k => { if (b[k] !== undefined) upd[k] = b[k]; });
  if (b.assigned_to !== undefined) upd.assigned_to = Number(b.assigned_to) || null;
  if (b.partner_id !== undefined) upd.partner_id = Number(b.partner_id) || null;
  if (b.deal_value !== undefined) upd.deal_value = b.deal_value === '' ? null : Number(b.deal_value) || 0;
  if (b.commission_pct !== undefined) upd.commission_pct = b.commission_pct === '' ? null : Number(b.commission_pct);
  if (b.commission_amount !== undefined) upd.commission_amount = b.commission_amount === '' && upd.deal_value && upd.commission_pct !== null ? Math.round(upd.deal_value * upd.commission_pct / 100) : Number(b.commission_amount) || 0;
  if (b.payout_ref !== undefined) upd.payout_ref = String(b.payout_ref).trim().slice(0, 100) || null;
  if (b.commission_status === 'paid' && lead.commission_status !== 'paid') upd.paid_at = b.paid_at || new Date().toISOString().slice(0, 10);
  else if (b.paid_at !== undefined && b.commission_status === 'paid') upd.paid_at = b.paid_at || lead.paid_at;
  else if (b.commission_status && b.commission_status !== 'paid') upd.paid_at = null;
  if (b.follow_up !== undefined) upd.follow_up = b.follow_up || null;
  ['name', 'phone', 'email', 'state', 'city'].forEach(k => { if (b[k] !== undefined) upd[k] = b[k]; });
  upd.updated_at = new Date().toISOString().replace('T', ' ').slice(0, 19);
  update('leads', lead.id, upd);
  const changes = [];
  if (upd.status && upd.status !== lead.status) changes.push(`Status: ${lead.status} → ${upd.status}`);
  if (upd.commission_status && upd.commission_status !== lead.commission_status) changes.push(`Commission: ${lead.commission_status} → ${upd.commission_status}${upd.commission_amount ? ' (₹' + Number(upd.commission_amount).toLocaleString('en-IN') + ')' : ''}`);
  if (b.note && b.note.trim()) changes.push(b.note.trim());
  if (changes.length) insert('lead_notes', { lead_id: lead.id, admin_name: req.session.admin.name, note: changes.join(' · ') });
  flash(req, 'success', 'Lead updated');
  res.redirect('/admin/leads/' + lead.id);
});
router.post('/leads/:id/resend', async (req, res, next) => {
  const lead = loadLead(req); if (!lead) return next();
  await notifyLead(lead); flash(req, 'success', 'Notifications re-sent — see log below');
  res.redirect('/admin/leads/' + lead.id);
});
router.post('/leads/:id/delete', requireAdmin, (req, res) => {
  run('DELETE FROM leads WHERE id=?', Number(req.params.id)); run('DELETE FROM lead_notes WHERE lead_id=?', Number(req.params.id));
  flash(req, 'success', 'Lead deleted'); res.redirect('/admin/leads');
});

// ---------------- divisions (state / city) ----------------
router.get('/divisions', (req, res) => {
  const sc = scopeSql(req.session.admin);
  const states = all(`SELECT COALESCE(state,'Unknown') state, COUNT(*) total,
    SUM(status='new') new_, SUM(status='converted') converted,
    SUM(type='brand_enquiry') enquiry, SUM(type='loan') loan, SUM(type IN ('property_listing','property_enquiry','property_referral')) property,
    SUM(type IN ('resell','resale_enquiry')) resale, SUM(type='list_brand') brand, SUM(type IN ('investor_referral','property_referral','partner')) partner
    FROM leads WHERE 1=1 ${sc.sql} GROUP BY state ORDER BY total DESC`, ...sc.p);
  const selState = req.query.state || (states[0] && states[0].state);
  const cities = selState ? all(`SELECT COALESCE(city,'Unknown') city, COUNT(*) total, SUM(status='new') new_, SUM(status='converted') converted,
    SUM(type='brand_enquiry') enquiry, SUM(type='loan') loan, SUM(type IN ('property_listing','property_enquiry','property_referral')) property
    FROM leads WHERE COALESCE(state,'Unknown')=? ${sc.sql} GROUP BY city ORDER BY total DESC`, selState, ...sc.p) : [];
  const managers = all("SELECT name, state, city FROM admins WHERE role='manager' AND active=1");
  const propsByCity = all("SELECT state, city, COUNT(*) n, SUM(status='approved') live FROM properties GROUP BY state, city ORDER BY n DESC LIMIT 20");
  res.render('admin/divisions', { states, cities, selState, managers, propsByCity, title: 'Divisions (State / City)' });
});

// ---------------- commissions ----------------
router.get('/commissions', (req, res) => {
  const C = require('../lib/commission');
  const sc = scopeSql(req.session.admin, 'l.');
  const st = ['pending', 'approved', 'paid'].includes(req.query.status) ? req.query.status : '';
  const type = C.CATEGORY_TYPES.includes(req.query.type) ? req.query.type : '';
  const pid = Number(req.query.partner) || 0;
  const w = ["l.type IN ('investor_referral','property_referral')"], p = [];
  if (st) { w.push('l.commission_status=?'); p.push(st); }
  if (type) { w.push('l.type=?'); p.push(type); }
  if (pid) { w.push('l.partner_id=?'); p.push(pid); }
  const rows = all(`SELECT l.*, b.name brand_name, pt.name partner_name, pt.phone partner_phone FROM leads l LEFT JOIN brands b ON b.id=l.brand_id LEFT JOIN partners pt ON pt.id=l.partner_id WHERE ${w.join(' AND ')} ${sc.sql} ORDER BY l.id DESC LIMIT 500`, ...p, ...sc.p);
  const allRows = all(`SELECT l.commission_status, l.commission_amount FROM leads l WHERE l.type IN ('investor_referral','property_referral') ${pid ? 'AND l.partner_id=?' : ''} ${type ? 'AND l.type=?' : ''} ${sc.sql}`, ...(pid ? [pid] : []), ...(type ? [type] : []), ...sc.p);
  const sum = s2 => allRows.filter(r => r.commission_status === s2).reduce((a, r) => a + (r.commission_amount || 0), 0);
  const partners = all(`SELECT pt.id, pt.name, pt.phone, pt.city, pt.active, pt.investor_pct, pt.property_pct, pt.upi_id, pt.account_number,
      COUNT(l.id) refs, SUM(l.status='converted') closed,
      COALESCE(SUM(CASE WHEN l.commission_status='pending' THEN l.commission_amount END),0) pending,
      COALESCE(SUM(CASE WHEN l.commission_status='approved' THEN l.commission_amount END),0) approved,
      COALESCE(SUM(CASE WHEN l.commission_status='paid' THEN l.commission_amount END),0) paid
    FROM partners pt LEFT JOIN leads l ON l.partner_id=pt.id GROUP BY pt.id ORDER BY approved DESC, refs DESC`);
  const fees = all("SELECT l.id, l.name, l.city, l.commission_amount, l.commission_status, b.name brand_name FROM leads l LEFT JOIN brands b ON b.id=l.brand_id WHERE l.type='brand_enquiry' AND l.status='converted' ORDER BY l.id DESC LIMIT 50");
  res.render('admin/commissions', { rows, partners, cats: C.categories(false), C, st, type, pid, totals: { pending: sum('pending'), approved: sum('approved'), paid: sum('paid') }, fees, title: 'Commissions & Partners' });
});
router.post('/commissions/:id/pay', (req, res, next) => {
  const lead = loadLead(req); if (!lead) return next();
  const ref = String(req.body.payout_ref || '').trim().slice(0, 100) || null;
  update('leads', lead.id, { commission_status: 'paid', paid_at: new Date().toISOString().slice(0, 10), payout_ref: ref, updated_at: new Date().toISOString().replace('T', ' ').slice(0, 19) });
  insert('lead_notes', { lead_id: lead.id, admin_name: req.session.admin.name, note: 'Commission marked paid' + (lead.commission_amount ? ' (₹' + Number(lead.commission_amount).toLocaleString('en-IN') + ')' : '') + (ref ? ' · Ref ' + ref : '') });
  flash(req, 'success', 'Commission for lead #' + lead.id + ' marked as paid');
  res.redirect(req.get('referer') || '/admin/commissions');
});

// ---------------- notifications log ----------------
router.get('/notifications', requireAdmin, (req, res) => {
  const rows = all('SELECT * FROM notifications ORDER BY id DESC LIMIT 200');
  res.render('admin/notifications', { rows, title: 'Notification Log' });
});

// ---------------- settings ----------------
const SETTINGS = {
  general: { title: 'General & Contact', fields: [['site_name', 'Site name'], ['site_tagline', 'Tagline'], ['logo', 'Logo (header)', 'image'], ['logo_light', 'Logo (footer, light version)', 'image'], ['favicon', 'Favicon', 'image'], ['phone', 'Phone'], ['whatsapp_number', 'WhatsApp number (with country code, no +)', 'text', 'e.g. 917697339962 — used for WhatsApp buttons'], ['email', 'Public email'], ['address', 'Address', 'textarea'], ['business_hours', 'Business hours'], ['primary_color', 'Primary colour', 'color'], ['accent_color', 'Accent colour', 'color']] },
  social: { title: 'Social Media', fields: [['social_instagram', 'Instagram URL'], ['social_facebook', 'Facebook URL'], ['social_youtube', 'YouTube URL'], ['social_linkedin', 'LinkedIn URL'], ['social_x', 'X / Twitter URL'], ['social_telegram', 'Telegram URL']] },
  home: { title: 'Home Page Content', fields: [['hero_badge', 'Hero badge'], ['hero_title', 'Hero title', 'text', 'Wrap words in <span>…</span> to highlight in gold'], ['hero_subtitle', 'Hero subtitle', 'textarea'], ['hero_cta_primary', 'Primary button'], ['hero_cta_secondary', 'Secondary button'], ['stat_brands', 'Stat: brands'], ['stat_cities', 'Stat: cities'], ['stat_enquiries', 'Stat: enquiries'], ['stat_success', 'Stat: success rate %'], ['pricing_brand_title', 'Pricing – brand title'], ['pricing_brand_fee', 'Pricing – brand fee line'], ['pricing_brand_text', 'Pricing – brand text', 'textarea'], ['pricing_investor_title', 'Pricing – investor title'], ['pricing_investor_fee', 'Pricing – investor fee line'], ['pricing_investor_text', 'Pricing – investor text', 'textarea'], ['loan_title', 'Loan section title'], ['loan_text', 'Loan section text', 'textarea'], ['consulting_title', 'Brand consulting title'], ['consulting_text', 'Brand consulting intro', 'textarea'], ['commission_title', 'Commission title'], ['commission_text', 'Commission text', 'textarea'], ['cta_title', 'Bottom CTA title'], ['cta_text', 'Bottom CTA text', 'textarea'], ['about_content', 'About page content', 'richtext']] },
  seo: { title: 'SEO', fields: [['seo_title', 'Default meta title'], ['seo_description', 'Default meta description', 'textarea'], ['seo_keywords', 'Meta keywords'], ['og_image', 'Social share image (1200×630)', 'image'], ['site_url', 'Site URL', 'text', 'e.g. https://www.franchisedukan.com — used for canonical, sitemap & links in notifications'], ['robots_txt', 'robots.txt', 'textarea']] },
  tracking: { title: 'Tracking & Analytics', fields: [['ga4_id', 'Google Analytics 4 Measurement ID', 'text', 'e.g. G-XXXXXXXXXX'], ['gtm_id', 'Google Tag Manager ID', 'text', 'e.g. GTM-XXXXXXX'], ['meta_pixel_id', 'Meta (Facebook) Pixel ID', 'text', 'e.g. 123456789012345 — fires PageView, Lead (on form submit), Contact (WhatsApp/call click)'], ['google_site_verification', 'Google Search Console verification code', 'text', 'Only the content="…" value of the HTML tag method'], ['bing_site_verification', 'Bing Webmaster verification code'], ['custom_head_code', 'Custom code in <head>', 'code'], ['custom_body_code', 'Custom code after <body>', 'code']] },
  notifications: { title: 'Lead Notifications', fields: [
    ['notify_email_enabled', 'Send email alert for every lead', 'bool'], ['notify_emails', 'Alert emails (comma separated)'], ['smtp_host', 'SMTP host', 'text', 'Gmail: smtp.gmail.com · Hostinger: smtp.hostinger.com · Zoho: smtp.zoho.in'], ['smtp_port', 'SMTP port'], ['smtp_secure', 'Use SSL (port 465)', 'bool'], ['smtp_user', 'SMTP username / email'], ['smtp_pass', 'SMTP password / app password', 'password'], ['smtp_from', 'From name & email'],
    ['notify_whatsapp_enabled', 'Send WhatsApp alert for every lead', 'bool'], ['wa_admin_numbers', 'Alert WhatsApp numbers (comma separated, with 91)'], ['wa_phone_number_id', 'WhatsApp Cloud API – Phone number ID'], ['wa_access_token', 'WhatsApp Cloud API – Permanent access token', 'password'], ['wa_template_name', 'Approved template name for alerts', 'text', 'Template body with 5 variables: {{1}} type {{2}} name {{3}} phone {{4}} location {{5}} message. Leave blank to send plain text (only works within 24h of last chat).'], ['wa_template_lang', 'Template language code', 'text', 'e.g. en or en_US'],
    ['autoreply_email_enabled', 'Send thank-you email to the person', 'bool'], ['autoreply_whatsapp_enabled', 'Send thank-you WhatsApp to the person', 'bool'], ['wa_autoreply_template', 'Thank-you template name', 'text', 'Template with {{1}} = name'],
    ['webhook_url', 'Webhook URL (Zapier / Make / Google Sheets / CRM)', 'text', 'Every lead is POSTed as JSON to this URL']] },
};
router.get('/settings', requireAdmin, (req, res) => res.redirect('/admin/settings/general'));
router.get('/settings/:group', requireAdmin, (req, res, next) => {
  const g = SETTINGS[req.params.group]; if (!g) return next();
  res.render('admin/settings', { group: req.params.group, g, groups: SETTINGS, title: 'Settings – ' + g.title });
});
router.post('/settings/:group', requireAdmin, upload.any(), (req, res, next) => {
  const g = SETTINGS[req.params.group]; if (!g) return next();
  const out = {};
  g.fields.forEach(([k, , type]) => {
    if (type === 'bool') out[k] = req.body[k] ? '1' : '0';
    else if (type === 'image') { const f = (req.files || []).find(x => x.fieldname === k); if (f) out[k] = '/uploads/' + f.filename; else if (req.body[k + '_url'] !== undefined) out[k] = req.body[k + '_url']; }
    else if (type === 'password') { if (req.body[k]) out[k] = req.body[k]; }
    else if (req.body[k] !== undefined) out[k] = req.body[k];
  });
  H.saveSettings(out);
  flash(req, 'success', 'Settings saved');
  res.redirect('/admin/settings/' + req.params.group);
});
router.post('/settings-test/:channel', requireAdmin, async (req, res) => {
  const s = H.settings(); let r;
  if (req.params.channel === 'email') r = await sendEmail(String(s.notify_emails).split(',')[0].trim(), 'FranchiseDukan test email', 'Email notifications are working ✅', null, null);
  else { const to = String(s.wa_admin_numbers).split(',')[0].trim(); r = s.wa_template_name ? await sendWhatsApp(to, '', null, { name: s.wa_template_name, params: ['Test', 'Test Lead', '9999999999', 'Raipur, Chhattisgarh', 'This is a test'] }) : await sendWhatsApp(to, 'FranchiseDukan: WhatsApp notifications are working ✅', null); }
  flash(req, r.ok ? 'success' : 'error', r.ok ? 'Test sent successfully ✅' : 'Failed: ' + String(r.error).slice(0, 300));
  res.redirect('/admin/settings/notifications');
});

// ---------------- profile ----------------
router.get('/profile', (req, res) => res.render('admin/profile', { title: 'My Profile' }));
router.post('/profile', (req, res) => {
  const u = get('SELECT * FROM admins WHERE id=?', req.session.admin.id);
  if (!bcrypt.compareSync(req.body.current || '', u.password)) { flash(req, 'error', 'Current password is incorrect'); return res.redirect('/admin/profile'); }
  if (!req.body.password || req.body.password.length < 8) { flash(req, 'error', 'New password must be at least 8 characters'); return res.redirect('/admin/profile'); }
  update('admins', u.id, { password: bcrypt.hashSync(req.body.password, 10) });
  flash(req, 'success', 'Password changed'); res.redirect('/admin/profile');
});

// ---------------- generic CRUD ----------------
function resource(req, res, next) {
  const r = R[req.params.res]; if (!r) return next('route');
  if (isManager(req.session.admin)) return res.status(403).render('admin/denied');
  if (r.superOnly && req.session.admin.role !== 'superadmin') return res.status(403).render('admin/denied');
  req.r = r; res.locals.r = r; res.locals.resKey = req.params.res; next();
}
function lookups() {
  return { category_id: Object.fromEntries(all('SELECT id, name FROM categories').map(x => [x.id, x.name])), brand_id: Object.fromEntries(all('SELECT id, name FROM brands').map(x => [x.id, x.name])) };
}
router.get('/r/:res', resource, (req, res) => {
  const r = req.r, table = req.params.res; const w = ['1=1'], p = [];
  if (req.query.q && r.search) { w.push('(' + r.search.map(f => f + ' LIKE ?').join(' OR ') + ')'); r.search.forEach(() => p.push('%' + req.query.q + '%')); }
  (r.filters || []).forEach(f => { if (req.query[f]) { w.push(f + '=?'); p.push(req.query[f]); } });
  const cols = table === 'admins' ? 'id,name,email,role,state,city,active' : table === 'partners' ? 'id,name,phone,email,city,investor_pct,property_pct,active' : '*';
  const rows = all(`SELECT ${cols} FROM ${table} WHERE ${w.join(' AND ')} ORDER BY ${r.order} LIMIT 500`, ...p);
  res.render('admin/list', { rows, lk: lookups(), title: r.title });
});
router.get('/r/:res/new', resource, (req, res) => {
  const item = { active: 1, status: 'approved', loan_available: 1 };
  req.r.fields.forEach(f => { if (typeof req.query[f.name] === 'string' && f.type !== 'password') item[f.name] = req.query[f.name].slice(0, 200); });
  res.render('admin/form', { item, title: 'Add ' + req.r.singular });
});
router.get('/r/:res/:id', resource, (req, res, next) => {
  const item = get(`SELECT * FROM ${req.params.res} WHERE id=?`, Number(req.params.id)); if (!item) return next();
  delete item.password;
  if (req.params.res === 'partners') {
    const C = require('../lib/commission');
    return res.render('admin/form', { item, partnerExtra: { stats: C.partnerStats(item.id), loginUrl: (req.get('x-forwarded-proto') || req.protocol) + '://' + req.get('host') + '/partner/login', last: get('SELECT last_login FROM partners WHERE id=?', item.id).last_login }, title: 'Edit ' + req.r.singular });
  }
  const extra = req.params.res === 'brands' ? { leads: get('SELECT COUNT(*) n FROM leads WHERE brand_id=?', item.id).n, reviews: get('SELECT COUNT(*) n, ROUND(AVG(rating),1) avg FROM reviews WHERE brand_id=?', item.id) } : null;
  res.render('admin/form', { item, extra, title: 'Edit ' + req.r.singular });
});
router.post('/r/:res/:id', upload.any(), resource, (req, res) => {
  const r = req.r, table = req.params.res, id = req.params.id === 'new' ? null : Number(req.params.id);
  const cols = columns(table); const data = {};
  for (const f of r.fields) {
    if (!cols.includes(f.name)) continue;
    let v = req.body[f.name];
    if (f.type === 'checkbox') v = v ? 1 : 0;
    else if (f.type === 'number') v = v === '' || v === undefined ? null : Number(v);
    else if (f.type === 'image') { const file = (req.files || []).find(x => x.fieldname === f.name); if (file) v = '/uploads/' + file.filename; else if (req.body[f.name + '_remove']) v = null; else if (req.body[f.name + '_url'] !== undefined) v = req.body[f.name + '_url'] || null; else continue; }
    else if (f.type === 'password') { if (!v) continue; v = bcrypt.hashSync(v, 10); }
    else if (v === undefined) continue;
    data[f.name] = v;
  }
  if (['admins', 'partners'].includes(table) && data.email) data.email = String(data.email).trim().toLowerCase();
  if (table === 'partners') { if (data.email === '') data.email = null; if (data.phone) data.phone = String(data.phone).replace(/[^0-9+]/g, ''); }
  if (r.slugFrom && cols.includes('slug')) {
    let slug = H.slugify(data.slug || data[r.slugFrom]);
    const clash = get(`SELECT id FROM ${table} WHERE slug=? AND id<>?`, slug, id || 0); if (clash) slug += '-' + Date.now().toString(36);
    data.slug = slug;
  }
  try {
    if (id) update(table, id, data); else { if (['admins', 'partners'].includes(table) && !data.password) data.password = bcrypt.hashSync(Math.random().toString(36), 10); insert(table, data); }
    flash(req, 'success', r.singular + ' saved');
  } catch (e) { flash(req, 'error', 'Could not save: ' + e.message); return res.redirect(req.get('referer') || '/admin/r/' + table); }
  res.redirect('/admin/r/' + table);
});
router.post('/r/:res/:id/delete', resource, (req, res) => {
  const table = req.params.res, id = Number(req.params.id);
  if (table === 'admins' && id === req.session.admin.id) { flash(req, 'error', "You can't delete yourself"); return res.redirect('/admin/r/admins'); }
  run(`DELETE FROM ${table} WHERE id=?`, id);
  if (table === 'brands') run('DELETE FROM reviews WHERE brand_id=?', id);
  flash(req, 'success', 'Deleted'); res.redirect('/admin/r/' + table);
});
router.post('/r/:res/:id/status', resource, (req, res) => {
  const table = req.params.res; const cols = columns(table);
  if (cols.includes('status') && req.body.status) run(`UPDATE ${table} SET status=? WHERE id=?`, req.body.status, Number(req.params.id));
  if (req.body.toggle && cols.includes(req.body.toggle)) run(`UPDATE ${table} SET ${req.body.toggle}=1-COALESCE(${req.body.toggle},0) WHERE id=?`, Number(req.params.id));
  res.redirect(req.get('referer') || '/admin/r/' + table);
});

module.exports = router;
