import { json, readJson, redirect, html, clientIp, siteOrigin, safeRedirectUri } from '../lib/http.js';
import { one, all, run, getSettings, logEvent } from '../lib/db.js';
import { randomHex } from '../lib/crypto.js';
import { currentUser, verifyBearer } from '../lib/session.js';
import { authorizePage, oauthErrorPage } from '../views/authorize.js';

const AUTH_CODE_TTL = 60 * 1000;              // 授权码 60 秒
const ACCESS_TOKEN_TTL = 60 * 60 * 24 * 30;   // token 30 天（毫秒）

const KNOWN_SCOPES = ['profile', 'email', 'user'];

function parseScope(raw, allowedScopes) {
  const allowed = new Set(String(allowedScopes || '').split(/[\s,]+/).filter(Boolean));
  const requested = String(raw || '').split(/[\s,+]+/).filter(Boolean);
  const list = requested.length ? requested : ['profile', 'email'];
  const out = [];
  for (const s of list) {
    if (allowed.size && !allowed.has(s)) continue;
    if (!KNOWN_SCOPES.includes(s) && !allowed.has(s)) continue;
    if (!out.includes(s)) out.push(s);
  }
  return out.length ? out : ['profile'];
}

function buildUserPayload(user, scopes) {
  const out = {};
  if (scopes.includes('user')) {
    out.id = user.id;
    out.username = user.username;
    out.created_at = new Date(Number(user.created_at)).toISOString();
  } else {
    out.id = user.id;
  }
  if (scopes.includes('profile')) {
    out.name = user.display_name;
    out.display_name = user.display_name;
    out.username = user.username;
    out.avatar = user.avatar || '';
    out.profile_url = '';
  }
  if (scopes.includes('email')) {
    out.email = user.email;
    out.email_verified = true;
  }
  return out;
}

/* ============ GET /oauth/authorize ============ */
export async function handleAuthorize(request, env) {
  const db = env.DB;
  const url = new URL(request.url);
  const q = url.searchParams;

  const clientId = (q.get('client_id') || '').trim();
  const redirectUri = (q.get('redirect_uri') || '').trim();
  const state = q.get('state') || '';
  const rawScope = q.get('scope') || '';

  const site = await getSettings(db);
  const origin = siteOrigin(request, env);
  const backTo = '/oauth/authorize?' + q.toString();

  if (!clientId) {
    return html(oauthErrorPage({ site, title: '缺少 client_id', message: '请求中没有提供 client_id 参数，请检查你的接入代码。' }), 400);
  }

  const app = await one(db, 'SELECT * FROM apps WHERE client_id = ?', clientId);
  if (!app) {
    return html(oauthErrorPage({ site, title: '应用不存在', message: 'client_id 无效，或该应用已被删除。', detail: clientId }), 400);
  }
  if (Number(app.is_active) !== 1) {
    return html(oauthErrorPage({ site, title: '应用已停用', message: `「${app.name}」当前已被管理员停用，无法继续授权。` }), 403);
  }

  if (!redirectUri) {
    return html(oauthErrorPage({ site, title: '缺少 redirect_uri', message: '请在请求中带上 redirect_uri，且必须与应用配置的白名单完全一致。' }), 400);
  }
  const matched = safeRedirectUri(redirectUri, app.redirect_uris);
  if (!matched) {
    return html(
      oauthErrorPage({
        site,
        title: '回调地址未授权',
        message: '该 redirect_uri 不在应用的回调地址白名单中，请联系应用开发者或管理员添加。',
        detail: redirectUri,
      }),
      400
    );
  }

  const user = await currentUser(request, db);
  if (!user) {
    return redirect('/login?next=' + encodeURIComponent(url.pathname + url.search), 302);
  }

  const scopeList = parseScope(rawScope, app.scopes);

  return html(
    authorizePage({
      user,
      site,
      app,
      scopeList,
      params: {
        client_id: clientId,
        redirect_uri: redirectUri,
        scope: scopeList.join(' '),
        state,
        backTo,
      },
    })
  );
}

/* ============ POST /oauth/authorize/confirm ============ */
export async function handleAuthorizeConfirm(request, env) {
  const db = env.DB;
  const body = await readJson(request);

  const clientId = String(body.client_id || '').trim();
  const redirectUri = String(body.redirect_uri || '').trim();
  const state = String(body.state || '');
  const action = String(body.action || 'allow');

  const app = await one(db, 'SELECT * FROM apps WHERE client_id = ?', clientId);
  if (!app) return json({ ok: false, error: '应用不存在' }, 400);
  if (Number(app.is_active) !== 1) return json({ ok: false, error: '应用已停用' }, 403);

  const matched = safeRedirectUri(redirectUri, app.redirect_uris);
  if (!matched) return json({ ok: false, error: '回调地址未授权' }, 400);

  const user = await currentUser(request, db);
  if (!user) return json({ ok: false, error: '登录状态已失效，请重新登录' }, 401);

  const withState = (target, extra = {}) => {
    const u = new URL(target);
    for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
    if (state) u.searchParams.set('state', state);
    return u.toString();
  };

  if (action === 'deny') {
    return json({ ok: true, redirect: withState(redirectUri, { error: 'access_denied', error_description: '用户拒绝了授权请求' }) });
  }

  const scopeList = parseScope(body.scope, app.scopes);
  const scope = scopeList.join(' ');
  const now = Date.now();

  // 记录 / 更新授权关系
  const existing = await one(db, 'SELECT * FROM authorizations WHERE user_id = ? AND app_id = ?', user.id, app.id);
  if (existing) {
    await run(
      db,
      'UPDATE authorizations SET scope = ?, revoked = 0, last_used_at = ? WHERE id = ?',
      scope,
      now,
      existing.id
    );
  } else {
    await run(
      db,
      'INSERT INTO authorizations(user_id, app_id, scope, created_at, last_used_at, revoked) VALUES(?,?,?,?,?,0)',
      user.id,
      app.id,
      scope,
      now,
      now
    );
  }

  // 一次性授权码
  const code = randomHex(24);
  await run(
    db,
    'INSERT INTO auth_codes(code, user_id, app_id, redirect_uri, scope, created_at, expires_at, used) VALUES(?,?,?,?,?,?,?,0)',
    code,
    user.id,
    app.id,
    redirectUri,
    scope,
    now,
    now + AUTH_CODE_TTL
  );

  await logEvent(db, 'authorize', { userId: user.id, appId: app.id, ip: clientIp(request) });

  return json({ ok: true, redirect: withState(redirectUri, { code }) });
}

