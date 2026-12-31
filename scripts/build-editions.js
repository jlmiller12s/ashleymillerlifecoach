const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function buildEditions(output = path.join(root, 'public')) {
  const template = await fs.readFile(path.join(root, 'templates/next-chapter-edit.html'), 'utf8');
  const folder = path.join(root, 'content/editions');
  await fs.mkdir(path.join(output, 'the-edit'), {recursive:true});
  for (const action of ['confirm', 'unsubscribe']) {
    await fs.copyFile(path.join(root, `next-chapter-${action}.html`), path.join(output, 'the-edit', `${action}.html`));
  }
  for (const file of (await fs.readdir(folder)).filter(name => name.endsWith('.json'))) {
    const edition = JSON.parse(await fs.readFile(path.join(folder, file), 'utf8'));
    if (!/^\d{3}$/.test(edition.number) || file !== `${edition.number}.json`) throw new Error('Edition number must match its three-digit filename');
    if (!/^\/media\/[a-zA-Z0-9._-]+$/.test(edition.cover)) throw new Error('Use a local media cover');
    await fs.access(path.join(root, edition.cover));
    let form = '<div class="signup-preview"><label>First name<input placeholder="Your first name" disabled></label><label>Last name<input placeholder="Your last name" disabled></label><label>Email address<input placeholder="you@example.com" disabled></label><button disabled>Get My Complimentary Copy</button><p class="form-status" role="status">This edition opens for signups soon. Please check back.</p></div>';
    if (edition.deliveryReady) {
      if (!/^[a-z0-9-]+\.pdf$/.test(edition.pdfFile)) throw new Error('An active edition needs a PDF filename');
      await fs.access(path.join(root, 'downloads', edition.pdfFile));
      if (!edition.delivery?.subject || !Array.isArray(edition.delivery.beforeButton) || !Array.isArray(edition.delivery.afterButton)) throw new Error('Edition delivery copy is missing');
      form = `<form class="signup-preview" data-edition="nce-${escape(edition.number)}" action="/api/freebies" method="post"><label for="first-name">First name<input id="first-name" name="firstName" autocomplete="given-name" maxlength="80" required placeholder="Your first name"></label><label for="last-name">Last name<input id="last-name" name="lastName" autocomplete="family-name" maxlength="80" required placeholder="Your last name"></label><label for="email">Email address<input id="email" name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com"></label><label class="consent"><input type="checkbox" name="consent" required><span>Yes, subscribe me to Ashley’s email community and send my complimentary edition.</span></label><div class="honeypot" aria-hidden="true"><label>Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label></div><button type="submit">Get My Complimentary Copy</button><p class="form-status" role="status" aria-live="polite"></p><noscript><p>Please enable JavaScript to request your copy.</p></noscript></form><script defer src="/assets/next-chapter-edit.js"></script>`;
    }
    const values = {...edition, form, robots: edition.deliveryReady ? 'index,follow' : 'noindex,nofollow', included: edition.included.map(item => `<li><span class="count">${escape(item.count)}</span><div><h3>${escape(item.title)}</h3><p>${escape(item.description)}</p></div></li>`).join('')};
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      if (!(key in values)) throw new Error('Missing template value: ' + key);
      return ['form','included'].includes(key) ? values[key] : escape(values[key]);
    });
    await fs.writeFile(path.join(output, 'the-edit', `${edition.number}.html`), html);
  }
}
module.exports = {buildEditions};
if (require.main === module) buildEditions().catch(error => {console.error(error); process.exitCode = 1;});
