/**
 * ============================================================================
 *  Auth Login · 零依赖示例（只用 node 内置模块）
 * ----------------------------------------------------------------------------
 *  不需要 npm install，不需要 Express。
 *
 *  运行：
 *    AUTH_ORIGIN=https://auth.example.com \
 *    AUTH_CLIENT_ID=al_xxx \
 *    AUTH_CLIENT_SECRET=als_xxx \
 *    AUTH_REDIRECT_URI=http://localhost:3000/auth/callback \
 *    node raw.mjs
 *
 *  打开 http://localhost:3000
 * ============================================================================
 */

import http from 'node:http';
import crypto from 'node:crypto';

const AUTH   = (process.env.AUTH_ORIGIN || '').replace(/\/+$/, '');
const CID    = process.env.AUTH_CLIENT_ID || '';
const SECRET = process.env.AUTH_CLIENT_SECRET || '';
const RU     = process.env.AUTH_REDIRECT_URI || '';
const SCOPE  = process.env.AUTH_SCOPE || 'profile email user';
const PORT   = Number(process.env.PORT || 3000);
const KEY    = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE = 'alsid';

for (const [k, v] of Object.entries({ AUTH_ORIGIN: AUTH, AUTH_CLIENT_ID: CID, AUTH_CLIENT_SECRET: SECRET, AUTH_REDIRECT_URI: RU })) {
  if (!v) console.warn(`[warn] 环境变量 ${k} 为空`);
}

/* ---------------------------------------------------------------------------
   会话：base64url(payload).hmacSha256
   示例用，生产请换 iron-session / cookie-session
   --------------------------------------------------------------------------- */
function sign(obj) {
  const body = Buffer.from(JSON.stringify(obj)).toString('base64url');
  const mac  = crypto.createHmac('sha256', KEY).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function unsign(str) {
  if (typeof str !== 'string') return null;
  const i = str.lastIndexOf('.');
  if (i <= 0) return null;
  const body = str.slice(0, i);
  const mac  = str.slice(i + 1);
  const want = crypto.createHmac('sha256', KEY).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
}

function readSession(req) {
  const raw = parseCookies(req)[COOKIE];
  return unsign(raw) || {};
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const p = part.trim();
    if (!p) continue;
    const i = p.indexOf('=');
    if (i < 0) continue;
    out[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1));
  }
  return out;
}

function cookieHeader(value, req) {
  // 本地 http 不带 Secure，否则浏览器直接丢弃
  const secure = (req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted) ? '; Secure' : '';
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`;
}

/* ---------------------------------------------------------------------------
   小工具
   --------------------------------------------------------------------------- */
const ESC = {
  '&': '&amp;', '<': '&lt;', '>': '&gt;',
  [String.fromCharCode(34)]: '&#' + '34;',
  [String.fromCharCode(39)]: '&#' + '39;',
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c] || c);

function sendHtml(res, status, html, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...extraHeaders });
  res.end(html);
}

function sendJson(res, status, obj, extraHeaders = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
  res.end(JSON.stringify(obj));
}

function redirect(res, location, extraHeaders = {}) {
  res.writeHead(302, { Location: location, ...extraHeaders });
  res.end();
}

async function oauthToken(code) {
  const res = await fetch(`${AUTH}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: CID,
      client_secret: SECRET,
      redirect_uri: RU,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error_description || data.error || `HTTP ${res.status}`);
    err.oauthError = data.error;
    throw err;
  }
  return data;
}

