# Node.js 接入

> 前置阅读：[index.md](./index.md)（流程与接口）
> 示例代码：[`examples/nodejs/`](../examples/nodejs/)

Node.js 侧要做的事只有三件：**攒授权 URL、换 token、保存会话**。下面给 Express（最常见）和原生 `http`（零依赖）两套，都已封装成可复制的函数。

---

## 一、安装与准备

```bash
npm init -y
npm i express express-session
```

```bash
# .env
AUTH_ORIGIN=https://auth.example.com
AUTH_CLIENT_ID=al_你的ClientID
AUTH_CLIENT_SECRET=als_你的ClientSecret
AUTH_REDIRECT_URI=https://app.example.com/auth/callback
SESSION_SECRET=随便一串足够长的随机字符
```

> Node 18+ 自带全局 `fetch`，不用装 axios。也自带 `crypto.randomUUID()` / `randomBytes()`。

---

## 二、核心三个函数

先写一个 `auth.js`，跟框架无关，Express / Koa / Next 都能用：

```js
// auth.js
const AUTH   = process.env.AUTH_ORIGIN;
const CID    = process.env.AUTH_CLIENT_ID;
const SECRET = process.env.AUTH_CLIENT_SECRET;
const RU     = process.env.AUTH_REDIRECT_URI;

/** 1. 生成授权地址 */
export function authorizeUrl(state) {
  const p = new URLSearchParams({
    client_id: CID,
    redirect_uri: RU,
    scope: 'profile email user',
    state,
  });
  return `${AUTH}/oauth/authorize?${p}`;
}

/** 2. code 换 token */
export async function exchangeToken(code) {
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
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.error || '换 token 失败');
  }
  return data;                            // { access_token, expires_in, ... }
}

/** 3. 取用户信息 */
export async function fetchUserInfo(accessToken) {
  const res = await fetch(`${AUTH}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) return null;    // token 失效 → 让调用方跳登录
  if (!res.ok) throw new Error('取用户信息失败');
  return res.json();                      // { id, username, name, email, avatar, ... }
}

