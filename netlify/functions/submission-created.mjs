// Runs automatically on every verified Netlify Forms submission (the function name "submission-created" is the trigger).
// For the "fit-check" form it emails a formatted report through Resend (https://resend.com).
// Netlify environment variables (Project configuration → Environment variables):
//   RESEND_API_KEY  required, secret
//   FITCHECK_TO     recipient(s), comma-separated (default hello@aitechfutures.com)
//   FITCHECK_FROM   optional sender. Default "ATF fit check <onboarding@resend.dev>", which needs no DNS changes but
//                   can only deliver to the email address the Resend account was created with, so FITCHECK_TO must be
//                   that address. Once aitechfutures.com is verified in Resend, set e.g. "ATF website <fitcheck@aitechfutures.com>".

const TIERS = {
  strong: { label: 'Strong candidate', note: 'Clear need, good fit and momentum to act. Suggest a call to scope a pilot.' },
  promising: { label: 'Worth a conversation', note: 'Real reasons to look at monitoring, with a few things to firm up first.' },
  early: { label: 'Not yet', note: 'Monitoring may not pay its way yet. Worth staying in touch.' }
};

// Questions in the order they appear on the form, grouped for the report.
const SECTIONS = [
  ['Their operation', [
    ['sector', 'Organisation'],
    ['assets', 'Critical rotating machines on main site'],
    ['approach', 'Maintenance today'],
    ['systems', 'Systems already in place']
  ]],
  ['Need', [
    ['frequency', 'Unplanned downtime'],
    ['impact', 'Cost of an hour of downtime']
  ]],
  ['Site fit', [
    ['network', 'Connectivity near equipment'],
    ['data', 'Where data must stay']
  ]],
  ['Momentum', [
    ['owner', 'Who is driving it'],
    ['timing', 'Timescale'],
    ['pilot', 'Open to a small pilot']
  ]],
  ['What matters most to them', [
    ['outcomes', 'Top priorities']
  ]]
];

const C = { ink: '#121317', grey: '#666874', line: '#E4E5E9', soft: '#F3F3F3', blue: '#4F63B8', light: '#889CE7', black: '#000000' };
const FONT = "Montserrat,'Segoe UI',Arial,sans-serif";
const MONO = "'JetBrains Mono',Consolas,'Courier New',monospace";

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = (v) => String(v || '').split(';').map((x) => x.trim()).filter(Boolean);
const pct = (v) => Math.max(0, Math.min(100, parseInt(v, 10) || 0));

function scoreRow(label, value) {
  const v = pct(value);
  return `<tr>
  <td style="padding:6px 0;font:600 13px ${FONT};color:${C.ink};width:110px">${label}</td>
  <td style="padding:6px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse"><tr>
      ${v > 0 ? `<td width="${v}%" style="width:${v}%;background:${C.blue};height:10px;font-size:0;line-height:0;border-radius:2px">&nbsp;</td>` : ''}
      ${v < 100 ? `<td style="background:${C.line};height:10px;font-size:0;line-height:0">&nbsp;</td>` : ''}
    </tr></table>
  </td>
  <td style="padding:6px 0;font:700 13px ${MONO};color:${C.ink};width:44px;text-align:right">${v}%</td>
</tr>`;
}

function answerRow(label, value) {
  const items = list(value);
  const shown = items.length > 1
    ? items.map((x) => `<div style="padding:1px 0">• ${esc(x)}</div>`).join('')
    : esc(value) || 'Not answered';
  return `<tr>
  <td valign="top" style="padding:9px 16px 9px 0;border-top:1px solid ${C.line};font:500 13px/1.45 ${FONT};color:${C.grey};width:42%">${esc(label)}</td>
  <td valign="top" style="padding:9px 0;border-top:1px solid ${C.line};font:600 14px/1.45 ${FONT};color:${C.ink}">${shown}</td>
</tr>`;
}

function heading(text) {
  return `<p style="margin:28px 0 8px;font:600 11px ${MONO};letter-spacing:1.5px;text-transform:uppercase;color:${C.blue}">${esc(text)}</p>`;
}

