const test = require("node:test");
const assert = require("node:assert/strict");
const service = require("../lib/freebies");
const { makeHandler } = require("../api/freebies");
const env = {
  ROOTED_RESEND_API_KEY: "fake",
  FREEBIE_MOMENTUM_SEGMENT_ID: "map",
  FREEBIE_RELEASE_SEGMENT_ID: "matrix",
  FREEBIE_SITE_URL: "https://example.com",
  CRON_SECRET: "secret",
};
function fixture(options = {}) {
  const queries = [],
    calls = [];
  const row = {
    token_hash: "a".repeat(64),
    unsubscribe_token: "b".repeat(64),
    email: "reader@example.com",
    first_name: "<Jane>",
    resource: options.resource || "momentum-map",
    expires_at: new Date(Date.now() + 3600000).toISOString(),
    ...options.row,
  };
  const db = {
    async query(sql, args) {
      queries.push([sql, args]);
      if (sql.includes("RETURNING count")) return { rows: [{ count: 1 }] };
      if (sql.startsWith('SELECT email,resource')) return { rows: [row] };
      if (options.prior && sql.includes('AND token_hash<>')) return {rows:[{token_hash:'prior'}]};
      if (sql.includes("SELECT * FROM ashley_freebies")) return { rows: [row] };
      if (sql.includes("SELECT s.*,d.step"))
        return {
          rows:
            queries.filter(([s]) => s.includes("SELECT s.*,d.step")).length ===
            1
              ? [{ ...row, step: 1 }]
              : [],
        };
      return { rows: [] };
    },
    release() {},
    async connect() {
      return this;
    },
  };
  const fetch = async (url, init) => {
    calls.push([url, init]);
    if (options.fail && url.endsWith("/emails"))
      return { ok: false, status: 500 };
    if (init.method === "GET")
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "contact",
          unsubscribed: !!options.unsubscribed,
        }),
      };
    return { ok: true, status: 200, json: async () => ({ id: "sent" }) };
  };
  return { row, queries, calls, db, fetch };
}
test("invalid consent/resource and honeypot never send emails", async () => {
  const f = fixture();
  for (const body of [
    { resource: "unknown" },
    {
      resource: "momentum-map",
      firstName: "Jane",
      email: "reader@example.com",
      consent: false,
    },
  ])
    await assert.rejects(service.subscribe(body, "ip", env, f));
  await service.subscribe({ website: "spam" }, "ip", env, f);
  assert.equal(f.calls.length, 0);
});
test("signup sends confirmation only and stores a hashed expiring token", async () => {
  const f = fixture();
  await service.subscribe(
    {
      resource: "release-reclaim",
      firstName: "Jane",
      email: "reader@example.com",
      consent: true,
    },
    "ip",
    env,
    f,
  );
  assert.equal(f.calls.length, 1);
  const message = JSON.parse(f.calls[0][1].body);
  assert.match(message.text, /freebie-confirm#[a-f0-9]{64}/);
  assert.doesNotMatch(message.text, /downloads/);
  const insert = f.queries.find(([q]) =>
    q.startsWith("INSERT INTO ashley_freebies.signups"),
  );
  assert.equal(insert[1][3], "release-reclaim");
  assert.ok(!message.text.includes(insert[1][0]));
});
for (const resource of ["momentum-map", "release-reclaim"])
  test(
    resource +
      " confirmation targets its segment and PDF, and queues three follow-ups",
    async () => {
      const f = fixture({ resource });
      await service.confirm("c".repeat(64), env, f);
      const segment = resource === "momentum-map" ? "map" : "matrix";
      assert.ok(f.calls.some(([url]) => url.endsWith("/segments/" + segment)));
      const message = JSON.parse(
        f.calls.find(([url]) => url.endsWith("/emails"))[1].body,
      );
      assert.ok(message.text.includes(service.offers[resource].file));
      assert.match(message.html, /&lt;Jane&gt;/);
      assert.equal(
        f.queries.filter(([q]) =>
          q.startsWith("INSERT INTO ashley_freebies.deliveries"),
        ).length,
        3,
      );
      assert.ok(f.queries.some(([q]) => q === "COMMIT"));
    },
  );
test("confirmed and expired tokens cannot send again", async () => {
  const confirmed = fixture({ row: { confirmed_at: new Date() } });
  await service.confirm("c".repeat(64), env, confirmed);
  assert.equal(confirmed.calls.length, 0);
  const expired = fixture({ row: { expires_at: "2000-01-01" } });
  await assert.rejects(service.confirm("c".repeat(64), env, expired));
  assert.equal(expired.calls.length, 0);
});
test("global unsubscribe prevents enrollment and welcome delivery", async () => {
  const f = fixture({ unsubscribed: true });
  await assert.rejects(service.confirm("c".repeat(64), env, f), {
    status: 409,
  });
  assert.equal(f.calls.length, 1);
});
test("provider failure rolls back and preserves retryability", async () => {
  const f = fixture({ fail: true });
  await assert.rejects(service.confirm("c".repeat(64), env, f));
  assert.ok(f.queries.some(([q]) => q === "ROLLBACK"));
  assert.ok(
    !f.queries.some(([q]) => q.startsWith("UPDATE ashley_freebies.signups")),
  );
});
test("follow-ups skip locally or globally unsubscribed contacts", async () => {
  for (const options of [
    { row: { unsubscribed_at: new Date() } },
    { unsubscribed: true },
  ]) {
    const f = fixture(options);
    assert.equal(await service.followups(env, f), 0);
    assert.ok(!f.calls.some(([url]) => url.endsWith("/emails")));
  }
});
test("follow-ups send once with a stable idempotency key", async () => {
  const f = fixture();
  assert.equal(await service.followups(env, f), 1);
  const email = f.calls.find(([url]) => url.endsWith("/emails"));
  assert.match(email[1].headers["Idempotency-Key"], /^freebie-followup-/);
  assert.ok(
    f.queries.some(([q]) => q.startsWith("UPDATE ashley_freebies.deliveries")),
  );
});
test("unsubscribe stops both sequences by email", async () => {
  const f = fixture();
  await service.unsubscribe("b".repeat(64), env, f);
  assert.ok(f.queries.some(([sql]) => /UPDATE.*WHERE email IN/.test(sql)));
  assert.equal(f.calls.length, 0, 'Worksheet opt-out must not globally unsubscribe contacts');
});

test('NCE signup confirms first and stores community consent', async () => {
  const f = fixture({resource:'nce-001'});
  await service.subscribe({resource:'nce-001',firstName:'Reader',lastName:'Miller',email:'reader@example.com',consent:true},'ip',env,f);
  assert.equal(f.calls.length,1);
  const message=JSON.parse(f.calls[0][1].body);
  assert.match(message.text,/the-edit\/confirm#[a-f0-9]{64}/);
  assert.match(message.text,/future publications/);
  assert.doesNotMatch(message.text,/downloads/);
  assert.equal(f.queries.find(([q])=>q.startsWith('INSERT INTO ashley_freebies.signups'))[1][5],'nce-community-v1');
});

test('NCE delivers exact edition to existing subscribers, including repeat requests, without worksheet follow-ups', async () => {
  for (const prior of [false,true]) {
    const f=fixture({resource:'nce-001',prior});
    await service.confirm('c'.repeat(64),env,f);
    assert.ok(f.calls.some(([url])=>url.endsWith('/segments/map')));
    assert.ok(!f.calls.some(([url,init])=>url.endsWith('/contacts') && init.method==='POST'));
    const emails=f.calls.filter(([url])=>url.endsWith('/emails'));
    assert.equal(emails.length,1);
    const message=JSON.parse(emails[0][1].body);
    assert.equal(message.subject,'Your next chapter starts here. ♡');
    assert.match(message.text,/downloads\/next-chapter-edit-001.pdf/);
    assert.match(message.text,/the-edit\/unsubscribe#/);
    assert.match(message.html,/DOWNLOAD YOUR COMPLIMENTARY EDITION/);
    assert.equal(f.queries.filter(([q])=>q.startsWith('INSERT INTO ashley_freebies.deliveries')).length,0);
  }
});

test('NCE global suppression and provider failures prevent successful delivery', async () => {
  for(const options of [{unsubscribed:true},{fail:true}]) {
    const f=fixture({resource:'nce-001',...options});
    await assert.rejects(service.confirm('c'.repeat(64),env,f));
    assert.ok(f.queries.some(([q])=>q==='ROLLBACK'));
    assert.ok(!f.queries.some(([q])=>q.startsWith('UPDATE ashley_freebies.signups')));
  }
});

test('NCE community unsubscribe suppresses Resend broadcasts and local follow-ups', async () => {
  const f=fixture({resource:'nce-001'});
  await service.unsubscribe('b'.repeat(64),env,f);
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0][1].method,'PATCH');
  assert.deepEqual(JSON.parse(f.calls[0][1].body),{unsubscribed:true});
  assert.ok(f.queries.some(([q])=>q==='COMMIT'));
});
test("endpoint enforces origin and cron authorization", async () => {
  const handler = makeHandler({
    env,
    subscribe: async () => {},
    followups: async () => {},
  });
  for (const [method, headers, status] of [
    ["POST", { origin: "https://evil.example" }, 403],
    ["GET", {}, 401],
    ["GET", { authorization: "Bearer secret" }, 200],
    ["POST", { origin: "https://example.com" }, 200],
  ]) {
    const res = { setHeader() {}, end() {} };
    await handler({ method, headers, body: { resource: "momentum-map" } }, res);
    assert.equal(res.statusCode, status);
  }
});

test('NCE requires a valid last name and stores it trimmed', async()=>{
 for(const lastName of [undefined,'','  ','x'.repeat(81),'Bad\nName']){
  const f=fixture({resource:'nce-001'});
  await assert.rejects(service.subscribe({resource:'nce-001',firstName:'Jane',lastName,email:'reader@example.com',consent:true},'ip',env,f),{status:400});
  assert.equal(f.calls.length,0);
 }
 const f=fixture({resource:'nce-001'});
 await service.subscribe({resource:'nce-001',firstName:'Jane',lastName:' Miller ',email:'reader@example.com',consent:true},'ip',env,f);
 assert.equal(f.queries.find(([q])=>q.startsWith('INSERT INTO ashley_freebies.signups'))[1][6],'Miller');
});

test('confirmed NCE request updates both names on an existing Resend contact without changing subscription status',async()=>{
 const f=fixture({resource:'nce-001',row:{first_name:'Jane',last_name:'Miller'}});
 await service.confirm('c'.repeat(64),env,f);
 const update=f.calls.find(([,init])=>init.method==='PATCH');
 assert.deepEqual(JSON.parse(update[1].body),{first_name:'Jane',last_name:'Miller'});
});

test('new NCE contacts receive both names; pre-change pending confirmations still work',async()=>{
 const f=fixture({resource:'nce-001',row:{first_name:'Jane',last_name:'Miller'}});
 const original=f.fetch;
 f.fetch=(url,init)=>init.method==='GET'?Promise.resolve({ok:false,status:404}):original(url,init);
 await service.confirm('c'.repeat(64),env,f);
 const create=f.calls.find(([url,init])=>url.endsWith('/contacts')&&init.method==='POST');
 assert.equal(JSON.parse(create[1].body).last_name,'Miller');
 const old=fixture({resource:'nce-001'});
 await service.confirm('c'.repeat(64),env,old);
 assert.ok(old.calls.some(([url])=>url.endsWith('/emails')));
 assert.ok(!old.calls.some(([,init])=>init.method==='PATCH'));
});

test("quiz signup emails the PDF once without enrolling in follow-ups", async () => {
  const f = fixture();
  await service.subscribe({
    resource: "clarity-quiz", firstName: "Jane", email: "reader@example.com", consent: true
  }, "ip", env, f);
  assert.equal(f.calls.length, 1);
  assert.ok(f.calls[0][0].endsWith("/emails"));
  const email = JSON.parse(f.calls[0][1].body);
  assert.deepEqual(email.to, ["reader@example.com"]);
  assert.equal(email.text, "Hi there,\n\nHere’s your free 5-minute clarity quiz.\n\nOpen the PDF here:\nhttps://example.com/downloads/clarity-quiz.pdf\n\nTake a quiet moment to answer honestly. When you’re done, choose one small step you can take this week.\n\nAshley Miller");
  assert.ok(f.queries.some(([, args]) => args.includes("quiz-only-v1")));
  assert.ok(!f.queries.some(([sql]) => sql.includes("INSERT INTO ashley_freebies.deliveries")));
});

test("obedience page sends only the requested guide and queues no follow-ups", async () => {
  const f = fixture();
  const page = require("node:fs").readFileSync(require.resolve("../obedience.html"), "utf8");
  const resource = page.match(/resource:'([^']+)'/)[1];
  assert.equal(resource, "obedience-list");
  const handler = makeHandler({ env, subscribe: (body, ip) => service.subscribe(body, ip, env, f) });
  const response = { setHeader() {}, end(data) { this.data = JSON.parse(data); } };
  await handler({
    method: "POST", headers: { origin: env.FREEBIE_SITE_URL },
    body: { resource, firstName: "Jane", email: "reader@example.com", consent: true },
  }, response);
  assert.equal(response.statusCode, 200);
  assert.match(response.data.message, /Obedience To-Do List/);
  assert.equal(f.calls.length, 1);
  assert.ok(f.calls[0][0].endsWith("/emails"));
  const email = JSON.parse(f.calls[0][1].body);
  assert.match(email.subject, /Obedience To-Do List/);
  assert.match(email.text, /Open the PDF here:\nhttps:\/\/example\.com\/downloads\/obedience-to-do-list\.pdf/);
  assert.doesNotMatch(email.text, /quiz|confirm/i);
  assert.ok(f.queries.some(([, args]) => args.includes("obedience-only-v1")));
  assert.ok(!f.queries.some(([sql]) => sql.includes("INSERT INTO ashley_freebies.deliveries")));
});