/** 4. 撤销（解绑时用） */
export async function revoke(accessToken) {
  await fetch(`${AUTH}/oauth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: accessToken }),
  });
}
```

> 错误处理别偷懒：`data.error === 'invalid_grant'` 通常是 code 用了第二次或过期，直接提示「请重新登录」，不要原样把错误弹给用户。

---

## 三、Express 完整示例

```js
// server.js
import express from 'express';
import session from 'express-session';
import crypto from 'node:crypto';
import { authorizeUrl, exchangeToken, fetchUserInfo, revoke } from './auth.js';

const app = express();
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',  // 本地 http 要关掉
    maxAge: 30 * 24 * 3600 * 1000,
  },
}));

// ① 点「登录」→ 生成 state，跳授权页
app.get('/auth/login', (req, res) => {
  const state = crypto.randomBytes(16).toString('hex');
  req.session.oauthState = state;
  res.redirect(authorizeUrl(state));
});

// ② 回调：校验 state → 换 token → 取用户 → 落会话
app.get('/auth/callback', async (req, res) => {
  const { code, state, error } = req.query;
  const saved = req.session.oauthState;
  delete req.session.oauthState;

  if (error) return res.redirect('/?error=denied');
  if (!code || !state || state !== saved) {
    return res.status(400).send('state 校验失败，请重新登录');
  }

  try {
    const tok = await exchangeToken(code);
    const me  = await fetchUserInfo(tok.access_token);

    // TODO: 这里替换成你的数据库
    req.session.user = {
      authLoginId: me.id,
      username: me.username,
      name: me.name || me.username,
      email: me.email || null,
      avatar: me.avatar || null,
    };
    req.session.accessToken = tok.access_token;
    res.redirect('/dashboard');
  } catch (e) {
    console.error('[oauth]', e);
    res.status(500).send('登录失败：' + e.message);
  }
});

// ③ 需要登录的页面
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/auth/login');
  next();
}

app.get('/dashboard', requireLogin, (req, res) => {
  res.json({ ok: true, user: req.session.user });
});

// ④ 前端轮询当前身份
app.get('/api/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ ok: false });
  res.json({ ok: true, user: req.session.user });
});

// ⑤ 退出（只清本地会话，不动认证中心）
app.post('/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// ⑥ 解绑：撤销 token + 清会话
app.post('/auth/unbind', requireLogin, async (req, res) => {
  try {
    if (req.session.accessToken) await revoke(req.session.accessToken);
  } catch (e) {
    console.warn('[revoke]', e.message);   // 撤销失败也继续清本地
  }
  req.session.destroy(() => res.json({ ok: true }));
});

app.listen(3000, () => console.log('http://localhost:3000'));
```

### 几个坑

| 坑 | 说明 |
| --- | --- |
| `cookie.secure` | 本地 `http://localhost` 开了 `secure: true` 会话根本存不住。用 `NODE_ENV` 判断。 |
| `sameSite: 'strict'` | 授权中心 302 回你的站点属于跨站跳转，`strict` 可能导致 Cookie 不带。用 `lax`。 |
| `saveUninitialized: false` | 允许只存有内容的会话，减少空 Cookie |
| 忘了 `delete req.session.oauthState` | state 会被复用，防重放失效 |

---

## 四、原生 `http` 零依赖版

不想装 `express-session` 的话，自己用一个签名 Cookie 存 state：

```js
// raw.mjs
import http from 'node:http';
import crypto from 'node:crypto';

const AUTH   = process.env.AUTH_ORIGIN;
const CID    = process.env.AUTH_CLIENT_ID;
const SECRET = process.env.AUTH_CLIENT_SECRET;
const RU     = process.env.AUTH_REDIRECT_URI;
const KEY    = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

/** 签名：base64(payload).hmac */
function sign(obj) {
  const body = Buffer.from(JSON.stringify(obj)).toString('base64url');
  const mac  = crypto.createHmac('sha256', KEY).update(body).digest('base64url');
  return `${body}.${mac}`;
}
function unsign(str = '') {
  const [body, mac] = str.split('.');
  if (!body || !mac) return null;
  const want = crypto.createHmac('sha256', KEY).update(body).digest('base64url');
  if (mac.length !== want.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(want))) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
}

function parseCookies(req) {
  return Object.fromEntries(
    (req.headers.cookie || '').split(';').filter(Boolean).map(s => {
      const i = s.indexOf('=');
      return [s.slice(0, i).trim(), decodeURIComponent(s.slice(i + 1))];
    })
  );
}
function setCookie(res, name, val) {
  res.setHeader('Set-Cookie',
    `${name}=${encodeURIComponent(val)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const session = unsign(parseCookies(req).sid) || {};

  // 登录
  if (url.pathname === '/auth/login') {
    const state = crypto.randomBytes(16).toString('hex');
    setCookie(res, 'sid', sign({ ...session, oauthState: state }));
    const p = new URLSearchParams({
      client_id: CID, redirect_uri: RU, scope: 'profile email user', state,
    });
    res.writeHead(302, { Location: `${AUTH}/oauth/authorize?${p}` });
    return res.end();
  }

  // 回调
  if (url.pathname === '/auth/callback') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    if (!code || state !== session.oauthState) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('state 校验失败');
    }

    const tr = await fetch(`${AUTH}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code', code,
        client_id: CID, client_secret: SECRET, redirect_uri: RU,
      }),
    });
    const tok = await tr.json();
    if (!tr.ok) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('换 token 失败：' + (tok.error_description || tok.error));
    }

    const ur = await fetch(`${AUTH}/oauth/userinfo`, {
      headers: { Authorization: `Bearer ${tok.access_token}` },
    });
    const me = await ur.json();

    setCookie(res, 'sid', sign({
      authLoginId: me.id,
      username: me.username,
      name: me.name || me.username,
      email: me.email || null,
      avatar: me.avatar || null,
      accessToken: tok.access_token,
    }));
    res.writeHead(302, { Location: '/dashboard' });
    return res.end();
  }

  // 首页 / 仪表板
  if (url.pathname === '/dashboard') {
    if (!session.authLoginId) {
      res.writeHead(302, { Location: '/auth/login' });
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({
      id: session.authLoginId, name: session.name, email: session.email,
    }, null, 2));
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<a href="/auth/login">用 Auth Login 登录</a>`);
});

