import { one, run, logEvent } from './db.js';
import { randomHex, sha256Hex, timingSafeEqual } from './crypto.js';
import { getCookie, serializeCookie, clearCookie, clientIp } from './http.js';

export const SESSION_COOKIE = 'al_session';
const SESSION_TTL = 60 * 60 * 24 * 30; // 30 天

/** 创建会话，返回明文 token */
export async function createSession(db, request, userId) {
  const token = randomHex(32);
  const id = await sha256Hex(token);
  const now = Date.now();
  await run(
    db,
    'INSERT INTO sessions(id, user_id, ip, user_agent, created_at, expires_at) VALUES(?,?,?,?,?,?)',
    id,
    userId,
    clientIp(request),
    (request.headers.get('User-Agent') || '').slice(0, 300),
    now,
    now + SESSION_TTL * 1000
  );
  return token;
}

/** 是否应该给 cookie 加 Secure（本地 http 开发环境需要关闭） */
export function isSecureRequest(request) {
  try {
    const u = new URL(request.url);
    if (u.protocol === 'https:') return true;
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '0.0.0.0') return false;
    return false;
  } catch {
    return true;
  }
}

export function sessionCookie(token, secure = true) {
  return serializeCookie(SESSION_COOKIE, token, {
    maxAge: SESSION_TTL,
    sameSite: 'Lax',
    httpOnly: true,
    secure,
  });
}

export function destroySessionCookie(secure = true) {
  return clearCookie(SESSION_COOKIE, { sameSite: 'Lax', httpOnly: true, secure });
}

/** 从 cookie 获取当前用户 */
export async function currentUser(request, db) {
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const id = await sha256Hex(token);
  const row = await one(
    db,
    `SELECT s.id AS sid, s.expires_at, u.*
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = ?`,
    id
  );
  if (!row) return null;
  if (Number(row.expires_at) < Date.now()) {
    await run(db, 'DELETE FROM sessions WHERE id = ?', row.id);
    return null;
  }
  if (Number(row.is_banned) === 1) return null;
  return row;
}

/** 清理该用户全部会话（封禁 / 改密码） */
export async function revokeAllSessions(db, userId) {
  await run(db, 'DELETE FROM sessions WHERE user_id = ?', userId);
}

export async function touchLogin(db, request, userId) {
  const now = Date.now();
  await run(db, 'UPDATE users SET last_login_at = ?, last_ip = ?, updated_at = ? WHERE id = ?', now, clientIp(request), now, userId);
  await logEvent(db, 'login', { userId, ip: clientIp(request) });
}

/** Bearer token 校验（给 API 用） */
export async function verifyBearer(request, db) {
  const auth = request.headers.get('Authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const token = m[1].trim();
  const row = await one(
    db,
    `SELECT t.*, u.display_name, u.username, u.email, u.avatar, u.is_banned, u.is_admin
       FROM access_tokens t JOIN users u ON u.id = t.user_id
      WHERE t.token = ?`,
    token
  );
  if (!row) return null;
  if (Number(row.revoked) === 1) return null;
  if (row.expires_at && Number(row.expires_at) < Date.now()) return null;
  if (Number(row.is_banned) === 1) return null;
  await run(db, 'UPDATE access_tokens SET last_used_at = ? WHERE token = ?', Date.now(), token);
  return row;
}

export { timingSafeEqual };