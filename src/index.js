import { json, html, redirect, preflight, withCors, getCookie, clearCookie, siteOrigin, readJson } from './lib/http.js';
import { one, all, run, getSettings } from './lib/db.js';
import { sha256Hex } from './lib/crypto.js';
import { currentUser, destroySessionCookie, isSecureRequest, SESSION_COOKIE } from './lib/session.js';

import { homePage, docsPage } from './views/home.js';
import { loginPage } from './views/login.js';
import { dashboardPage } from './views/dashboard.js';
import { adminPage } from './views/admin.js';

import {
  apiSendCode,
  apiRegisterVerify,
  apiRegisterCreate,
  apiLogin,
  apiLoginSendCode,
  apiLoginByCode,
  apiLogout,
  apiMe,
  apiUpdateProfile,
  apiChangePassword,
  apiChangeEmailSendCode,
  apiChangeEmailConfirm,
  apiRevokeAuthorization,
  apiMyAuthorizations,
} from './routes/api.js';

import {
  handleAuthorize,
  handleAuthorizeConfirm,
  handleToken,
  handleUserInfo,
  handleRevoke,
} from './routes/oauth.js';

import {
  apiAdminStats,
  apiAdminApps,
  apiAdminAppCreate,
  apiAdminAppUpdate,
  apiAdminAppRotate,
  apiAdminAppSecret,
  apiAdminAppDelete,
  apiAdminUsers,
  apiAdminUserBan,
  apiAdminUserAdmin,
  apiAdminUserDelete,
  apiAdminSettings,
} from './routes/admin.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const method = request.method.toUpperCase();

    // 预检
    if (method === 'OPTIONS') return preflight(request);

    try {
      const res = await route(request, env, ctx, path, method, url);
      // 给 API 与 oauth 响应加 CORS
      if (path.startsWith('/api/') || path.startsWith('/oauth/')) return withCors(request, res);
      return res;
    } catch (e) {
      console.error('Unhandled error:', e);
      if (path.startsWith('/api/') || path.startsWith('/oauth/')) {
        return withCors(
          request,
          json({ ok: false, error: '服务器内部错误', detail: String(e && e.message ? e.message : e) }, 500)
        );
      }
      return html(
        `<!doctype html><html><head><meta charset="utf-8"><title>500</title></head>
         <body style="background:#07070d;color:#eceef7;font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0">
         <div style="text-align:center"><h1 style="font-size:48px;margin:0">500</h1>
         <p style="color:#8f95ad">服务器内部错误，请稍后再试</p>
         <a href="/" style="color:#818cf8">返回首页</a></div>
         </body></html>`,
        500
      );
    }
  },
};