async function oauthUser(token) {
  const res = await fetch(`${AUTH}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error_description || `HTTP ${res.status}`);
  return data;
}

function page(title, body) {
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.7 system-ui,sans-serif;
       background:#0b1020;color:#e9edf7}
  .card{padding:32px 28px;border-radius:16px;background:rgba(255,255,255,.06);
        border:1px solid rgba(255,255,255,.12);text-align:center;width:min(420px,90vw)}
  a.btn{display:inline-block;margin:6px 4px;padding:10px 20px;border-radius:10px;color:#fff;
        text-decoration:none;background:linear-gradient(135deg,#6366f1,#8b5cf6)}
  a.ghost{background:transparent;border:1px solid rgba(255,255,255,.25)}
  .err{color:#fb7185;font-size:14px}
  code{background:rgba(255,255,255,.1);padding:1px 5px;border-radius:4px;font-size:13px}
</style></head>
<body><div class="card">${body}</div></body></html>`;
}

/* ---------------------------------------------------------------------------
   服务器
   --------------------------------------------------------------------------- */
const server = http.createServer(async (req, res) => {
  const url  = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const sess = readSession(req);
  const path = url.pathname;

  try {
    // 首页
    if (path === '/') {
      if (sess.authLoginId) {
        return sendHtml(res, 200, page('已登录', `
          <h2>你好，${esc(sess.name || sess.username)}</h2>
          <p>${esc(sess.email || '无邮箱')}</p>
          <p>
            <a class="btn" href="/dashboard">控制台</a>
            <a class="btn ghost" href="/auth/logout">退出</a>
          </p>`));
      }
      const denied = url.searchParams.get('error') === 'denied';
      return sendHtml(res, 200, page('登录', `
        <h2>零依赖示例</h2>
        <p>用 Auth Login 账号登录</p>
        ${denied ? '<p class="err">你取消了授权</p>' : ''}
        <p><a class="btn" href="/auth/login">用 Auth Login 登录</a></p>`));
    }

    // 发起登录
    if (path === '/auth/login') {
      const state = crypto.randomBytes(16).toString('hex');
      const p = new URLSearchParams({
        client_id: CID, redirect_uri: RU, scope: SCOPE, state,
      });
      return redirect(res, `${AUTH}/oauth/authorize?${p}`, {
        'Set-Cookie': cookieHeader(sign({ ...sess, oauthState: state }), req),
      });
    }

    // 回调
    if (path === '/auth/callback') {
      const code  = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const errq  = url.searchParams.get('error');

      if (errq) return redirect(res, '/?error=denied');

      const saved = typeof sess.oauthState === 'string' ? sess.oauthState : '';
      const ok = state && saved && state.length === saved.length
        && crypto.timingSafeEqual(Buffer.from(state), Buffer.from(saved));

      if (!ok) return sendHtml(res, 400, page('校验失败', '<p class="err">登录状态校验失败，请重新登录。</p>'));

      const tok = await oauthToken(code);
      const me  = await oauthUser(tok.access_token);
      if (!me) return sendHtml(res, 401, page('已失效', '<p class="err">授权已失效，请重新登录。</p>'));

      const next = {
        authLoginId: me.id,
        username: me.username,
        name: me.name || me.username,
        email: me.email ?? null,
        avatar: me.avatar || null,
        accessToken: tok.access_token,
      };
      return redirect(res, '/dashboard', { 'Set-Cookie': cookieHeader(sign(next), req) });
    }

    // 控制台
    if (path === '/dashboard') {
      if (!sess.authLoginId) return redirect(res, '/auth/login');
      return sendHtml(res, 200, page('控制台', `
        <h2>${esc(sess.name || sess.username)}</h2>
        <p>@${esc(sess.username)}</p>
        <p>${esc(sess.email || '无邮箱')}</p>
        <p><code>id: ${esc(sess.authLoginId)}</code></p>
        <p>
          <a class="btn" href="/auth/refresh">刷新资料</a>
          <a class="btn ghost" href="/auth/logout">退出</a>
        </p>`));
    }

    // 用 token 再取一次资料，验证 token 还有效
    if (path === '/auth/refresh') {
      if (!sess.accessToken) return redirect(res, '/auth/login');
      const me = await oauthUser(sess.accessToken);
      if (!me) return redirect(res, '/auth/login');   // token 失效 → 重新登录
      const next = { ...sess, name: me.name || me.username, email: me.email ?? sess.email, avatar: me.avatar || sess.avatar };
      return redirect(res, '/dashboard', { 'Set-Cookie': cookieHeader(sign(next), req) });
    }

    // 退出（仅本地）
    if (path === '/auth/logout') {
      return redirect(res, '/', {
        'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Max-Age=0`,
      });
    }

    sendHtml(res, 404, page('404', '<p class="err">页面不存在</p><p><a href="/">回首页</a></p>'));
  } catch (e) {
    console.error('[oauth]', e.message);
    // 重复回调：code 已用过但浏览器已有会话，直接放行
    if (e.oauthError === 'invalid_grant' && sess.authLoginId) {
      return redirect(res, '/dashboard');
    }
    sendHtml(res, 500, page('出错', `<p class="err">${esc(e.message)}</p><p><a href="/">回首页</a></p>`));
  }
});

server.listen(PORT, () => {
  console.log(`http://localhost:${PORT}`);
  if (RU) console.log(`回调地址：${RU}`);
});