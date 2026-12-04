export const PAGE_ID = '1476777775520022';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function testEnabled(env) {
  return env.P2TECH_MESSENGER_TEST_MODE === 'test' &&
    /^\d{5,30}$/.test(env.P2TECH_MESSENGER_TEST_PSID || '') && Boolean(env.DB);
}

export async function openInbox(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS p2tech_messenger_test (
    mid TEXT PRIMARY KEY, received_ms INTEGER NOT NULL, question TEXT NOT NULL,
    category TEXT, reply TEXT, outgoing_id TEXT, state TEXT NOT NULL
  )`).run();
  await db.prepare('DELETE FROM p2tech_messenger_test WHERE received_ms <= ?')
    .bind(Date.now() - MAX_AGE_MS).run();
}

export async function captureTestMessages(payload, env) {
  if (!testEnabled(env)) return;
  const messages = payload.entry.flatMap(entry => Array.isArray(entry.messaging) ? entry.messaging : []);
  for (const event of messages) {
    const message = event.message;
    const text = message?.text;
    const now = Date.now();
    if (event.sender?.id !== env.P2TECH_MESSENGER_TEST_PSID || event.recipient?.id !== PAGE_ID ||
        !Number.isSafeInteger(event.timestamp) || event.timestamp > now || event.timestamp <= now - MAX_AGE_MS ||
        message?.is_echo || typeof text !== 'string' || !text.startsWith('P2TECH-TEST ') ||
        text.length > 500 || !/^m_[A-Za-z0-9_:\-.]{1,255}$/.test(message.mid || '')) continue;
    await openInbox(env.DB);
    await env.DB.prepare(
      "INSERT OR IGNORE INTO p2tech_messenger_test (mid, received_ms, question, state) VALUES (?, ?, ?, 'received')"
    ).bind(message.mid, event.timestamp, text.slice(12)).run();
  }
}
