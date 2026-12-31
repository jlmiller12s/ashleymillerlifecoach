const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(__dirname, '../content/editions');
const offers = {};
for (const file of fs.readdirSync(directory).filter(file => /^\d{3}\.json$/.test(file))) {
  const edition = JSON.parse(fs.readFileSync(path.join(directory, file), 'utf8'));
  if (!edition.deliveryReady) continue;
  if (file !== `${edition.number}.json` || !/^[a-z0-9-]+\.pdf$/.test(edition.pdfFile)) throw Error('Invalid edition configuration');
  offers[`nce-${edition.number}`] = {
    title: `The Next Chapter Edit | No. ${edition.number}`,
    file: edition.pdfFile,
    segment: 'NCE_SEGMENT_ID',
    fallbackSegment: 'FREEBIE_MOMENTUM_SEGMENT_ID',
    edition: true,
    delivery: edition.delivery,
  };
}
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function emailContent(row, offer, config) {
  const download = `${config.origin}/downloads/${offer.file}`;
  const unsubscribe = `${config.origin}/the-edit/unsubscribe#${row.unsubscribe_token}`;
  const {subject, beforeButton, afterButton} = offer.delivery;
  const label = 'DOWNLOAD YOUR COMPLIMENTARY EDITION';
  const footer = 'Ashley Miller · 1200 Lake Saint Louis Blvd, Unit #525, Lake Saint Louis, MO 63367';
  const paragraphs = values => values.map(p => `<p>${escape(p).replace(/\n/g, '<br>')}</p>`).join('');
  return {
    from: config.from, to: [row.email], subject,
    reply_to: 'ashley@rootedwomencollective.com',
    text: [...beforeButton, `${label}: ${download}`, ...afterButton, footer, `Unsubscribe from Ashley's email community: ${unsubscribe}`].join('\n\n'),
    html: `<div style="background:#F8F0E7;color:#30201F;padding:28px;font-family:Georgia,serif;font-size:18px;line-height:1.7;max-width:600px;margin:auto"><p style="color:#651E38;font-family:Arial,sans-serif;font-size:11px;letter-spacing:2px">${escape(offer.title)}</p>${paragraphs(beforeButton)}<p><a href="${download}" style="display:inline-block;background:#651E38;color:#F8F0E7;padding:16px 22px;font-family:Arial,sans-serif;font-size:12px;text-decoration:none">${label}</a></p>${paragraphs(afterButton)}<hr><p style="font-family:Arial,sans-serif;font-size:11px">${footer}<br><a href="${unsubscribe}" style="color:#651E38">Unsubscribe from Ashley's email community</a></p></div>`,
  };
}
module.exports = {offers, emailContent};
