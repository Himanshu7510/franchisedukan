// Commission partner programme helpers
const { all, get } = require('./db');

const CATEGORY_TYPES = ['investor_referral', 'property_referral'];
const STAGES = { new: 'Submitted', contacted: 'In progress', interested: 'In progress', meeting: 'Meeting fixed', negotiation: 'Negotiation', converted: 'Deal closed', lost: 'Not converted' };
const PAYOUT = { na: '—', pending: 'Pending', approved: 'Approved', paid: 'Paid' };

const categories = (activeOnly = true) => all(`SELECT * FROM commission_categories ${activeOnly ? 'WHERE active=1' : ''} ORDER BY sort, id`);
const category = slug => get('SELECT * FROM commission_categories WHERE slug=?', slug);

// effective rate for a partner + category: partner override, else category default
function rateFor(partner, slug) {
  const cat = category(slug); if (!cat) return null;
  const override = partner ? (slug === 'investor_referral' ? partner.investor_pct : slug === 'property_referral' ? partner.property_pct : null) : null;
  const custom = override !== null && override !== undefined && override !== '';
  return { ...cat, rate: custom ? Number(override) : Number(cat.rate || 0), custom };
}

// amount from deal value and rate
function calcAmount(rateType, rate, dealValue) {
  if (rateType === 'fixed') return Math.round(Number(rate) || 0);
  if (!dealValue || !rate) return 0;
  return Math.round(Number(dealValue) * Number(rate) / 100);
}

const fmtRate = (rateType, rate, base) => rateType === 'fixed' ? '₹' + Number(rate || 0).toLocaleString('en-IN') + ' fixed' : Number(rate || 0) + '%' + (base ? ' ' + base : '');

// find a partner by any phone format (matches last 10 digits)
function partnerByPhone(phone) {
  const d = String(phone || '').replace(/\D/g, '').slice(-10);
  if (d.length !== 10) return null;
  return all('SELECT * FROM partners WHERE active=1').find(p => String(p.phone || '').replace(/\D/g, '').slice(-10) === d) || null;
}

function partnerStats(pid) {
  const rows = all('SELECT type, status, commission_status, commission_amount FROM leads WHERE partner_id=?', pid);
  const sum = f => rows.filter(f).reduce((a, r) => a + (r.commission_amount || 0), 0);
  return {
    total: rows.length,
    converted: rows.filter(r => r.status === 'converted').length,
    paid: sum(r => r.commission_status === 'paid'),
    approved: sum(r => r.commission_status === 'approved'),
    pending: sum(r => r.commission_status === 'pending'),
    byType: Object.fromEntries(CATEGORY_TYPES.map(t => [t, { count: rows.filter(r => r.type === t).length, converted: rows.filter(r => r.type === t && r.status === 'converted').length, earned: sum(r => r.type === t && ['approved', 'paid'].includes(r.commission_status)) }])),
  };
}

const maskPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.length >= 6 ? d.slice(0, 2) + 'X'.repeat(Math.max(0, d.length - 5)) + d.slice(-3) : p || ''; };

module.exports = { CATEGORY_TYPES, STAGES, PAYOUT, categories, category, rateFor, calcAmount, fmtRate, partnerByPhone, partnerStats, maskPhone };
