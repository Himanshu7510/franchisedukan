// Lead notifications: Email (SMTP via nodemailer), WhatsApp (Meta WhatsApp Cloud API), Webhook (Zapier/Make/Google Sheets)
const nodemailer = require('nodemailer');
const { insert, get } = require('./db');
const { settings, LEAD_TYPES } = require('./helpers');

function log(lead_id, channel, recipient, status, response) {
  try { insert('notifications', { lead_id, channel, recipient, status, response: String(response || '').slice(0, 1000) }); } catch (e) { /* ignore */ }
}

function leadSummary(lead) {
  const s = settings();
  const brand = lead.brand_id ? get('SELECT name FROM brands WHERE id=?', lead.brand_id)?.name : '';
  const lines = [
    `New lead: ${LEAD_TYPES[lead.type] || lead.type}`,
    `Name: ${lead.name || '-'}`,
    `Phone: ${lead.phone || '-'}`,
    lead.email ? `Email: ${lead.email}` : '',
    (lead.city || lead.state) ? `Location: ${[lead.city, lead.state].filter(Boolean).join(', ')}` : '',
    brand ? `Brand: ${brand}` : '',
    lead.investment ? `Investment: ${lead.investment}` : '',
    lead.message ? `Message: ${lead.message}` : '',
    lead.utm_source ? `Source: ${lead.utm_source}/${lead.utm_medium || ''} ${lead.utm_campaign || ''}` : '',
    `View: ${(s.site_url || '').replace(/\/$/, '')}/admin/leads/${lead.id}`,
  ].filter(Boolean);
  return lines.join('\n');
}

function transport() {
  const s = settings();
  if (!s.smtp_host || !s.smtp_user) return null;
  return nodemailer.createTransport({ host: s.smtp_host, port: Number(s.smtp_port || 465), secure: s.smtp_secure === '1', auth: { user: s.smtp_user, pass: s.smtp_pass } });
}

async function sendEmail(to, subject, text, html, lead_id) {
  const t = transport();
  if (!t) { log(lead_id, 'email', to, 'skipped', 'SMTP not configured'); return { ok: false, error: 'SMTP not configured' }; }
  try {
    const info = await t.sendMail({ from: settings().smtp_from || settings().smtp_user, to, subject, text, html });
    log(lead_id, 'email', to, 'sent', info.messageId); return { ok: true };
  } catch (e) { log(lead_id, 'email', to, 'failed', e.message); return { ok: false, error: e.message }; }
}

async function sendWhatsApp(to, text, lead_id, template) {
  const s = settings();
  if (!s.wa_phone_number_id || !s.wa_access_token) { log(lead_id, 'whatsapp', to, 'skipped', 'WhatsApp API not configured'); return { ok: false, error: 'WhatsApp Cloud API not configured' }; }
  to = String(to).replace(/\D/g, '');
  if (to.length === 10) to = '91' + to;
  // Template messages work any time; free-form text only works within 24h of the user messaging you.
  const body = template
    ? { messaging_product: 'whatsapp', to, type: 'template', template: { name: template.name, language: { code: s.wa_template_lang || 'en' }, components: template.params ? [{ type: 'body', parameters: template.params.map(p => ({ type: 'text', text: String(p || '-').slice(0, 900) })) }] : [] } }
    : { messaging_product: 'whatsapp', to, type: 'text', text: { body: text.slice(0, 4000) } };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${s.wa_phone_number_id}/messages`, { method: 'POST', headers: { Authorization: `Bearer ${s.wa_access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.text();
    log(lead_id, 'whatsapp', to, r.ok ? 'sent' : 'failed', j); return { ok: r.ok, error: r.ok ? null : j };
  } catch (e) { log(lead_id, 'whatsapp', to, 'failed', e.message); return { ok: false, error: e.message }; }
}

async function sendWebhook(lead) {
  const url = settings().webhook_url;
  if (!url) return;
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...lead, type_label: LEAD_TYPES[lead.type] }) });
    log(lead.id, 'webhook', url, r.ok ? 'sent' : 'failed', r.status);
  } catch (e) { log(lead.id, 'webhook', url, 'failed', e.message); }
}

async function notifyLead(lead) {
  const s = settings();
  const text = leadSummary(lead);
  const subject = `🔔 New ${LEAD_TYPES[lead.type] || 'lead'} – ${lead.name || ''} ${lead.city ? '(' + lead.city + ')' : ''}`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px"><div style="background:#0F2B56;color:#fff;padding:16px 20px;border-radius:8px 8px 0 0"><b>FranchiseDukan</b> – New Lead</div><div style="border:1px solid #e5e7eb;border-top:0;padding:20px;border-radius:0 0 8px 8px">${text.split('\n').map(l => `<p style="margin:6px 0">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('')}</div></div>`;
  const jobs = [];
  if (s.notify_email_enabled === '1') {
    String(s.notify_emails || '').split(',').map(e => e.trim()).filter(Boolean).forEach(to => jobs.push(sendEmail(to, subject, text, html, lead.id)));
  }
  if (s.notify_whatsapp_enabled === '1') {
    String(s.wa_admin_numbers || '').split(',').map(e => e.trim()).filter(Boolean).forEach(to => {
      const tpl = s.wa_template_name ? { name: s.wa_template_name, params: [LEAD_TYPES[lead.type] || lead.type, lead.name, lead.phone, [lead.city, lead.state].filter(Boolean).join(', '), lead.message || lead.investment || '-'] } : null;
      jobs.push(sendWhatsApp(to, text, lead.id, tpl));
    });
  }
  // Auto-acknowledgement to the person who filled the form
  if (s.autoreply_email_enabled === '1' && lead.email) {
    jobs.push(sendEmail(lead.email, `Thank you for contacting ${s.site_name}`, `Hi ${lead.name},\n\nThank you for your enquiry. Our franchise expert will call you shortly.\n\n${s.site_name}\n${s.phone}`, null, lead.id));
  }
  if (s.autoreply_whatsapp_enabled === '1' && s.wa_autoreply_template && lead.phone) {
    jobs.push(sendWhatsApp(lead.phone, '', lead.id, { name: s.wa_autoreply_template, params: [lead.name] }));
  }
  jobs.push(sendWebhook(lead));
  await Promise.allSettled(jobs);
}

module.exports = { notifyLead, sendEmail, sendWhatsApp, leadSummary };
