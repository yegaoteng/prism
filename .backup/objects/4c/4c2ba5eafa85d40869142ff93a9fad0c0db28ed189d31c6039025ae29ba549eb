import { json, readJson, clientIp } from '../lib/http.js';
import { one, all, run, getSettings, setSetting, logEvent } from '../lib/db.js';
import { randomToken, randomHex } from '../lib/crypto.js';
import { currentUser, revokeAllSessions } from '../lib/session.js';
import { validateDisplayName } from '../lib/validate.js';

const ERR = (msg, code = 400) => json({ ok: false, error: msg }, code);

async function requireAdmin(request, env) {
  const user = await currentUser(request, env.DB);
  if (!user) return { error: ERR('请先登录', 401) };
  if (Number(user.is_admin) !== 1) return { error: ERR('没有管理员权限', 403) };
  return { user };
}

/* ============ 概览统计 ============ */
export async function apiAdminStats(request, env) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;

  const totals = {
    users: Number((await one(db, 'SELECT COUNT(*) n FROM users')).n || 0),
    banned: Number((await one(db, 'SELECT COUNT(*) n FROM users WHERE is_banned = 1')).n || 0),
    apps: Number((await one(db, 'SELECT COUNT(*) n FROM apps')).n || 0),
    activeApps: Number((await one(db, 'SELECT COUNT(*) n FROM apps WHERE is_active = 1')).n || 0),
    auths: Number((await one(db, 'SELECT COUNT(*) n FROM authorizations WHERE revoked = 0')).n || 0),
    tokens: Number((await one(db, 'SELECT COUNT(*) n FROM access_tokens WHERE revoked = 0')).n || 0),
    logins: Number((await one(db, "SELECT COUNT(*) n FROM events WHERE type = 'login'")).n || 0),
  };

  const since = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const rows = await all(
    db,
    "SELECT type, created_at FROM events WHERE created_at > ? ORDER BY created_at ASC",
    since
  );

  const days = [];
  const map = new Map();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const item = { label: key.slice(5), register: 0, login: 0, authorize: 0 };
    days.push(item);
    map.set(key, item);
  }
  for (const r of rows) {
    const d = new Date(Number(r.created_at));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const item = map.get(key);
    if (!item) continue;
    if (r.type === 'register') item.register++;
    else if (r.type === 'login') item.login++;
    else if (r.type === 'authorize') item.authorize++;
  }

  return json({ ok: true, totals, days });
}

/* ============ 应用列表 ============ */
export async function apiAdminApps(request, env) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;

  const rows = await all(
    db,
    `SELECT a.*, (SELECT COUNT(*) FROM authorizations z WHERE z.app_id = a.id AND z.revoked = 0) AS auth_count
       FROM apps a ORDER BY a.id DESC`
  );
  return json({ ok: true, items: rows });
}

/* ============ 创建应用 ============ */
export async function apiAdminAppCreate(request, env) {
  const db = env.DB;
  const { user, error } = await requireAdmin(request, env);
  if (error) return error;

  const body = await readJson(request);
  const name = String(body.name || '').trim();
  if (!name) return ERR('请填写应用名称');
  if (Array.from(name).length > 60) return ERR('应用名称过长');

  const redirectUris = String(body.redirect_uris || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!redirectUris.length) return ERR('请至少填写一个回调地址');
  for (const u of redirectUris) {
    if (!/^https?:\/\/[^\s]+$/i.test(u)) return ERR('回调地址必须是完整的 http(s) URL：' + u);
  }

  const scopes = String(body.scopes || 'profile email')
    .split(/[\s,]+/)
    .filter(Boolean)
    .filter((s) => ['profile', 'email', 'user'].includes(s));
  if (!scopes.length) return ERR('请至少选择一项权限');

  const icon = String(body.icon || '').trim();
  if (icon && !/^https?:\/\//i.test(icon) && !icon.startsWith('data:image/')) {
    return ERR('图标需要是 http(s) 直链');
  }

  const clientId = 'al_' + randomHex(10);
  const clientSecret = 'als_' + randomToken('', 30);
  const now = Date.now();

  await run(
    db,
    `INSERT INTO apps(client_id, client_secret, name, description, homepage, icon, redirect_uris, scopes, owner_id, is_active, created_at, updated_at)
     VALUES(?,?,?,?,?,?,?,?,?,1,?,?)`,
    clientId,
    clientSecret,
    name,
    String(body.description || '').trim(),
    String(body.homepage || '').trim(),
    icon,
    redirectUris.join('\n'),
    scopes.join(' '),
    user.id,
    now,
    now
  );

  return json({ ok: true, client_id: clientId, client_secret: clientSecret });
}

