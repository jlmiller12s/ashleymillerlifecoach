const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Readable } = require('node:stream');
const { subscribe, SEGMENT } = require('../lib/newsletter');
const { makeHandler } = require('../api/newsletter');
const env = { FREEBIE_RESEND_API_KEY: 'mock' };
const valid = { firstName: ' Ava ', email: ' AVA+1@Example.com ', consent: true };
const receipt = [200, {object:'event',event:'visionary_edit.subscribed'}];
const member = [200,{data:[{id:SEGMENT}]}];
function setup(responses, optOut = false) {
  const calls = [];
  const sent = new Map();
  const db = {
    connect: async () => db, release() {},
    query: async (sql,[id]=[]) => {
      if (sql.includes('RETURNING count')) return {rows:[{count:1}]};
      if (sql.includes('FROM ashley_freebies.signups')) return {rows:optOut ? [{}] : []};
      if (sql.startsWith('INSERT INTO ashley_freebies.visionary_welcomes') && !sent.has(id)) sent.set(id,false);
      if (sql.startsWith('SELECT contact_id')) return {rows:sent.get(id)===false ? [{contact_id:id}] : []};
      if (sql.startsWith('UPDATE ashley_freebies.visionary_welcomes')) sent.set(id,true);
      return {rows:[]};
    }
  };
  const fetch = async (url, { method, body, headers }) => {
    if (url.endsWith('/events/send')) assert.equal(headers['Idempotency-Key'],'visionary-welcome-v1/a');
    calls.push([method, new URL(url).pathname, body && JSON.parse(body)]);
    const [status, data] = responses.shift();
    return Response.json(data || {}, { status });
  };
  return { calls, run: (body = valid) => subscribe(body, 'local', env, { db, fetch }) };
}
test('new signup sends only the requested segment, name and normalized email', async () => {
  const t = setup([[404], [200, {id:'a'}], receipt]);
  await t.run();
  assert.equal(t.calls[0][1], '/contacts/ava%2B1%40example.com');
  assert.deepEqual(t.calls[1], ['POST','/contacts',{ email:'ava+1@example.com', first_name:'Ava', segments:[{id:SEGMENT}] }]);
  assert.deepEqual(t.calls[2], ['POST','/events/send',{event:'visionary_edit.subscribed',contact_id:'a',payload:{}}]);
});
const active = [200, { id:'a', unsubscribed:false }];
test('active contact keeps all preferences and joins only once', async () => {
  const t = setup([active, [200,{data:[]}], [200,{}], receipt, active, member]);
  await t.run(); await t.run();
  assert.deepEqual(t.calls.filter(c => c[0] !== 'GET').map(c=>c[1]), ['/contacts/a/segments/'+SEGMENT,'/events/send']);
});
test('existing subscribers with no pending welcome receive no backfill', async () => {
  const t = setup([active, member]);
  await t.run();
  assert.equal(t.calls.length,2);
});
test('a pending welcome is retried on resubmission, then stays sent', async () => {
  const t = setup([[404],[200,{id:'a'}],[403],active,member,receipt,active,member]);
  await assert.rejects(t.run());
  await t.run();
  await t.run();
  assert.equal(t.calls.filter(c=>c[1]==='/events/send').length,2);
});
test('a transient event error retries the same idempotent request', async () => {
  const t = setup([[404],[200,{id:'a'}],[503],receipt]);
  await t.run();
  assert.deepEqual(t.calls[2],t.calls[3]);
});
test('failed segment addition sends no welcome', async () => {
  const t = setup([active,[200,{data:[]}],[503]]);
  await assert.rejects(t.run());
  assert.ok(!t.calls.some(c=>c[1]==='/events/send'));
});
test('local and global opt-outs cannot be overwritten', async () => {
  for (const t of [setup([],true), setup([[200,{id:'a',unsubscribed:true}]])]) {
    await assert.rejects(t.run(), {status:409});
    assert.ok(t.calls.every(c=>c[0]==='GET'));
  }
});
test('validation and honeypot run before storage or provider', async () => {
  const t = setup([]);
  for (const fields of [{email:'bad'},{firstName:'  '},{consent:false},{consent:'true'}]) {
    await assert.rejects(t.run({...valid,...fields}), {status:400});
  }
  await t.run({...valid,website:'spam'});
  assert.equal(t.calls.length,0);
});
test('provider failure or incomplete contact never triggers replacement', async () => {
  for (const res of [[503], [200,{id:'a'}], [401]]) {
    const t = setup([res]);
    await assert.rejects(t.run());
    assert.equal(t.calls.length,1);
  }
});
test('endpoint checks request method, size, JSON, origin and content type',async()=>{
  const handle = makeHandler(async()=>{});
  async function call({method='POST', origin='https://ashleymillerlifecoach.com', body='{}', type='application/json'}={}) {
    const req = Object.assign(Readable.from([body]),{method,headers:{origin,'content-type':type},socket:{remoteAddress:'local'}});
    const res = {setHeader(){},end(){}};
    await handle(req,res);
    return res.statusCode;
  }
  assert.equal(await call({method:'GET'}),405);
  assert.equal(await call({origin:'https://example.org'}),403);
  assert.equal(await call({body:'x'.repeat(4097)}),413);
  assert.equal(await call({body:'{'}),400);
  assert.equal(await call({type:'text/plain'}),415);
  assert.equal(await call(),200);
});