server.listen(3000, () => console.log('http://localhost:3000'));
```

> ⚠️ 这个 `sign()` 是简化实现。生产环境建议直接用 `iron-session` 或 `cookie-session`，别自己写加密。

---

## 五、Next.js / Hono 提示

| 框架 | 要点 |
| --- | --- |
| **Next.js App Router** | 用 Route Handler（`app/auth/callback/route.js`）处理回调；state 存 `cookies()`。`exchangeToken` 只能在服务端调（Route Handler / Server Action），**不要**放 Client Component。 |
| **Next.js Pages Router** | `pages/api/auth/callback.js` 里换 token，`res.setHeader('Set-Cookie', ...)` 写会话 |
| **Hono** | `c.req.query('code')`，`setCookie(c, ...)`，`c.redirect(...)`。state 存 `getSignedCookie` |
| **Koa** | `ctx.session`（koa-session），逻辑与 Express 一致 |
| **Fastify** | `@fastify/session`，回调里用 `await fastify.inject` 或直接 `fetch` |

Next.js 服务端换 token 片段：

```js
// app/auth/callback/route.js
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const code  = searchParams.get('code');
  const state = searchParams.get('state');
  const saved = cookies().get('oauth_state')?.value;

  if (!code || state !== saved) {
    return NextResponse.json({ ok: false, message: 'state 校验失败' }, { status: 400 });
  }

  const tok = await fetch(`${process.env.AUTH_ORIGIN}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: process.env.AUTH_CLIENT_ID,
      client_secret: process.env.AUTH_CLIENT_SECRET,
      redirect_uri: process.env.AUTH_REDIRECT_URI,
    }),
  }).then(r => r.json());

  // 后续写你自己的 Cookie / DB...
  const res = NextResponse.redirect(new URL('/dashboard', req.url));
  res.cookies.delete('oauth_state');
  return res;
}
```

---

## 六、用户表与建号

```sql
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  auth_login_id BIGINT UNIQUE NOT NULL,   -- 认证中心 id，强关联键
  username      VARCHAR(64),
  email         VARCHAR(190),
  avatar        TEXT,
  created_at    TIMESTAMPTZ DEFAULT now()
);
```

```js
async function upsertUser(db, me) {
  const { rows } = await db.query('SELECT * FROM users WHERE auth_login_id=$1', [me.id]);
  if (rows.length) {
    await db.query(
      'UPDATE users SET username=$1, email=$2, avatar=$3 WHERE auth_login_id=$4',
      [me.username, me.email ?? null, me.avatar ?? null, me.id]
    );
    return rows[0];
  }
  const r = await db.query(
    'INSERT INTO users (auth_login_id, username, email, avatar) VALUES ($1,$2,$3,$4) RETURNING *',
    [me.id, me.username, me.email ?? null, me.avatar ?? null]
  );
  return r.rows[0];
}
```

> 用 `auth_login_id`（即 `me.id`）做关联，不要用 `email`——用户可以换绑邮箱。

---

## 七、上线检查

- [ ] `AUTH_CLIENT_SECRET` 只在服务端环境变量里，`.env` 已进 `.gitignore`
- [ ] `cookie.secure = true`（生产 HTTPS）
- [ ] `sameSite: 'lax'` 及以上
- [ ] state 用完即删，比较用 `timingSafeEqual` / `hash_equals`
- [ ] `fetch` 失败、`invalid_grant`、401 都有分支处理
- [ ] 日志里没有打印 `client_secret` 和 `access_token`

---

## 八、下一步

| 想做的事 | 去看 |
| --- | --- |
| 前端按钮 / 回调页怎么写 | [html.md](./html.md) |
| PHP / 虚拟主机版本 | [php.md](./php.md) |
| 报错了 | [faq.md](./faq.md) |