/* ============ POST /oauth/token ============ */
export async function handleToken(request, env) {
  const db = env.DB;
  let body = {};
  const ct = request.headers.get('Content-Type') || '';

  if (ct.includes('application/json')) {
    body = await readJson(request);
  } else {
    const text = await request.text();
    body = Object.fromEntries(new URLSearchParams(text));
  }

  const grantType = String(body.grant_type || 'authorization_code');

  // client 凭据也允许通过 Basic Auth 传
  let clientId = String(body.client_id || '').trim();
  let clientSecret = String(body.client_secret || '').trim();
  const auth = request.headers.get('Authorization') || '';
  const basic = auth.match(/^Basic\s+(.+)$/i);
  if (basic && (!clientId || !clientSecret)) {
    try {
      const [id, secret] = atob(basic[1]).split(':');
      clientId = clientId || id;
      clientSecret = clientSecret || secret;
    } catch {
      /* ignore */
    }
  }

  if (!clientId || !clientSecret) {
    return json({ error: 'invalid_client', error_description: '缺少 client_id 或 client_secret' }, 401);
  }

  const app = await one(db, 'SELECT * FROM apps WHERE client_id = ?', clientId);
  if (!app || app.client_secret !== clientSecret) {
    return json({ error: 'invalid_client', error_description: 'client_id 或 client_secret 不正确' }, 401);
  }
  if (Number(app.is_active) !== 1) {
    return json({ error: 'invalid_client', error_description: '应用已停用' }, 403);
  }

  if (grantType !== 'authorization_code') {
    return json({ error: 'unsupported_grant_type', error_description: '仅支持 authorization_code' }, 400);
  }

  const code = String(body.code || '').trim();
  if (!code) return json({ error: 'invalid_request', error_description: '缺少 code' }, 400);

  const row = await one(db, 'SELECT * FROM auth_codes WHERE code = ?', code);
  if (!row) return json({ error: 'invalid_grant', error_description: '授权码无效' }, 400);
  if (Number(row.used) === 1) return json({ error: 'invalid_grant', error_description: '授权码已使用' }, 400);
  if (Number(row.expires_at) < Date.now()) return json({ error: 'invalid_grant', error_description: '授权码已过期' }, 400);
  if (Number(row.app_id) !== Number(app.id)) {
    return json({ error: 'invalid_grant', error_description: '授权码与应用不匹配' }, 400);
  }

  const redirectUri = String(body.redirect_uri || '').trim();
  if (redirectUri && redirectUri !== row.redirect_uri) {
    return json({ error: 'invalid_grant', error_description: 'redirect_uri 与授权时不一致' }, 400);
  }

  await run(db, 'UPDATE auth_codes SET used = 1 WHERE code = ?', code);

  // 吊销该用户在此应用的旧 token，保证一应用一活跃 token
  await run(db, 'UPDATE access_tokens SET revoked = 1 WHERE user_id = ? AND app_id = ?', row.user_id, row.app_id);

  const token = 'al_' + randomHex(32);
  const now = Date.now();
  await run(
    db,
    'INSERT INTO access_tokens(token, user_id, app_id, scope, created_at, expires_at, last_used_at, revoked) VALUES(?,?,?,?,?,?,?,0)',
    token,
    row.user_id,
    row.app_id,
    row.scope,
    now,
    now + ACCESS_TOKEN_TTL,
    now
  );

  await run(db, 'UPDATE authorizations SET last_used_at = ?, revoked = 0 WHERE user_id = ? AND app_id = ?', now, row.user_id, row.app_id);

  return json({
    access_token: token,
    token_type: 'Bearer',
    expires_in: Math.floor(ACCESS_TOKEN_TTL / 1000),
    scope: row.scope,
  });
}

/* ============ GET /oauth/userinfo ============ */
export async function handleUserInfo(request, env) {
  const t = await verifyBearer(request, env.DB);
  if (!t) return json({ error: 'invalid_token', error_description: '访问令牌无效或已过期' }, 401);

  const user = await one(env.DB, 'SELECT * FROM users WHERE id = ?', t.user_id);
  if (!user) return json({ error: 'invalid_token' }, 401);
  if (Number(user.is_banned) === 1) return json({ error: 'account_banned', error_description: '账号已被封禁' }, 403);

  const scopes = String(t.scope || '').split(/\s+/).filter(Boolean);
  const payload = buildUserPayload(user, scopes);

  return json(payload, 200, {
    'Cache-Control': 'no-store',
  });
}

/* ============ POST /oauth/revoke ============ */
export async function handleRevoke(request, env) {
  const db = env.DB;
  const body = await readJson(request);
  const token = String(body.token || '').trim();
  if (token) {
    await run(db, 'UPDATE access_tokens SET revoked = 1 WHERE token = ?', token);
  }
  return json({ ok: true });
}

export { buildUserPayload };