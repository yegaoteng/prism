export async function one(db, sql, ...params) {
  return db.prepare(sql).bind(...params).first();
}

/** 取单个数字（COUNT 等），无结果时返回 0 */
export async function count(db, sql, ...params) {
  const row = await db.prepare(sql).bind(...params).first();
  if (!row) return 0;
  const v = row.n != null ? row.n : Object.values(row)[0];
  return Number(v || 0);
}

export async function all(db, sql, ...params) {
  const r = await db.prepare(sql).bind(...params).all();
  return (r && r.results) || [];
}

export async function run(db, sql, ...params) {
  return db.prepare(sql).bind(...params).run();
}

export async function runMany(db, statements) {
  if (!statements.length) return;
  return db.batch(statements);
}

export async function getSetting(db, key, fallback = '') {
  const row = await one(db, 'SELECT value FROM settings WHERE key = ?', key);
  return row && row.value != null ? row.value : fallback;
}

export async function getSettings(db) {
  const rows = await all(db, 'SELECT key, value FROM settings');
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export async function setSetting(db, key, value) {
  return run(
    db,
    'INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    String(value ?? '')
  );
}

export async function logEvent(db, type, { userId = null, appId = null, ip = null } = {}) {
  try {
    await run(
      db,
      'INSERT INTO events(type, user_id, app_id, ip, created_at) VALUES(?,?,?,?,?)',
      type,
      userId,
      appId,
      ip,
      Date.now()
    );
  } catch {
    /* 统计失败不影响主流程 */
  }
}
