const { storage, rateLimit } = require('./freebies');
const { resend } = require('./rootedLetter');
const { setTimeout: wait } = require('node:timers/promises');
const SEGMENT = '33144ebf-b80f-45d7-b6ae-7a647eebc765';
const WELCOME_EVENT = 'visionary_edit.subscribed';
let welcomeTable;

// Only retain Resend's contact ID. This table is separate from resource
// deliveries so the freebie scheduler never treats a welcome as a follow-up.
async function ensureWelcomeTable(db) {
  if (!welcomeTable) {
    welcomeTable = db.query(`CREATE TABLE IF NOT EXISTS ashley_freebies.visionary_welcomes (
        contact_id text PRIMARY KEY, joined_at timestamptz NOT NULL DEFAULT now(),
        accepted_at timestamptz
      );
      REVOKE ALL ON ashley_freebies.visionary_welcomes FROM PUBLIC`)
      .catch(err => { welcomeTable = undefined; throw err; });
  }
  await welcomeTable;
}

async function sendPendingWelcome(client, api, contactId) {
  await client.query('BEGIN');
  const pending = await client.query(
    'SELECT contact_id FROM ashley_freebies.visionary_welcomes WHERE contact_id=$1 AND accepted_at IS NULL FOR UPDATE',
    [contactId]
  );
  if (pending.rows.length) {
    const data = { event: WELCOME_EVENT, contact_id: contactId, payload: {} };
    const key = 'visionary-welcome-v1/' + contactId;
    const receipt = await api('/events/send', 'POST', data, key);
    if (receipt?.event !== WELCOME_EVENT) throw Error('Missing welcome confirmation');
    await client.query('UPDATE ashley_freebies.visionary_welcomes SET accepted_at=now() WHERE contact_id=$1', [contactId]);
  }
  await client.query('COMMIT');
}

function error(status, message) {
  return Object.assign(new Error(message), { status });
}

async function subscribe(body, ip, env = process.env, deps = {}) {
  if (body.website) return;
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
  if (!firstName || firstName.length > 100 || /[\x00-\x1f<>]/.test(firstName) ||
      email.length > 254 || !/^[^\s@<>/\\]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) ||
      body.consent !== true) {
    throw error(400, 'Enter your first name and a valid email address, then check the consent box.');
  }

  const key = env.FREEBIE_RESEND_API_KEY || env.ROOTED_RESEND_API_KEY;
  if (!key) throw Error('Newsletter configuration missing');
  const db = await storage(deps, env);
  await rateLimit(db, 'visionary:ip:' + ip, 30);
  await rateLimit(db, 'visionary:email:' + email, 5);
  await ensureWelcomeTable(db);

  // The existing contact API returns null only for GET 404. Retry a busy
  // provider without retrying validation failures or changing preferences.
  const request = async (url, options) => {
    const send = deps.fetch || fetch;
    let response;
    try {
      response = await send(url, options);
    } catch (err) {
      if (!options.headers['Idempotency-Key'] || options.signal.aborted) throw err;
      await wait(500);
      return send(url, options);
    }
    if (response.status !== 429 && !(options.headers['Idempotency-Key'] && response.status >= 500)) return response;
    await wait(Math.min(5, Math.max(1, Number(response.headers.get('retry-after')) || 1)) * 1000);
    return send(url, options);
  };
  const api = (path, method = 'GET', data, idempotency) =>
    resend({ ROOTED_RESEND_API_KEY: key }, path, method, data, request, idempotency);

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    // Use the same address lock as free-resource confirmations and opt-outs.
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [email]);
    const optedOut = await client.query(
      "SELECT 1 FROM ashley_freebies.signups WHERE email=$1 AND resource ~ '^nce-[0-9]{3}$' AND unsubscribed_at IS NOT NULL LIMIT 1",
      [email]
    );
    if (optedOut.rows.length) throw error(409, 'Please contact Ashley for help with your email preferences.');
    const path = '/contacts/' + encodeURIComponent(email);
    const existing = await api(path);
    let contactId = existing?.id;
    let joined = false;
    if (existing === null) {
      // Never supply an unsubscribe flag, even for a new contact.
      const created = await api('/contacts', 'POST', { email, first_name: firstName, segments: [{ id: SEGMENT }] });
      if (!created?.id) throw Error('Missing contact confirmation');
      contactId = created.id;
      joined = true;
    } else {
      if (existing.unsubscribed === true) throw error(409, 'Please contact Ashley for help with your email preferences.');
      if (!existing.id || existing.unsubscribed !== false) throw Error('Unknown contact status');
      const segments = '/contacts/' + encodeURIComponent(existing.id) + '/segments';
      const memberships = await api(segments + '?limit=100');
      if (!Array.isArray(memberships?.data)) throw Error('Missing membership list');
      if (!memberships.data.some(entry => entry.id === SEGMENT)) {
        await api(segments + '/' + SEGMENT, 'POST', {});
        joined = true;
      }
    }
    if (joined) {
      await client.query(
        'INSERT INTO ashley_freebies.visionary_welcomes (contact_id) VALUES ($1) ON CONFLICT DO NOTHING',
        [contactId]
      );
    }
    // Keep the pending record even if the event endpoint is unavailable.
    // A repeat signup can retry it without welcoming previous members.
    await client.query('COMMIT');
    await sendPendingWelcome(client, api, contactId);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
module.exports = { subscribe, SEGMENT };