export function buildEmail(d, submittedAt = new Date()) {
  const tier = TIERS[d.result_tier] || { label: d.result_tier || 'Unscored', note: '' };
  const contact = d.lead_type === 'Contact' && (d.name || d.email);
  const who = contact ? [d.name, d.company].filter(Boolean).join(', ') : 'anonymous';
  const when = submittedAt.toLocaleString('en-GB', { timeZone: 'Europe/London', dateStyle: 'full', timeStyle: 'short' });
  const subject = `Fit check: ${tier.label} (${pct(d.score_total)}%), ${who}`;

  const contactBlock = contact
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${C.soft};border-radius:4px">
  <tr><td style="padding:18px 20px">
    <p style="margin:0;font:700 17px ${FONT};color:${C.ink}">${esc(d.name || 'No name given')}</p>
    <p style="margin:3px 0 0;font:500 14px ${FONT};color:${C.grey}">${esc([d.role, d.company].filter(Boolean).join(' · '))}</p>
    <p style="margin:12px 0 0;font:600 14px ${FONT}">
      ${d.email ? `<a href="mailto:${esc(d.email)}" style="color:${C.blue};text-decoration:none">${esc(d.email)}</a>` : ''}
      ${d.phone ? `&nbsp;·&nbsp;<a href="tel:${esc(d.phone.replace(/\s+/g, ''))}" style="color:${C.blue};text-decoration:none">${esc(d.phone)}</a>` : ''}
    </p>
    <p style="margin:10px 0 0;font:500 12px ${FONT};color:${C.grey}">${d.updates === 'Yes' ? 'Opted in to occasional updates from ATF' : 'Did not opt in to updates: reply about this enquiry only'}</p>
    ${d.message ? `<p style="margin:14px 0 0;padding:12px 14px;background:#fff;border-left:3px solid ${C.blue};font:400 14px/1.5 ${FONT};color:${C.ink};white-space:pre-wrap">${esc(d.message)}</p>` : ''}
  </td></tr></table>`
    : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${C.soft};border-radius:4px">
  <tr><td style="padding:16px 20px;font:500 14px/1.5 ${FONT};color:${C.grey}">No contact details: they skipped to their result. Their answers are below for insight only.</td></tr></table>`;

  const answers = SECTIONS.map(([title, rows]) =>
    heading(title) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows.map(([k, l]) => answerRow(l, d[k])).join('')}</table>`
  ).join('');

  const html = `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.soft}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${C.soft}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:600px;background:#fff;border-radius:4px;overflow:hidden">
  <tr><td style="background:${C.black};padding:18px 28px">
    <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr>
      <td style="font:700 22px ${FONT};letter-spacing:2px;color:#ffffff;padding-right:12px">ATF</td>
      <td style="font:500 11px ${MONO};letter-spacing:1.5px;color:${C.light};text-transform:uppercase">Monitoring fit check</td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:28px 28px 8px">
    <p style="margin:0;font:600 11px ${MONO};letter-spacing:1.5px;text-transform:uppercase;color:${C.blue}">Result</p>
    <p style="margin:6px 0 0;font:700 26px/1.2 ${FONT};color:${C.ink}">${esc(tier.label)} · ${pct(d.score_total)}%</p>
    ${tier.note ? `<p style="margin:8px 0 0;font:400 14px/1.5 ${FONT};color:${C.grey}">${esc(tier.note)}</p>` : ''}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:18px">
      ${scoreRow('Need', d.score_need)}${scoreRow('Fit', d.score_fit)}${scoreRow('Momentum', d.score_momentum)}
    </table>
    ${heading(contact ? 'Contact' : 'Lead')}
    ${contactBlock}
    ${answers}
  </td></tr>
  <tr><td style="padding:24px 28px 28px">
    <p style="margin:0;padding-top:16px;border-top:1px solid ${C.line};font:400 12px/1.6 ${FONT};color:${C.grey}">Submitted ${esc(when)} from the fit check at www.aitechfutures.com. ${contact ? 'Reply to this email to answer them directly.' : ''} All submissions are also kept in Netlify under Forms → fit-check.</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [
    `FIT CHECK: ${tier.label} (${pct(d.score_total)}%)`,
    `Need ${pct(d.score_need)}% · Fit ${pct(d.score_fit)}% · Momentum ${pct(d.score_momentum)}%`,
    '',
    contact
      ? ['CONTACT', d.name, [d.role, d.company].filter(Boolean).join(' · '), d.email, d.phone, d.updates === 'Yes' ? 'Opted in to updates' : 'Not opted in to updates', d.message ? `\nMessage: ${d.message}` : ''].filter(Boolean).join('\n')
      : 'No contact details (skipped to result).',
    ...SECTIONS.map(([title, rows]) => `\n${title.toUpperCase()}\n` + rows.map(([k, l]) => `${l}: ${list(d[k]).join(', ') || 'Not answered'}`).join('\n')),
    '',
    `Submitted ${when}`
  ].join('\n');

  return { subject, html, text, replyTo: contact && d.email ? d.email : undefined };
}

export const handler = async (event) => {
  let payload;
  try { payload = JSON.parse(event.body).payload; } catch { return { statusCode: 400, body: 'Bad payload' }; }
  if (!payload || payload.form_name !== 'fit-check') return { statusCode: 200, body: 'Ignored' };

  const key = process.env.RESEND_API_KEY;
  if (!key) { console.error('RESEND_API_KEY is not set; fit-check report not sent'); return { statusCode: 200, body: 'Not configured' }; }

  const mail = buildEmail(payload.data || {}, payload.created_at ? new Date(payload.created_at) : new Date());
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.FITCHECK_FROM || 'ATF fit check <onboarding@resend.dev>',
      to: (process.env.FITCHECK_TO || 'hello@aitechfutures.com').split(',').map((s) => s.trim()),
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(mail.replyTo ? { reply_to: mail.replyTo } : {})
    })
  });
  if (!res.ok) console.error('Resend error', res.status, await res.text());
  // Always 200: a failed email must never block the submission itself, which Netlify keeps regardless.
  return { statusCode: 200, body: res.ok ? 'Sent' : 'Email failed' };
};