async function route(request, env, ctx, path, method, url) {
  const db = env.DB;

  /* ==================== OAuth ==================== */
  if (path === '/oauth/authorize' && method === 'GET') return handleAuthorize(request, env);
  if (path === '/oauth/authorize/confirm' && method === 'POST') return handleAuthorizeConfirm(request, env);
  if (path === '/oauth/token' && method === 'POST') return handleToken(request, env);
  if (path === '/oauth/userinfo' && method === 'GET') return handleUserInfo(request, env);
  if (path === '/oauth/revoke' && method === 'POST') return handleRevoke(request, env);

  /* ==================== 认证 API ==================== */
  if (path === '/api/register/send-code' && method === 'POST') return apiSendCode(request, env, { purpose: 'register' });
  if (path === '/api/register/verify' && method === 'POST') return apiRegisterVerify(request, env);
  if (path === '/api/register/create' && method === 'POST') return apiRegisterCreate(request, env);
  if (path === '/api/login' && method === 'POST') return apiLogin(request, env);
  if (path === '/api/login/send-code' && method === 'POST') return apiLoginSendCode(request, env);
  if (path === '/api/login/code' && method === 'POST') return apiLoginByCode(request, env);
  if (path === '/api/logout' && method === 'POST') return apiLogout(request, env);
  if (path === '/api/me' && method === 'GET') return apiMe(request, env);
  if (path === '/api/profile' && method === 'POST') return apiUpdateProfile(request, env);
  if (path === '/api/password' && method === 'POST') return apiChangePassword(request, env);
  if (path === '/api/email/send-code' && method === 'POST') return apiChangeEmailSendCode(request, env);
  if (path === '/api/email/change' && method === 'POST') return apiChangeEmailConfirm(request, env);
  if (path === '/api/authorizations' && method === 'GET') return apiMyAuthorizations(request, env);

  const revokeMatch = path.match(/^\/api\/authorizations\/(\d+)\/revoke$/);
  if (revokeMatch && method === 'POST') return apiRevokeAuthorization(request, env, revokeMatch[1]);

  /* ==================== 管理 API ==================== */
  if (path === '/api/admin/stats' && method === 'GET') return apiAdminStats(request, env);
  if (path === '/api/admin/apps' && method === 'GET') return apiAdminApps(request, env);
  if (path === '/api/admin/apps' && method === 'POST') return apiAdminAppCreate(request, env);
  if (path === '/api/admin/settings' && (method === 'GET' || method === 'POST')) return apiAdminSettings(request, env);
  if (path === '/api/admin/users' && method === 'GET') return apiAdminUsers(request, env);

  let m = path.match(/^\/api\/admin\/apps\/(\d+)$/);
  if (m && (method === 'POST' || method === 'PUT')) return apiAdminAppUpdate(request, env, m[1]);

  m = path.match(/^\/api\/admin\/apps\/(\d+)\/rotate$/);
  if (m && method === 'POST') return apiAdminAppRotate(request, env, m[1]);

  m = path.match(/^\/api\/admin\/apps\/(\d+)\/secret$/);
  if (m && method === 'GET') return apiAdminAppSecret(request, env, m[1]);

  m = path.match(/^\/api\/admin\/apps\/(\d+)\/delete$/);
  if (m && method === 'POST') return apiAdminAppDelete(request, env, m[1]);

  m = path.match(/^\/api\/admin\/users\/(\d+)\/ban$/);
  if (m && method === 'POST') return apiAdminUserBan(request, env, m[1]);

  m = path.match(/^\/api\/admin\/users\/(\d+)\/admin$/);
  if (m && method === 'POST') return apiAdminUserAdmin(request, env, m[1]);

  m = path.match(/^\/api\/admin\/users\/(\d+)\/delete$/);
  if (m && method === 'POST') return apiAdminUserDelete(request, env, m[1]);

  /* ==================== 页面 ==================== */
  const site = await getSettings(db);
  const user = await currentUser(request, db);

  // 根路径：已登录直接进仪表板
  if (path === '/' && method === 'GET') {
    if (user) return redirect('/dashboard');
    return html(homePage({ user: null, site }));
  }

  if (path === '/docs' && method === 'GET') {
    return html(docsPage({ user, site, origin: siteOrigin(request, env) }));
  }

  if ((path === '/login' || path === '/register') && method === 'GET') {
    const qTab = url.searchParams.get('tab');
    const tab = path === '/register' || qTab === 'register' ? 'register' : qTab === 'code' ? 'code' : 'login';
    const next = url.searchParams.get('next') || '';
    // 已登录且不是 OAuth 回调 → 直接进仪表板
    if (user && !next) return redirect('/dashboard');
    if (user && next) return redirect(next);
    return html(loginPage({ user: null, site, tab }));
  }

  if (path === '/logout') {
    const token = getCookie(request, SESSION_COOKIE);
    if (token) {
      const id = await sha256Hex(token);
      await run(db, 'DELETE FROM sessions WHERE id = ?', id);
    }
    const redirectTo = url.searchParams.get('redirect') || '/login';
    const safe = redirectTo.startsWith('/') ? redirectTo : '/login';
    return redirect(safe, 302, { 'Set-Cookie': destroySessionCookie(isSecureRequest(request)) });
  }

  if (path === '/dashboard' && method === 'GET') {
    if (!user) return redirect('/login?next=' + encodeURIComponent('/dashboard'));
    const data = await buildDashboardData(db, user);
    return html(dashboardPage({ user, site, ...data }));
  }

  if (path === '/admin' && method === 'GET') {
    if (!user) return redirect('/login?next=' + encodeURIComponent('/admin'));
    if (Number(user.is_admin) !== 1) {
      return html(
        `<!doctype html><html><head><meta charset="utf-8"><title>无权限</title></head>
        <body style="background:#07070d;color:#eceef7;font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0">
        <div style="text-align:center"><h1 style="font-size:22px">403 · 无访问权限</h1>
        <p style="color:#8f95ad">此页面仅限管理员访问</p>
        <a href="/dashboard" style="color:#818cf8">返回仪表板</a></div></body></html>`,
        403
      );
    }
    const data = await buildAdminData(db);
    return html(adminPage({ user, site, ...data }));
  }

  /* ==================== 静态资源兜底 ==================== */
  if (path === '/favicon.ico') {
    return new Response(null, { status: 204 });
  }

  if (path === '/health') {
    return json({ ok: true, ts: Date.now() });
  }

  // 404
  return html(
    `<!doctype html><html><head><meta charset="utf-8"><title>404</title></head>
     <body style="background:#07070d;color:#eceef7;font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0">
     <div style="text-align:center"><h1 style="font-size:64px;margin:0;background:linear-gradient(120deg,#818cf8,#22d3ee);-webkit-background-clip:text;background-clip:text;color:transparent">404</h1>
     <p style="color:#8f95ad">页面不存在</p>
     <a href="/" style="color:#818cf8">返回首页</a></div></body></html>`,
    404
  );
}

