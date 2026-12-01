const express = require('express');
const router = express.Router();
const { all, get, run, insert } = require('../lib/db');
const H = require('../lib/helpers');
const { notifyLead } = require('../lib/notify');
const upload = require('../lib/upload');

const BRAND_SQL = `SELECT b.*, c.name AS category, c.slug AS cat_slug, c.icon AS cat_icon,
  (SELECT ROUND(AVG(rating),1) FROM reviews r WHERE r.brand_id=b.id AND r.status='approved') AS rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.brand_id=b.id AND r.status='approved') AS review_count
  FROM brands b LEFT JOIN categories c ON c.id=b.category_id`;

// ---------- simple anti-spam: honeypot + rate limit ----------
const hits = new Map();
function spamGuard(req, res, next) {
  if (req.body && req.body.website_url) return res.redirect('/thank-you'); // honeypot filled → bot
  const key = req.ip; const now = Date.now();
  const arr = (hits.get(key) || []).filter(t => now - t < 10 * 60 * 1000);
  if (arr.length >= 15) return res.status(429).send('Too many submissions. Please try again later.');
  arr.push(now); hits.set(key, arr); next();
}

function clean(v, n = 500) { return v === undefined || v === null ? null : String(v).trim().slice(0, n) || null; }

async function createLead(req, type, extra = {}) {
  const b = req.body || {};
  const known = ['name', 'phone', 'email', 'state', 'city', 'investment', 'message', 'type', 'brand_id', 'property_id', 'resale_id', 'referrer_name', 'referrer_phone', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid', 'referrer', 'landing_page', 'page_url', 'website_url', 'redirect'];
  const data = {};
  Object.keys(b).forEach(k => { if (known.includes(k)) return; const v = Array.isArray(b[k]) ? b[k].join(', ') : b[k]; if (typeof v === 'string' && v.trim()) data[k] = v.trim().slice(0, 1000); });
  const ua = req.get('user-agent') || '';
  const lead = {
    type, name: clean(b.name, 120), phone: clean(b.phone, 20), email: clean(b.email, 160), state: clean(b.state, 60), city: clean(b.city, 60),
    brand_id: Number(b.brand_id) || null, property_id: Number(b.property_id) || null, resale_id: Number(b.resale_id) || null,
    investment: clean(b.investment, 60), message: clean(b.message, 2000), data: JSON.stringify({ ...data, ...(extra.data || {}) }),
    referrer_name: clean(b.referrer_name, 120), referrer_phone: clean(b.referrer_phone, 20),
    utm_source: clean(b.utm_source, 100), utm_medium: clean(b.utm_medium, 100), utm_campaign: clean(b.utm_campaign, 150), utm_term: clean(b.utm_term, 150), utm_content: clean(b.utm_content, 150),
    gclid: clean(b.gclid, 200), fbclid: clean(b.fbclid, 200), referrer: clean(b.referrer, 300), landing_page: clean(b.landing_page, 300), page_url: clean(b.page_url || req.get('referer'), 300),
    device: /mobile/i.test(ua) ? 'Mobile' : /tablet|ipad/i.test(ua) ? 'Tablet' : 'Desktop', ip: req.ip,
    commission_status: ['investor_referral', 'property_referral'].includes(type) ? 'pending' : 'na',
    ...extra.fields,
  };
  if (!lead.utm_source && !lead.referrer) lead.utm_source = 'direct';
  if (['investor_referral', 'property_referral'].includes(type)) {
    const C = require('../lib/commission');
    const partner = C.partnerByPhone(lead.referrer_phone);
    const r = C.rateFor(partner, type);
    if (partner) lead.partner_id = partner.id;
    if (r && r.rate_type === 'percent') lead.commission_pct = r.rate; else if (r && r.rate_type === 'fixed') lead.commission_amount = r.rate;
    if (type === 'property_referral' && Number(b.rent) > 0 && r && r.rate_type === 'percent') { lead.deal_value = Number(b.rent); lead.commission_amount = C.calcAmount('percent', r.rate, lead.deal_value); }
  }
  lead.id = insert('leads', lead);
  notifyLead(lead).catch(e => console.error('notify', e.message)); // async, don't block user
  return lead;
}

function done(req, res, type) {
  if (req.xhr || (req.get('accept') || '').includes('application/json')) return res.json({ ok: true, redirect: '/thank-you?type=' + type });
  res.redirect('/thank-you?type=' + type);
}

function meta(title, description, extra = {}) { return { title, description, ...extra }; }

// ---------- HOME ----------
router.get('/', (req, res) => {
  const featured = all(`${BRAND_SQL} WHERE b.status='approved' AND b.featured=1 ORDER BY b.id DESC LIMIT 8`);
  const trending = all(`${BRAND_SQL} WHERE b.status='approved' ORDER BY b.trending DESC, b.views DESC LIMIT 6`);
  const topRated = all(`${BRAND_SQL} WHERE b.status='approved' ORDER BY rating DESC NULLS LAST, b.success_rate DESC LIMIT 4`);
  const catCounts = all(`SELECT c.*, (SELECT COUNT(*) FROM brands b WHERE b.category_id=c.id AND b.status='approved') n,
    (SELECT MIN(investment_min) FROM brands b WHERE b.category_id=c.id AND b.status='approved') min_inv,
    (SELECT GROUP_CONCAT(name, ' · ') FROM (SELECT name FROM brands b WHERE b.category_id=c.id AND b.status='approved' ORDER BY featured DESC, success_rate DESC LIMIT 2)) top
    FROM categories c WHERE active=1 ORDER BY sort`);
  const properties = all(`SELECT * FROM properties WHERE status='approved' ORDER BY featured DESC, id DESC LIMIT 3`);
  const resales = all(`SELECT * FROM resales WHERE status='approved' ORDER BY featured DESC, id DESC LIMIT 3`);
  const testimonials = all('SELECT * FROM testimonials WHERE active=1 ORDER BY sort');
  const faqs = all("SELECT * FROM faqs WHERE active=1 AND page='home' ORDER BY sort");
  const posts = all("SELECT * FROM posts WHERE status='published' ORDER BY id DESC LIMIT 3");
  const reviewStats = get("SELECT ROUND(AVG(rating),1) avg, COUNT(*) n FROM reviews WHERE status='approved'");
  const lenders = all('SELECT * FROM lenders WHERE active=1 ORDER BY sort');
  const slides = all('SELECT * FROM slides WHERE active=1 ORDER BY sort, id');
  const oppCount = t => get("SELECT COUNT(*) n FROM brands WHERE status='approved' AND opportunity_types LIKE ?", '%' + t + '%').n;
  const opp = { unit: get("SELECT COUNT(*) n FROM brands WHERE status='approved'").n, master: oppCount('Master Franchise'), distributor: oppCount('Distributorship'), resale: get("SELECT COUNT(*) n FROM resales WHERE status='approved'").n };
  res.render('pages/home', { slides, opp, featured, trending, topRated, catCounts, properties, resales, testimonials, faqs, posts, reviewStats, lenders, meta: meta(res.locals.s.seo_title, res.locals.s.seo_description) });
});

// ---------- BRAND LISTING ----------
router.get('/franchises', (req, res) => {
  const { q, category, investment, model, state, sort } = req.query;
  const where = ["b.status='approved'"]; const p = [];
  if (q) { where.push('(b.name LIKE ? OR b.tagline LIKE ? OR c.name LIKE ? OR b.description LIKE ?)'); p.push(...Array(4).fill('%' + q + '%')); }
  if (category) { where.push('c.slug=?'); p.push(category); }
  if (model) { where.push('b.model=?'); p.push(model); }
  if (req.query.type) { where.push('b.opportunity_types LIKE ?'); p.push('%' + req.query.type + '%'); }
  if (state) { where.push("(b.states_served LIKE ? OR b.states_served LIKE '%Pan India%')"); p.push('%' + state + '%'); }
  const range = H.INVESTMENT_RANGES.find(r => r.key === investment);
  if (range) { where.push('b.investment_min < ? AND COALESCE(b.investment_max,b.investment_min) >= ?'); p.push(range.max, range.min); }
  const order = { rating: 'rating DESC NULLS LAST', success: 'b.success_rate DESC', low: 'b.investment_min ASC', high: 'b.investment_min DESC', outlets: 'b.outlets DESC', new: 'b.id DESC' }[sort] || 'b.featured DESC, b.verified DESC, b.success_rate DESC';
  const brands = all(`${BRAND_SQL} WHERE ${where.join(' AND ')} ORDER BY ${order}`, ...p);
  const cat = category ? get('SELECT * FROM categories WHERE slug=?', category) : null;
  const title = cat ? `${cat.name} Franchise Opportunities in India` : 'Franchise Opportunities in India';
  res.render('pages/brands', { brands, cat, meta: meta(`${title} | ${res.locals.s.site_name}`, `Compare ${brands.length}+ ${cat ? cat.name + ' ' : ''}franchise brands by investment, ROI, ratings, success rate and growth. Enquire free.`) });
});
router.get('/category/:slug', (req, res) => res.redirect(301, '/franchises?category=' + encodeURIComponent(req.params.slug)));

router.get('/franchise/:slug', (req, res, next) => {
  const brand = get(`${BRAND_SQL} WHERE b.slug=? AND b.status='approved'`, req.params.slug);
  if (!brand) return next();
  run('UPDATE brands SET views=views+1 WHERE id=?', brand.id);
  const reviews = all("SELECT * FROM reviews WHERE brand_id=? AND status='approved' ORDER BY id DESC", brand.id);
  const dist = [5, 4, 3, 2, 1].map(st => ({ st, n: reviews.filter(r => r.rating === st).length }));
  const similar = all(`${BRAND_SQL} WHERE b.status='approved' AND b.category_id=? AND b.id<>? LIMIT 3`, brand.category_id, brand.id);
  const growth = H.parseGrowth(brand.growth_data);
  const enquiries = get('SELECT COUNT(*) n FROM leads WHERE brand_id=?', brand.id).n;
  res.render('pages/brand', { brand, reviews, dist, similar, growth, enquiries, meta: meta(brand.meta_title || `${brand.name} Franchise – Cost, Investment, ROI & Reviews`, brand.meta_description || `${brand.name} franchise: investment ${H.lakhs(brand.investment_min)}–${H.lakhs(brand.investment_max)}, ${brand.outlets} outlets, ${brand.success_rate}% success rate. Read reviews & enquire free.`, { image: brand.cover || brand.logo }) });
});

router.post('/franchise/:id/review', spamGuard, (req, res) => {
  const brand = get('SELECT id, slug FROM brands WHERE id=?', Number(req.params.id));
  if (!brand) return res.redirect('/franchises');
  const rating = Math.min(5, Math.max(1, Number(req.body.rating) || 5));
  insert('reviews', { brand_id: brand.id, name: clean(req.body.name, 80), city: clean(req.body.city, 60), phone: clean(req.body.phone, 20), rating, title: clean(req.body.title, 120), comment: clean(req.body.comment, 1500), is_franchisee: req.body.is_franchisee ? 1 : 0, status: 'pending' });
  req.session.flash = { type: 'success', msg: 'Thank you! Your review will appear after verification.' };
  res.redirect('/franchise/' + brand.slug + '#reviews');
});

// ---------- COMPARE BRANDS ----------
router.get('/compare', (req, res) => {
  const ids = String(req.query.ids || '').split(',').map(Number).filter(Boolean).slice(0, 4);
  const found = ids.length ? all(`${BRAND_SQL} WHERE b.status='approved' AND b.id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
  const brands = ids.map(id => found.find(b => b.id === id)).filter(Boolean);
  const options = all(`SELECT b.id, b.name, c.name category FROM brands b LEFT JOIN categories c ON c.id=b.category_id WHERE b.status='approved' ORDER BY c.name, b.name`);
  const title = brands.length > 1 ? brands.map(b => b.name).join(' vs ') + ' – Franchise Comparison' : 'Compare Franchise Brands Side by Side';
  res.render('pages/compare', { brands, options, meta: meta(title + ' | ' + res.locals.s.site_name, 'Compare franchise brands on investment, fees, royalty, ROI, ratings, success rate, growth and support — side by side, free.', { noindex: brands.length > 0 }) });
});

// ---------- LIST YOUR BRAND ----------
router.get('/list-your-brand', (req, res) => {
  const faqs = all("SELECT * FROM faqs WHERE active=1 AND page IN ('home','brand') ORDER BY sort LIMIT 4");
  res.render('pages/list-brand', { faqs, meta: meta('List Your Franchise Brand for Free | ' + res.locals.s.site_name, 'List your franchise brand for free and get verified investor leads across India. Pay only a success fee when a deal closes.') });
});
router.post('/list-your-brand', upload.single('logo'), spamGuard, async (req, res) => {
  const b = req.body;
  let slug = H.slugify(b.brand_name); if (get('SELECT id FROM brands WHERE slug=?', slug)) slug += '-' + Date.now().toString(36);
  const brandId = insert('brands', {
    name: clean(b.brand_name, 120), slug, tagline: clean(b.tagline, 160), category_id: Number(b.category_id) || null, logo: req.file ? '/uploads/' + req.file.filename : null,
    description: clean(b.description, 5000) ? '<p>' + H.esc(b.description) + '</p>' : null,
    investment_min: Number(b.investment_min) || null, investment_max: Number(b.investment_max) || null, franchise_fee: Number(b.franchise_fee) || null, royalty: clean(b.royalty, 60),
    area_min: Number(b.area_min) || null, area_max: Number(b.area_max) || null, outlets: Number(b.outlets) || 0, cities: Number(b.cities_count) || 0, established: Number(b.established) || null,
    model: clean(b.model, 40) || 'FOFO', opportunity_types: [].concat(b.opportunity_types || ['Unit Franchise']).join(', ').slice(0, 120), revenue_share: clean(b.revenue_share, 200), master_fee: Number(b.master_fee) || null, distributor_investment: Number(b.distributor_investment) || null, distributor_margin: clean(b.distributor_margin, 60), states_served: clean(b.states_served, 300), owner_name: clean(b.name, 120), owner_phone: clean(b.phone, 20), owner_email: clean(b.email, 160), website: clean(b.website_link, 200), status: 'pending',
  });
  await createLead(req, 'list_brand', { fields: { brand_id: brandId, message: `Brand: ${b.brand_name}` } });
  done(req, res, 'list_brand');
});

// ---------- GENERIC LEAD ENDPOINT ----------
const ALLOWED = ['brand_consulting', 'master_franchise', 'distributorship', 'better_offer', 'find_investor', 'invest', 'brand_enquiry', 'loan', 'resale_enquiry', 'property_enquiry', 'investor_referral', 'property_referral', 'partner', 'expert', 'investor', 'contact'];
router.post('/lead', spamGuard, async (req, res) => {
  const type = ALLOWED.includes(req.body.type) ? req.body.type : 'contact';
  if (!req.body.name || !req.body.phone) {
    if (req.xhr) return res.status(400).json({ ok: false, error: 'Name and phone are required' });
    req.session.flash = { type: 'error', msg: 'Please enter your name and phone number.' };
    return res.redirect(req.get('referer') || '/');
  }
  await createLead(req, type);
  done(req, res, type);
});

// ---------- FRANCHISE LOAN ----------
router.get('/franchise-loan', (req, res) => {
  const lenders = all('SELECT * FROM lenders WHERE active=1 ORDER BY sort');
  const brands = all("SELECT id, name FROM brands WHERE status='approved' ORDER BY name");
  const faqs = all("SELECT * FROM faqs WHERE active=1 AND page IN ('loan') ORDER BY sort");
  res.render('pages/loan', { lenders, brands, faqs, meta: meta('Franchise Business Loan – Up to ₹50 Lakhs | ' + res.locals.s.site_name, 'Apply for a franchise business loan through partner banks & NBFCs. Check EMI, eligibility and documents. Quick approval.') });
});

// ---------- RESELL ----------
router.get('/resell-franchise', (req, res) => {
  const { state, city } = req.query; const w = ["status='approved'"]; const p = [];
  if (state) { w.push('state=?'); p.push(state); } if (city) { w.push('city LIKE ?'); p.push('%' + city + '%'); }
  const resales = all(`SELECT * FROM resales WHERE ${w.join(' AND ')} ORDER BY featured DESC, id DESC`, ...p);
  res.render('pages/resell', { resales, meta: meta('Resell Franchise – Buy & Sell Running Franchise Outlets | ' + res.locals.s.site_name, 'Sell your running franchise outlet or buy an established franchise business with existing customers and revenue.') });
});
router.get('/resale/:slug', (req, res, next) => {
  const item = get("SELECT * FROM resales WHERE slug=? AND status='approved'", req.params.slug);
  if (!item) return next();
  res.render('pages/resale-detail', { item, meta: meta(`${item.title} in ${item.city} | Resale Franchise`, H.strip(item.description)) });
});
router.post('/resell-franchise', upload.single('image'), spamGuard, async (req, res) => {
  const b = req.body;
  const title = clean(b.title, 150) || `${b.brand_name} franchise for sale in ${b.city}`;
  let slug = H.slugify(title + '-' + (b.city || '')); if (get('SELECT id FROM resales WHERE slug=?', slug)) slug += '-' + Date.now().toString(36);
  const id = insert('resales', { title, slug, brand_name: clean(b.brand_name, 120), image: req.file ? '/uploads/' + req.file.filename : null, state: clean(b.state, 60), city: clean(b.city, 60), locality: clean(b.locality, 100), asking_price: Number(b.asking_price) || null, monthly_revenue: Number(b.monthly_revenue) || null, monthly_profit: Number(b.monthly_profit) || null, running_since: Number(b.running_since) || null, area_sqft: Number(b.area_sqft) || null, reason: clean(b.reason, 300), description: clean(b.message, 3000), seller_name: clean(b.name, 120), seller_phone: clean(b.phone, 20), seller_email: clean(b.email, 160), status: 'pending' });
  await createLead(req, 'resell', { fields: { resale_id: id } });
  done(req, res, 'resell');
});

// ---------- PROPERTY ON LEASE ----------
router.get('/property-on-lease', (req, res) => {
  const { state, city, type } = req.query; const w = ["status='approved'"]; const p = [];
  if (state) { w.push('state=?'); p.push(state); } if (city) { w.push('city LIKE ?'); p.push('%' + city + '%'); } if (type) { w.push('type=?'); p.push(type); }
  const properties = all(`SELECT * FROM properties WHERE ${w.join(' AND ')} ORDER BY featured DESC, id DESC`, ...p);
  const cities = all("SELECT state, city, COUNT(*) n FROM properties WHERE status='approved' GROUP BY state, city ORDER BY n DESC");
  res.render('pages/property', { properties, cities, meta: meta('Commercial Property on Lease for Franchise | ' + res.locals.s.site_name, 'Find shops, kiosks and commercial spaces on lease for your franchise, or list your property and earn commission.') });
});
router.get('/property/:slug', (req, res, next) => {
  const item = get("SELECT * FROM properties WHERE slug=? AND status='approved'", req.params.slug);
  if (!item) return next();
  res.render('pages/property-detail', { item, meta: meta(`${item.title}, ${item.city} – ${item.type} on Lease`, H.strip(item.description)) });
});
router.post('/property-on-lease', upload.single('image'), spamGuard, async (req, res) => {
  const b = req.body;
  const title = clean(b.title, 150) || `${b.ptype || 'Shop'} on lease in ${b.locality ? b.locality + ', ' : ''}${b.city}`;
  let slug = H.slugify(title); if (get('SELECT id FROM properties WHERE slug=?', slug)) slug += '-' + Date.now().toString(36);
  const id = insert('properties', { title, slug, type: clean(b.ptype, 40), image: req.file ? '/uploads/' + req.file.filename : null, state: clean(b.state, 60), city: clean(b.city, 60), locality: clean(b.locality, 100), address: clean(b.address, 300), area_sqft: Number(b.area_sqft) || null, floor: clean(b.floor, 30), frontage: clean(b.frontage, 30), rent: Number(b.rent) || null, deposit: Number(b.deposit) || null, suitable_for: clean(b.suitable_for, 200), description: clean(b.message, 3000), owner_name: clean(b.name, 120), owner_phone: clean(b.phone, 20), owner_email: clean(b.email, 160), status: 'pending' });
  await createLead(req, 'property_listing', { fields: { property_id: id } });
  done(req, res, 'property_listing');
});

// ---------- EARN COMMISSION ----------
router.get('/earn-commission', (req, res) => {
  const brands = all("SELECT id, name FROM brands WHERE status='approved' ORDER BY name");
  res.render('pages/commission', { brands, meta: meta('Earn Commission – Refer Investors & Properties | ' + res.locals.s.site_name, 'Refer a franchise investor or list a commercial property and earn commission on every successful deal with FranchiseDukan.') });
});

// ---------- MASTER FRANCHISE / DISTRIBUTORSHIP ----------
const OPP_PAGES = {
  'master-franchise': { type: 'Master Franchise', lead: 'master_franchise', title: 'Master Franchise Opportunities in India', key: 'master_text' },
  distributorship: { type: 'Distributorship', lead: 'distributorship', title: 'Distributorship Opportunities in India', key: 'distributor_text' },
};
Object.entries(OPP_PAGES).forEach(([slug, o]) => {
  router.get('/' + slug, (req, res) => {
    const brands = all(`${BRAND_SQL} WHERE b.status='approved' AND b.opportunity_types LIKE ? ORDER BY b.featured DESC, b.success_rate DESC`, '%' + o.type + '%');
    res.render('pages/opportunity', { o, slug, brands, meta: meta(`${o.title} | ${res.locals.s.site_name}`, res.locals.s[o.key]) });
  });
});

// ---------- BRAND BUILDING CONSULTING ----------
router.get('/brand-consulting', (req, res) => {
  const faqs = all("SELECT * FROM faqs WHERE active=1 AND page='consulting' ORDER BY sort");
  const schema = { '@context': 'https://schema.org', '@type': 'Service', name: res.locals.s.consulting_title, provider: { '@type': 'Organization', name: res.locals.s.site_name }, areaServed: 'IN', hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Franchise consulting', itemListElement: H.CONSULTING.map(c => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: c.title, description: c.desc } })) } };
  res.render('pages/consulting', { faqs, schema, meta: meta('Brand Building & Franchise Consulting Services | ' + res.locals.s.site_name, res.locals.s.consulting_text) });
});

// ---------- INVESTORS ----------
router.get('/find-investor', (req, res) => res.render('pages/find-investor', { meta: meta('Find Investors for Your Brand or Business | ' + res.locals.s.site_name, res.locals.s.find_investor_text) }));
router.get('/invest', (req, res) => {
  const brands = all(`${BRAND_SQL} WHERE b.status='approved' ORDER BY rating DESC NULLS LAST, b.success_rate DESC LIMIT 6`);
  res.render('pages/invest', { brands, meta: meta('Invest in the Right Franchise Brand | ' + res.locals.s.site_name, res.locals.s.invest_text) });
});

// ---------- BLOG / PAGES ----------
router.get('/blog', (req, res) => {
  const posts = all("SELECT * FROM posts WHERE status='published' ORDER BY id DESC");
  res.render('pages/blog', { posts, meta: meta('Franchise Insights & Guides | ' + res.locals.s.site_name, 'Guides on choosing a franchise, franchise loans, ROI and growing your brand through franchising.') });
});
router.get('/blog/:slug', (req, res, next) => {
  const post = get("SELECT * FROM posts WHERE slug=? AND status='published'", req.params.slug);
  if (!post) return next();
  const more = all("SELECT * FROM posts WHERE status='published' AND id<>? ORDER BY id DESC LIMIT 3", post.id);
  res.render('pages/post', { post, more, meta: meta(post.meta_title || post.title, post.meta_description || post.excerpt, { image: post.image, type: 'article' }) });
});
router.get('/about', (req, res) => {
  const testimonials = all('SELECT * FROM testimonials WHERE active=1 ORDER BY sort');
  res.render('pages/about', { testimonials, meta: meta('About Us | ' + res.locals.s.site_name, H.strip(res.locals.s.about_content)) });
});
router.get('/contact', (req, res) => res.render('pages/contact', { meta: meta('Contact Us | ' + res.locals.s.site_name, `Call ${res.locals.s.phone} or send us a message. We help brands and investors across India.`) }));
router.get('/page/:slug', (req, res, next) => {
  const page = get('SELECT * FROM pages WHERE slug=? AND active=1', req.params.slug);
  if (!page) return next();
  res.render('pages/page', { page, meta: meta(page.meta_title || page.title + ' | ' + res.locals.s.site_name, page.meta_description || H.strip(page.content)) });
});
router.get('/thank-you', (req, res) => res.render('pages/thanks', { type: req.query.type || 'contact', meta: meta('Thank You | ' + res.locals.s.site_name, '', { noindex: true }) }));

router.get('/favicon.ico', (req, res) => res.redirect(301, H.settings().favicon || '/img/favicon.png'));

// ---------- SEO ----------
router.get('/robots.txt', (req, res) => {
  const s = res.locals.s; res.type('text/plain').send((s.robots_txt || 'User-agent: *\nAllow: /\n') + `\nSitemap: ${(s.site_url || '').replace(/\/$/, '')}/sitemap.xml\n`);
});
router.get('/sitemap.xml', (req, res) => {
  const base = (res.locals.s.site_url || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const urls = ['/', '/compare', '/brand-consulting', '/franchises', '/master-franchise', '/distributorship', '/find-investor', '/invest', '/list-your-brand', '/franchise-loan', '/resell-franchise', '/property-on-lease', '/earn-commission', '/blog', '/about', '/contact'].map(u => ({ u, p: u === '/' ? '1.0' : '0.8' }));
  all("SELECT slug FROM categories WHERE active=1").forEach(r => urls.push({ u: '/franchises?category=' + r.slug, p: '0.7' }));
  all("SELECT slug, created_at FROM brands WHERE status='approved'").forEach(r => urls.push({ u: '/franchise/' + r.slug, p: '0.9', d: r.created_at }));
  all("SELECT slug FROM properties WHERE status='approved'").forEach(r => urls.push({ u: '/property/' + r.slug, p: '0.6' }));
  all("SELECT slug FROM resales WHERE status='approved'").forEach(r => urls.push({ u: '/resale/' + r.slug, p: '0.6' }));
  all("SELECT slug, created_at FROM posts WHERE status='published'").forEach(r => urls.push({ u: '/blog/' + r.slug, p: '0.7', d: r.created_at }));
  all("SELECT slug FROM pages WHERE active=1").forEach(r => urls.push({ u: '/page/' + r.slug, p: '0.3' }));
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(x => `<url><loc>${base}${x.u.replace(/&/g, '&amp;')}</loc>${x.d ? `<lastmod>${x.d.slice(0, 10)}</lastmod>` : ''}<priority>${x.p}</priority></url>`).join('\n')}\n</urlset>`);
});

module.exports = router;
module.exports.BRAND_SQL = BRAND_SQL;