/* ============ 更新应用 ============ */
export async function apiAdminAppUpdate(request, env, id) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;

  const app = await one(db, 'SELECT * FROM apps WHERE id = ?', id);
  if (!app) return ERR('应用不存在', 404);

  const body = await readJson(request);
  const name = body.name != null ? String(body.name).trim() : app.name;
  if (!name) return ERR('应用名称不能为空');

  let redirectUris = app.redirect_uris;
  if (body.redirect_uris != null) {
    const list = String(body.redirect_uris)
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (!list.length) return ERR('请至少填写一个回调地址');
    for (const u of list) {
      if (!/^https?:\/\/[^\s]+$/i.test(u)) return ERR('回调地址必须是完整的 http(s) URL：' + u);
    }
    redirectUris = list.join('\n');
  }

  let scopes = app.scopes;
  if (body.scopes != null) {
    const list = String(body.scopes)
      .split(/[\s,]+/)
      .filter(Boolean)
      .filter((s) => ['profile', 'email', 'user'].includes(s));
    if (!list.length) return ERR('请至少选择一项权限');
    scopes = list.join(' ');
  }

  const isActive = body.is_active != null ? (body.is_active ? 1 : 0) : Number(app.is_active);

  await run(
    db,
    `UPDATE apps SET name = ?, description = ?, homepage = ?, icon = ?, redirect_uris = ?, scopes = ?, is_active = ?, updated_at = ?
      WHERE id = ?`,
    name,
    body.description != null ? String(body.description).trim() : app.description,
    body.homepage != null ? String(body.homepage).trim() : app.homepage,
    body.icon != null ? String(body.icon).trim() : app.icon,
    redirectUris,
    scopes,
    isActive,
    Date.now(),
    id
  );

  return json({ ok: true });
}

/* ============ 查看密钥（管理员随时可读） ============ */
export async function apiAdminAppSecret(request, env, id) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;
  const app = await one(db, 'SELECT id, client_id, client_secret, name FROM apps WHERE id = ?', id);
  if (!app) return ERR('应用不存在', 404);
  return json({
    ok: true,
    id: app.id,
    name: app.name,
    client_id: app.client_id,
    client_secret: app.client_secret,
  });
}

/* ============ 重置密钥 ============ */
export async function apiAdminAppRotate(request, env, id) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;
  const app = await one(db, 'SELECT id FROM apps WHERE id = ?', id);
  if (!app) return ERR('应用不存在', 404);
  const secret = 'als_' + randomToken('', 30);
  await run(db, 'UPDATE apps SET client_secret = ?, updated_at = ? WHERE id = ?', secret, Date.now(), id);
  return json({ ok: true, client_secret: secret });
}

/* ============ 删除应用 ============ */
export async function apiAdminAppDelete(request, env, id) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;
  const app = await one(db, 'SELECT * FROM apps WHERE id = ?', id);
  if (!app) return ERR('应用不存在', 404);
  await run(db, 'DELETE FROM authorizations WHERE app_id = ?', id);
  await run(db, 'DELETE FROM access_tokens WHERE app_id = ?', id);
  await run(db, 'DELETE FROM auth_codes WHERE app_id = ?', id);
  await run(db, 'DELETE FROM apps WHERE id = ?', id);
  return json({ ok: true });
}

/* ============ 用户列表 ============ */
export async function apiAdminUsers(request, env) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const size = Math.min(100, Math.max(5, parseInt(url.searchParams.get('size') || '20', 10) || 20));
  const filter = url.searchParams.get('filter') || 'all';

  let where = '1=1';
  const params = [];
  if (q) {
    where += ' AND (LOWER(username) LIKE ? OR LOWER(email) LIKE ? OR display_name LIKE ?)';
    params.push(`%${q.toLowerCase()}%`, `%${q.toLowerCase()}%`, `%${q}%`);
  }
  if (filter === 'banned') where += ' AND is_banned = 1';
  if (filter === 'admin') where += ' AND is_admin = 1';

  const total = Number((await one(db, `SELECT COUNT(*) n FROM users WHERE ${where}`, ...params)).n || 0);
  const rows = await all(
    db,
    `SELECT u.*,
       (SELECT COUNT(*) FROM authorizations z WHERE z.user_id = u.id AND z.revoked = 0) AS auth_count
      FROM users u WHERE ${where} ORDER BY u.id DESC LIMIT ? OFFSET ?`,
    ...params,
    size,
    (page - 1) * size
  );

  return json({
    ok: true,
    total,
    page,
    size,
    items: rows.map((u) => ({
      id: u.id,
      username: u.username,
      display_name: u.display_name,
      email: u.email,
      avatar: u.avatar || '',
      is_admin: Number(u.is_admin),
      is_banned: Number(u.is_banned),
      ban_reason: u.ban_reason || '',
      created_at: u.created_at,
      last_login_at: u.last_login_at,
      last_ip: u.last_ip || '',
      auth_count: Number(u.auth_count || 0),
    })),
  });
}

