// Commission partner portal: /partner
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { all, get, run, insert, update } = require('../lib/db');
const C = require('../lib/commission');
const { notifyLead } = require('../lib/notify');

const meta = (res, title) => ({ title: title + ' | ' + res.locals.s.site_name, description: 'Commission partner dashboard', noindex: true });
const clean = (v, n = 200) => (v === undefined || v === null ? null : String(v).trim().slice(0, n) || null);
const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

// ---------- auth ----------
const hits = new Map();
router.get('/login', (req, res) => {
  if (req.session.partner) return res.redirect('/partner');
  res.render('partner/login', { error: null, sent: req.query.sent, cats: C.categories(), meta: meta(res, 'Partner Login') });
});
router.post('/login', (req, res) => {
  const k = req.ip, t = Date.now(); const arr = (hits.get(k) || []).filter(x => t - x < 15 * 60 * 1000);
  const fail = msg => res.status(401).render('partner/login', { error: msg, sent: null, cats: C.categories(), meta: meta(res, 'Partner Login') });
  if (arr.length >= 10) return fail('Too many attempts. Please try again in 15 minutes.');
  const id = String(req.body.login || '').trim().toLowerCase();
  let p = id.includes('@') ? get('SELECT * FROM partners WHERE lower(email)=?', id) : C.partnerByPhone(id);
  if (p && !p.active) p = null;
  if (!p || !p.password || !bcrypt.compareSync(String(req.body.password || ''), p.password)) { arr.push(t); hits.set(k, arr); return fail('Invalid mobile/email or password. Contact us if you need access.'); }
  update('partners', p.id, { last_login: now() });
  req.session.partner = { id: p.id, name: p.name };
  res.redirect('/partner');
});
router.get('/logout', (req, res) => { if (req.session) req.session.partner = null; res.redirect('/partner/login'); });

// ---------- protected ----------
router.use((req, res, next) => {
  const sp = req.session.partner; if (!sp) return res.redirect('/partner/login');
  const p = get('SELECT * FROM partners WHERE id=? AND active=1', sp.id);
  if (!p) { req.session.partner = null; return res.redirect('/partner/login'); }
  req.partner = p; res.locals.partner = p; res.locals.C = C; next();
});

router.get('/', (req, res) => {
  const p = req.partner;
  const type = C.CATEGORY_TYPES.includes(req.query.type) ? req.query.type : '';
  const pay = ['pending', 'approved', 'paid'].includes(req.query.payout) ? req.query.payout : '';
  const w = ['partner_id=?'], prm = [p.id];
  if (type) { w.push('l.type=?'); prm.push(type); }
  if (pay) { w.push('l.commission_status=?'); prm.push(pay); }
  const rows = all(`SELECT l.id, l.type, l.name, l.phone, l.city, l.state, l.status, l.commission_status, l.commission_amount, l.commission_pct, l.deal_value, l.paid_at, l.payout_ref, l.created_at, l.data, b.name brand_name FROM leads l LEFT JOIN brands b ON b.id=l.brand_id WHERE ${w.join(' AND ')} ORDER BY l.id DESC LIMIT 300`, ...prm);
  const rates = Object.fromEntries(C.CATEGORY_TYPES.map(t => [t, C.rateFor(p, t)]));
  // last 6 months earnings (approved + paid), by paid date or last update
  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push({ key: d.toISOString().slice(0, 7), label: d.toLocaleString('en-IN', { month: 'short' }), paid: 0, approved: 0 }); }
  all("SELECT commission_status, commission_amount, COALESCE(paid_at, updated_at, created_at) d FROM leads WHERE partner_id=? AND commission_status IN ('approved','paid')", p.id).forEach(r => {
    const m = months.find(x => x.key === String(r.d || '').slice(0, 7)); if (m) m[r.commission_status] += r.commission_amount || 0;
  });
  res.render('partner/dashboard', { rows, rates, stats: C.partnerStats(p.id), months, type, pay, cats: C.categories(), states: require('../lib/helpers').STATES, brands: all("SELECT id, name FROM brands WHERE status='approved' ORDER BY name"), msg: req.query.ok, meta: meta(res, 'Partner Dashboard') });
});

// submit a referral from the dashboard
router.post('/refer', async (req, res) => {
  const p = req.partner, b = req.body;
  const type = C.CATEGORY_TYPES.includes(b.type) ? b.type : null;
  if (!type || !clean(b.name) || !/^[0-9+\s]{10,15}$/.test(String(b.phone || ''))) return res.redirect('/partner?err=1#new-referral');
  const r = C.rateFor(p, type);
  const data = {};
  ['property_type', 'area_sqft', 'locality', 'rent'].forEach(k => { if (clean(b[k])) data[k] = clean(b[k]); });
  const lead = {
    type, name: clean(b.name, 120), phone: clean(b.phone, 20), email: clean(b.email, 160), state: clean(b.state, 60), city: clean(b.city, 60),
    brand_id: Number(b.brand_id) || null, investment: clean(b.investment, 60), message: clean(b.message, 2000), data: JSON.stringify(data),
    referrer_name: p.name, referrer_phone: p.phone, partner_id: p.id,
    commission_status: 'pending', commission_pct: r && r.rate_type === 'percent' ? r.rate : null,
    commission_amount: r && r.rate_type === 'fixed' ? r.rate : 0,
    utm_source: 'partner-portal', device: /mobile/i.test(req.get('user-agent') || '') ? 'Mobile' : 'Desktop', ip: req.ip,
  };
  if (type === 'property_referral' && Number(b.rent) > 0 && r && r.rate_type === 'percent') { lead.deal_value = Number(b.rent); lead.commission_amount = C.calcAmount('percent', r.rate, lead.deal_value); }
  lead.id = insert('leads', lead);
  notifyLead(lead).catch(e => console.error('notify', e.message));
  res.redirect('/partner?ok=1');
});

router.get('/profile', (req, res) => res.render('partner/profile', { msg: req.query.ok, err: req.query.err, meta: meta(res, 'My Profile & Payout Details') }));
router.post('/profile', (req, res) => {
  const b = req.body, upd = {};
  ['name', 'city', 'state', 'upi_id', 'bank_name', 'account_name', 'account_number', 'ifsc', 'pan'].forEach(k => { if (b[k] !== undefined) upd[k] = clean(b[k], 120); });
  if (upd.ifsc) upd.ifsc = upd.ifsc.toUpperCase(); if (upd.pan) upd.pan = upd.pan.toUpperCase();
  if (!upd.name) delete upd.name;
  update('partners', req.partner.id, upd);
  if (upd.name) req.session.partner.name = upd.name;
  res.redirect('/partner/profile?ok=1');
});
router.post('/password', (req, res) => {
  const p = req.partner;
  if (!bcrypt.compareSync(String(req.body.current || ''), p.password)) return res.redirect('/partner/profile?err=current#password');
  if (String(req.body.password || '').length < 8) return res.redirect('/partner/profile?err=short#password');
  update('partners', p.id, { password: bcrypt.hashSync(String(req.body.password), 10) });
  res.redirect('/partner/profile?ok=pw#password');
});

module.exports = router;