/* ---------------- 仪表板数据 ---------------- */
async function buildDashboardData(db, user) {
  const authorizations = await all(
    db,
    `SELECT a.id, a.scope, a.created_at, a.last_used_at, p.name, p.icon, p.homepage
       FROM authorizations a JOIN apps p ON p.id = a.app_id
      WHERE a.user_id = ? AND a.revoked = 0 AND p.is_active = 1
      ORDER BY a.created_at DESC`,
    user.id
  );

  const loginCount = Number(
    (await one(db, "SELECT COUNT(*) n FROM events WHERE user_id = ? AND type = 'login'", user.id)).n || 0
  );

  const since = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const recent = await all(
    db,
    'SELECT type, created_at FROM events WHERE user_id = ? AND created_at > ? ORDER BY created_at ASC',
    user.id,
    since
  );

  const days = [];
  const map = new Map();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const item = { label: key.slice(5), login: 0, auth: 0 };
    days.push(item);
    map.set(key, item);
  }
  for (const r of recent) {
    const d = new Date(Number(r.created_at));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const item = map.get(key);
    if (!item) continue;
    if (r.type === 'login') item.login++;
    else if (r.type === 'authorize') item.auth++;
  }

  const recentLogins = days.reduce((s, d) => s + d.login, 0);

  return {
    authorizations,
    stats: { loginCount, recentLogins },
    activity: days,
  };
}

/* ---------------- 管理后台数据 ---------------- */
async function buildAdminData(db) {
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
  const events = await all(
    db,
    'SELECT type, created_at FROM events WHERE created_at > ? ORDER BY created_at ASC',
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
  for (const r of events) {
    const d = new Date(Number(r.created_at));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const item = map.get(key);
    if (!item) continue;
    if (r.type === 'register') item.register++;
    else if (r.type === 'login') item.login++;
    else if (r.type === 'authorize') item.authorize++;
  }

  const apps = await all(
    db,
    `SELECT a.*, (SELECT COUNT(*) FROM authorizations z WHERE z.app_id = a.id AND z.revoked = 0) AS auth_count
       FROM apps a ORDER BY a.id DESC`
  );

  const users = await all(
    db,
    `SELECT u.id, u.username, u.display_name, u.email, u.avatar, u.is_admin, u.is_banned, u.ban_reason,
            u.created_at, u.last_login_at, u.last_ip,
            (SELECT COUNT(*) FROM authorizations z WHERE z.user_id = u.id AND z.revoked = 0) AS auth_count
       FROM users u ORDER BY u.id DESC LIMIT 200`
  );

  const settings = await getSettings(db);

  return { stats: totals, days, apps, users, settings };
}