/* ============ 封禁 / 解封 ============ */
export async function apiAdminUserBan(request, env, id) {
  const db = env.DB;
  const { user, error } = await requireAdmin(request, env);
  if (error) return error;
  if (Number(user.id) === Number(id)) return ERR('不能封禁自己');

  const target = await one(db, 'SELECT * FROM users WHERE id = ?', id);
  if (!target) return ERR('用户不存在', 404);

  const body = await readJson(request);
  const ban = body.ban === true || body.ban === 1 || body.ban === '1';
  const reason = String(body.reason || '').trim().slice(0, 200);

  await run(
    db,
    'UPDATE users SET is_banned = ?, ban_reason = ?, updated_at = ? WHERE id = ?',
    ban ? 1 : 0,
    ban ? reason : '',
    Date.now(),
    id
  );

  if (ban) {
    await revokeAllSessions(db, id);
    await run(db, 'UPDATE access_tokens SET revoked = 1 WHERE user_id = ?', id);
  }

  return json({ ok: true, is_banned: ban ? 1 : 0 });
}

/* ============ 设为管理员 / 取消 ============ */
export async function apiAdminUserAdmin(request, env, id) {
  const db = env.DB;
  const { user, error } = await requireAdmin(request, env);
  if (error) return error;
  if (Number(user.id) === Number(id)) return ERR('不能修改自己的管理员状态');

  const target = await one(db, 'SELECT * FROM users WHERE id = ?', id);
  if (!target) return ERR('用户不存在', 404);

  const body = await readJson(request);
  const makeAdmin = body.is_admin === true || body.is_admin === 1 || body.is_admin === '1';

  await run(db, 'UPDATE users SET is_admin = ?, updated_at = ? WHERE id = ?', makeAdmin ? 1 : 0, Date.now(), id);
  return json({ ok: true, is_admin: makeAdmin ? 1 : 0 });
}

/* ============ 删除用户 ============ */
export async function apiAdminUserDelete(request, env, id) {
  const db = env.DB;
  const { user, error } = await requireAdmin(request, env);
  if (error) return error;
  if (Number(user.id) === Number(id)) return ERR('不能删除自己');

  const target = await one(db, 'SELECT * FROM users WHERE id = ?', id);
  if (!target) return ERR('用户不存在', 404);

  await run(db, 'DELETE FROM sessions WHERE user_id = ?', id);
  await run(db, 'DELETE FROM authorizations WHERE user_id = ?', id);
  await run(db, 'DELETE FROM access_tokens WHERE user_id = ?', id);
  await run(db, 'DELETE FROM auth_codes WHERE user_id = ?', id);
  await run(db, 'DELETE FROM users WHERE id = ?', id);

  return json({ ok: true });
}

/* ============ 站点设置 ============ */
export async function apiAdminSettings(request, env) {
  const db = env.DB;
  const { error } = await requireAdmin(request, env);
  if (error) return error;

  if (request.method === 'GET') {
    return json({ ok: true, settings: await getSettings(db) });
  }

  const body = await readJson(request);
  const allowed = ['site_name', 'site_desc', 'site_icon', 'allow_register'];
  for (const key of allowed) {
    if (body[key] != null) {
      if (key === 'site_name' && !String(body[key]).trim()) return ERR('站点名称不能为空');
      if (key === 'site_icon' && body[key] && !/^https?:\/\//i.test(String(body[key]))) {
        return ERR('站点图标需要是 http(s) 直链');
      }
      if (key === 'allow_register') {
        await setSetting(db, key, body[key] ? '1' : '0');
      } else {
        await setSetting(db, key, String(body[key]).slice(0, 500));
      }
    }
  }

  return json({ ok: true, settings: await getSettings(db) });
}