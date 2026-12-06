import { scrypt } from 'node:crypto';
const COOKIE = '__Secure-p2tech_customer';
export const CUSTOMER_SESSION_SECONDS = 8 * 60 * 60;
const PREVIEW_PBKDF2_ITERATIONS = 220000;
const SCRYPT_PARAMETERS = { N:32768, r:8, p:3, maxmem:48 * 1024 * 1024 };
const SCRYPT_PREFIX = 'scrypt$32768$8$3$';
const encoder = new TextEncoder();
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function hex(bytes) {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(input) {
  return Uint8Array.from(input.match(/../g), byte => parseInt(byte, 16));
}

export async function digestHex(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

function equals(a, b) {
  if (!a || a.length !== b.length) return false;
  let bits = 0;
  for (let i = 0; i < a.length; i++) bits |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return bits === 0;
}

export function validCustomerPassword(password, minimum = 12) {
  return typeof password === 'string' && password.length >= minimum && encoder.encode(password).length <= 256;
}

async function derivePriorPreviewPassword(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-512', iterations: PREVIEW_PBKDF2_ITERATIONS, salt }, key, 256,
  ));
}

function derivePassword(password, salt) {
  return new Promise((resolve,reject) => {
    scrypt(password,salt,32,SCRYPT_PARAMETERS,(error,key) => {
      if (error) reject(error);
      else resolve(hex(key));
    });
  });
}

export async function hashCustomerPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${SCRYPT_PREFIX}${hex(salt)}$${await derivePassword(password,salt)}`;
}

export async function verifyCustomerPassword(email, password, stored) {
  if (!validCustomerPassword(password, 1)) return { valid: false, legacy: false };
  if (typeof stored === 'string' && TOKEN_PATTERN.test(stored)) {
    return { valid: equals(stored, await digestHex(`ptt-v7:${email}:${password}`)), legacy: true };
  }
  const modern = /^scrypt\$32768\$8\$3\$([0-9a-f]{32})\$([0-9a-f]{64})$/.exec(stored || '');
  if (modern) return { valid:equals(modern[2],await derivePassword(password,fromHex(modern[1]))), legacy:false };
  const prior = /^pbkdf2-sha512\$220000\$([0-9a-f]{32})\$([0-9a-f]{64})$/.exec(stored || '');
  if (!prior) return { valid:false,legacy:false };
  return { valid:equals(prior[2],await derivePriorPreviewPassword(password,fromHex(prior[1]))), legacy:true };
}

export function allowsCustomerOrigin(request) {
  if (request.method === 'GET') return true;
  return request.headers.get('origin') === new URL(request.url).origin;
}

export async function reserveCustomerAuthBudget(db, request, email, now = Date.now()) {
  const bucket = Math.floor(now / 900000);
  const ip = request.headers.get('cf-connecting-ip') || 'unavailable';
  const keys = [await digestHex(`network:${ip}`)];
  if (email) keys.push(await digestHex(`account:${email}`));
  const limits = [30, 8];
  for (const [index, key] of keys.entries()) {
    const allowed = await db.prepare(`INSERT INTO customer_auth_limits (key_digest, time_bucket, attempts)
      VALUES (?, ?, 1) ON CONFLICT(key_digest, time_bucket)
      DO UPDATE SET attempts = attempts + 1 WHERE attempts < ?
      RETURNING attempts`).bind(key, bucket, limits[index]).first();
    if (!allowed) return false;
  }
  if (crypto.getRandomValues(new Uint8Array(1))[0] < 4) {
    await db.prepare('DELETE FROM customer_auth_limits WHERE time_bucket < ?').bind(bucket - 4).run();
  }
  return true;
}

export function customerSessionCookie(token, lifetime) {
  return `${COOKIE}=${token}; Path=/api/customer/; Max-Age=${lifetime}; Secure; HttpOnly; SameSite=Strict`;
}

export async function issueCustomerSession(db, accountId, now = Date.now(), lifetime = CUSTOMER_SESSION_SECONDS) {
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await digestHex(token);
  await db.prepare(`INSERT INTO customer_sessions (account_id, token_digest, expires_at) VALUES (?, ?, ?)
    ON CONFLICT(account_id) DO UPDATE SET token_digest=excluded.token_digest, expires_at=excluded.expires_at`)
    .bind(accountId, digest, now + lifetime * 1000).run();
  return customerSessionCookie(token, lifetime);
}

export async function customerSessionDigest(request) {
  const cookie = request.headers.get('cookie')?.split(';').map(value => value.trim())
    .find(value => value.startsWith(COOKIE + '='));
  const token = cookie?.slice(COOKIE.length + 1);
  return TOKEN_PATTERN.test(token || '') ? digestHex(token) : null;
}
