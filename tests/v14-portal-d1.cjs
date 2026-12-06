const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { pathToFileURL } = require('node:url');
const { webcrypto, createHash } = require('node:crypto');
globalThis.crypto = webcrypto;
const { Miniflare } = require(process.env.P2TECH_MINIFLARE_DIR || 'miniflare');
const root = process.cwd();

(async () => {
  const { onRequest } = await import(pathToFileURL(root + '/functions/api/[[path]].js'));
  const mf = new Miniflare({ modules: true, script: 'export default { fetch: () => new Response() }', d1Databases: ['DB'] });
  try {
    const DB = await mf.getD1Database('DB');
    const env = { DB, FOUNDER_AUTH_TOKEN: 'test-only' };
    const host = 'https://fixture.invalid';
    function ask(path, method = 'GET', body, cookie, origin = host, ip = '198.51.100.15') {
      const headers = { origin, 'cf-connecting-ip': ip };
      if (body) headers['content-type'] = 'application/json';
      if (cookie) headers.cookie = cookie;
      return onRequest({ env, request: new Request(host + '/api/' + path, {
        method, headers, body: body ? JSON.stringify(body) : undefined,
      }) });
    }
    await ask('customer/me');
    const ddl = readFileSync(root + '/migrations/0002_customer_sessions.sql', 'utf8');
    await DB.batch(ddl.split(';').map(x=>x.trim()).filter(Boolean).map(x=>DB.prepare(x)));
    const sessionCookie = res => {
      const val = res.headers.get('set-cookie');
      assert.match(val, /Secure; HttpOnly; SameSite=Strict/);
      return val.split(';')[0];
    };
    const password = 'Local-test-password-28';
    const a = await ask('customer/register','POST',{ business_name:'Alpha', email:'alpha@fixture.test', password });
    assert.equal(a.status,201);
    const ca = sessionCookie(a);
    const av = await a.json();
    assert.ok(!('token' in av));
    const b = await ask('customer/register','POST',{ business_name:'Beta', email:'beta@fixture.test', password });
    assert.equal(b.status,201);
    const cb = sessionCookie(b);
    const hashes = (await DB.prepare('SELECT password_hash, session_token FROM customer_accounts WHERE is_demo = 0').all()).results;
    assert.equal(hashes.length,2);
    assert.notEqual(hashes[0].password_hash, hashes[1].password_hash);
    assert.ok(hashes.every(x=>x.password_hash.startsWith('scrypt$32768$8$3$') && x.session_token === ''));
    assert.equal((await ask('customer/business','PATCH',{business_name:'No', account_id:av.account.id},cb,'https://other.invalid')).status,403);
    assert.equal((await ask('customer/business','PATCH',{business_name:'New Beta', account_id:av.account.id},cb)).status,200);
    assert.equal((await (await ask('customer/me','GET',null,ca)).json()).workspace.profile.business_name,'Alpha');
    const logged = await ask('customer/login','POST',{email:'alpha@fixture.test',password});
    assert.equal(logged.status,200);
    assert.equal((await ask('customer/me','GET',null,ca)).status,401);
    const ca2=sessionCookie(logged);
    const logout = await ask('customer/logout','POST',null,ca2);
    assert.equal(logout.status,200);
    assert.equal((await ask('customer/me','GET',null,ca2)).status,401);
    const legacyEmail='legacy@fixture.test';
    const legacyPassword='six12a';
    await DB.prepare("INSERT INTO customer_accounts (id,email,password_hash,full_name,business_name,industry,session_token,created_at,updated_at) VALUES (?,?,?,'Legacy','Legacy','retail','legacy-plaintext','2026-12-05','2026-12-05')")
      .bind('legacy',legacyEmail,createHash('sha256').update('ptt-v7:'+legacyEmail+':'+legacyPassword).digest('hex')).run();
    assert.equal((await ask('customer/me','GET',null,'__Secure-p2tech_customer=legacy-plaintext')).status,401);
    const legacy=await ask('customer/login','POST',{email:legacyEmail,password:legacyPassword});
    assert.equal(legacy.status,200);
    assert.match((await DB.prepare("SELECT password_hash FROM customer_accounts WHERE id='legacy'").first()).password_hash,/^scrypt\$32768\$8\$3\$/);
    const cl = sessionCookie(legacy);
    await DB.prepare("UPDATE customer_sessions SET expires_at=0 WHERE account_id='legacy'").run();
    assert.equal((await ask('customer/me','GET',null,cl)).status,401);
    const demos = await Promise.all([ask('customer/demo','POST'),ask('customer/demo','POST')]);
    assert.notEqual((await demos[0].json()).account.id,(await demos[1].json()).account.id);
    assert.equal((await ask('customer/login','POST',{email:'demo@business.eg',password:'old-demo-fixture'})).status,401);
    for(let i=0;i<8;i++) {
      assert.equal((await ask('customer/login','POST',{email:'limit@fixture.test',password:'bad'},null,host,'198.51.100.16')).status,401);
    }
    assert.equal((await ask('customer/login','POST',{email:'limit@fixture.test',password:'bad'},null,host,'198.51.100.16')).status,429);
    assert.equal((await DB.prepare('SELECT COUNT(*) AS n FROM leads_runtime').first()).n,0);
    console.log('T03: live Workerd D1 fixture passed KDF, legacy migration, cookie, cross-origin, isolation, rotation, expiry, logout, demo separation, rate limit, and no automatic outreach consent.');
  } finally { await mf.dispose(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
