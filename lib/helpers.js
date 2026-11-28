const { all, run } = require('./db');

let cache = null;
function settings() {
  if (!cache) { cache = {}; all('SELECT key, value FROM settings').forEach(r => (cache[r.key] = r.value)); }
  return cache;
}
function saveSettings(obj) {
  for (const [k, v] of Object.entries(obj)) run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', k, v ?? '');
  cache = null;
}

const STATES = ['Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Andaman & Nicobar', 'Chandigarh', 'Dadra & Nagar Haveli and Daman & Diu', 'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];

const INVESTMENT_RANGES = [
  { key: 'u5', label: 'Under ₹5 Lakhs', min: 0, max: 5 },
  { key: '5-10', label: '₹5 – 10 Lakhs', min: 5, max: 10 },
  { key: '10-25', label: '₹10 – 25 Lakhs', min: 10, max: 25 },
  { key: '25-50', label: '₹25 – 50 Lakhs', min: 25, max: 50 },
  { key: '50+', label: '₹50 Lakhs +', min: 50, max: 100000 },
];

const MODELS = [
  { key: 'FOFO', label: 'FOFO', desc: 'Franchise Owned, Franchise Operated — you invest and run the outlet yourself.' },
  { key: 'FOCO', label: 'FOCO', desc: 'Franchise Owned, Company Operated — you invest, the brand runs it for you.' },
  { key: 'FOFO + Revenue Share', label: 'FOFO + Revenue Share', desc: 'You own and operate; the brand takes an agreed share of revenue instead of a fixed royalty.' },
  { key: 'FOCO + Revenue Share', label: 'FOCO + Revenue Share', desc: 'You invest, the brand operates, and you earn a fixed share of revenue every month.' },
];
const CONSULTING = [
  { icon: '🎯', title: 'Brand Positioning & Identity', desc: 'Define what makes your brand different and build an identity investors trust.', points: ['Market & competitor research', 'Brand story, logo & visual identity', 'Value proposition for franchisees'] },
  { icon: '🧩', title: 'Franchise Business Model Development', desc: 'Turn your business into a repeatable, scalable franchise model.', points: ['FOFO / FOCO / revenue-share design', 'Unit, master & distributor structure', 'Territory & expansion planning'] },
  { icon: '📊', title: 'Franchise Investment & ROI Structuring', desc: 'Price your franchise right with clear, believable numbers.', points: ['Franchise fee & royalty structure', 'Unit economics & payback period', 'Investor-ready financial model'] },
  { icon: '📑', title: 'Franchise Documentation & SOP Development', desc: 'Everything a franchisee needs to run your brand the same way, everywhere.', points: ['Franchise agreement & disclosure docs', 'Operations manual & SOPs', 'Training & audit checklists'] },
  { icon: '📣', title: 'Franchise Marketing & Lead Generation', desc: 'Reach serious investors with campaigns that bring qualified enquiries.', points: ['Franchise brochure & pitch deck', 'Meta & Google lead campaigns', 'Listing & promotion on FranchiseDukan'] },
  { icon: '🚀', title: 'Franchise Sales & Expansion Support', desc: 'Convert enquiries into signed franchisees and open outlets faster.', points: ['Lead qualification & follow-up', 'Investor meetings & deal closure', 'Site selection & launch support'] },
];
const OPPORTUNITIES = ['Unit Franchise', 'Master Franchise', 'Distributorship'];
const LEAD_TYPES = {
  brand_enquiry: 'Franchise Enquiry',
  master_franchise: 'Master Franchise Enquiry',
  distributorship: 'Distributorship Enquiry',
  better_offer: 'Better Offer Request',
  find_investor: 'Find Investor (Brand)',
  brand_consulting: 'Brand Building Consulting',
  invest: 'Invest in a Brand',
  list_brand: 'Brand Listing',
  loan: 'Franchise Loan',
  resell: 'Resell Franchise',
  resale_enquiry: 'Resale Enquiry',
  property_listing: 'Property for Lease',
  property_enquiry: 'Property Enquiry',
  investor_referral: 'Investor Referral (Commission)',
  property_referral: 'Property Referral (Commission)',
  partner: 'Partner Registration',
  expert: 'Ask Our Experts',
  investor: 'Investor Registration',
  contact: 'Contact Form',
};
const LEAD_STATUSES = ['new', 'contacted', 'interested', 'meeting', 'negotiation', 'converted', 'lost'];

function slugify(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'item';
}
function inr(n) {
  if (n === null || n === undefined || n === '') return '—';
  return '₹' + Number(n).toLocaleString('en-IN');
}
function lakhs(n) {
  if (n === null || n === undefined || n === '') return '—';
  n = Number(n);
  if (n >= 100) return '₹' + (n / 100).toFixed(n % 100 ? 1 : 0) + ' Cr';
  return '₹' + (n % 1 ? n.toFixed(1) : n) + ' L';
}
function money(n) { // rupees -> short
  n = Number(n || 0);
  if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (n >= 1e5) return '₹' + (n / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';
  return inr(n);
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function strip(html, n = 160) { const t = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
function parseGrowth(str) {
  return String(str || '').split(',').map(p => p.split(':')).filter(p => p.length === 2 && p[0].trim()).map(([y, v]) => ({ year: y.trim(), value: Number(v) || 0 }));
}
function spark(str, w = 120, h = 34) {
  const d = parseGrowth(str); if (d.length < 2) return '';
  const max = Math.max(...d.map(x => x.value)), min = Math.min(...d.map(x => x.value));
  const pts = d.map((x, i) => [i * (w / (d.length - 1)), h - 3 - ((x.value - min) / (max - min || 1)) * (h - 6)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"><path d="${line} L${w} ${h} L0 ${h} Z" class="spark-fill"/><path d="${line}" class="spark-line" pathLength="1"/></svg>`;
}
function growthPct(str) {
  const d = parseGrowth(str); if (d.length < 2 || !d[0].value) return null;
  const years = d.length - 1; const cagr = Math.pow(d[d.length - 1].value / d[0].value, 1 / years) - 1;
  return Math.round(cagr * 100);
}
function stars(r) {
  r = Number(r) || 0; let s = '';
  for (let i = 1; i <= 5; i++) s += `<i class="star ${r >= i ? 'on' : r >= i - 0.5 ? 'half' : ''}">★</i>`;
  return s;
}
function timeAgo(d) {
  const s = (Date.now() - new Date(d.replace(' ', 'T') + 'Z').getTime()) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago'; return Math.floor(s / 86400) + 'd ago';
}

const ICONS = {
  food: '<path d="M7 2v8a3 3 0 0 0 3 3v9M10 2v6M4 2v6a3 3 0 0 0 3 3M17 2c-2 2-3 5-3 8h3v12"/>',
  retail: '<path d="M6 7h12l-1 13H7L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  beauty: '<path d="M12 3c3 4 5 6.5 5 10a5 5 0 0 1-10 0c0-3.5 2-6 5-10Z"/>',
  education: '<path d="m2 9 10-5 10 5-10 5L2 9Z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  auto: '<path d="M5 16h14M3 16v-4l2-5h14l2 5v4"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  health: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  services: '<path d="M14 7a4 4 0 1 0-5 5l-6 6 2 2 6-6a4 4 0 0 0 5-5l-2 2-2-2 2-2Z"/>',
  bakery: '<path d="M4 13a8 5 0 0 1 16 0v5H4v-5Z"/><path d="M8 9v4M12 8v5M16 9v4"/>',
  default: '<rect x="4" y="4" width="16" height="16" rx="3"/>',
};
function icon(name, size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.default}</svg>`;
}

module.exports = { CONSULTING, MODELS, OPPORTUNITIES, settings, saveSettings, STATES, INVESTMENT_RANGES, LEAD_TYPES, LEAD_STATUSES, slugify, inr, lakhs, money, esc, strip, parseGrowth, spark, growthPct, stars, timeAgo, icon };
