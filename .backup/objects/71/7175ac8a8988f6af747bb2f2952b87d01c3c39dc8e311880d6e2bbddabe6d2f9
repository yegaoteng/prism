# HTML / 前端 JS 接入

> 前置阅读：[index.md](./index.md)（流程与接口）。
> 示例代码：[`examples/html/`](../examples/html/)

---

## 先说清楚一件事

**纯前端拿不到 token。** 这是 OAuth 2.0 授权码模式的硬性约束，不是本项目的限制。

原因：换 token 必须带 `client_secret`，而前端代码是公开的——浏览器里按 F12 就能看到，`localStorage` 里的值也一样。Secret 一旦泄露，任何人都能冒充你的应用。

所以前端能做的只有**第一段**：

```
前端：拼授权地址 → 跳转
        ↓（用户授权）
认证中心：302 回你的回调地址，URL 上带 code
        ↓
后端：用 code + secret 换 token
```

### 三种可行架构

| 架构 | 前端做什么 | 谁换 token | 适用 |
| --- | --- | --- | --- |
| **A. 前端 + 后端** | 只负责跳转 | 你的后端 | 有服务端，**推荐** |
| **B. 前端 + 云函数** | 只负责跳转 | 云函数 / Serverless | 纯静态站 + Vercel/Netlify Functions |
| **C. 纯静态，无任何后端** | 跳转 + 读回 userinfo | ❌ 做不到 | 只能用 `code` 做一次性校验，见文末 |

本文重点讲 **A / B**，最后说明 **C 的边界在哪**。

---

## 一、最小 HTML 页面

一个按钮就够了。整个前端逻辑就是把参数拼成 URL 然后跳过去。

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>登录</title>
</head>
<body>
  <h1>我的项目</h1>
  <a id="login" href="#">用 Auth Login 登录</a>

  <script>
    // 只需要三个公开信息，Client Secret 绝对不要放这里
    const AUTH_ORIGIN  = 'https://auth.example.com';
    const CLIENT_ID    = 'al_你的ClientID';
    const REDIRECT_URI = location.origin + '/auth/callback.html';

    function makeState() {
      // 16 字节随机 → 32 位十六进制
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    }

    document.getElementById('login').addEventListener('click', (e) => {
      e.preventDefault();

      const state = makeState();
      // 存起来，回调时要对比
      sessionStorage.setItem('oauth_state', state);

      const q = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        scope: 'profile email user',
        state,
      });

      location.href = `${AUTH_ORIGIN}/oauth/authorize?${q}`;
    });
  </script>
</body>
</html>
```

### 为什么 `state` 要存 `sessionStorage`

`state` 的作用是证明「这次回调是我发起的，不是我诱导你点的」。

- 存 `sessionStorage`：标签页级隔离，关闭即清，够用且干净
- 存 `localStorage`：多标签页会互相覆盖，不推荐
- 存 `Cookie`：需要后端配合，纯前端没必要

---

## 二、回调页

认证中心授权后会跳到：

```
https://app.example.com/auth/callback.html?code=CODE_abc123&state=STATE_xyz
```

回调页要做三件事：**校验 state → 把 code 交给后端 → 按结果跳转**。

```html
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>登录中…</title>
  <style>
    body{font:15px/1.6 system-ui,sans-serif;display:grid;place-items:center;height:100vh;margin:0;background:#0b1020;color:#e9edf7}
    .box{text-align:center;max-width:420px;padding:24px}
    .spin{width:26px;height:26px;border:3px solid rgba(255,255,255,.15);border-top-color:#6366f1;
          border-radius:50%;animation:r .8s linear infinite;margin:0 auto 14px}
    @keyframes r{to{transform:rotate(360deg)}}
    .err{color:#fb7185}
    a{color:#818cf8}
  </style>
</head>
<body>
<div class="box">
  <div class="spin" id="spin"></div>
  <p id="msg">正在完成登录…</p>
</div>

<script>
const AUTH_ORIGIN = 'https://auth.example.com';
const API_BASE    = 'https://app.example.com';   // 你的后端

(async function main() {
  const msg  = document.getElementById('msg');
  const spin = document.getElementById('spin');

  const params = new URLSearchParams(location.search);

  // ① 用户点了「拒绝」
  const err = params.get('error');
  if (err) {
    spin.remove();
    msg.className = 'err';
    msg.innerHTML = '你取消了授权。<br><a href="/">返回首页</a>';
    return;
  }

  const code  = params.get('code');
  const state = params.get('state');
  const saved = sessionStorage.getItem('oauth_state');

  // ② 校验 state
  if (!code || !state || !saved || state !== saved) {
    spin.remove();
    msg.className = 'err';
    msg.innerHTML = '登录状态校验失败，请重新登录。<br><a href="/">返回首页</a>';
    return;
  }
  sessionStorage.removeItem('oauth_state');   // 用掉就删，防重放

  // ③ 把 code 交给后端，由后端换 token
  try {
    const res = await fetch(API_BASE + '/api/auth/callback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',                 // 带上你自己的会话 Cookie
      body: JSON.stringify({ code }),
    });

    const data = await res.json();

    if (!res.ok) {
      spin.remove();
      msg.className = 'err';
      msg.textContent = '登录失败：' + (data.message || '未知错误');
      return;
    }

    // ④ 成功，跳到你自己的页面
    location.replace(data.redirect || '/dashboard');
  } catch (e) {
    spin.remove();
    msg.className = 'err';
    msg.textContent = '网络错误，请重试';
  }
})();
</script>
</body>
</html>
```

### 关键点

| 点 | 说明 |
| --- | --- |
| `credentials: 'include'` | 跨域请求要带 Cookie，后端也要配 `Access-Control-Allow-Credentials: true` 且 `Allow-Origin` 不能是 `*` |
| `location.replace()` | 用 replace 而不是 href，避免用户点后退又触发一次回调 |
| 前端**不碰** `client_secret` | 它只发一个 `{code}`，换 token 是后端的事 |
| `state` 用完即删 | 同一个 state 不能复用 |

---

## 三、配套后端接口

前端只调一个接口，后端负责换 token 并建立会话。下面是接口约定，具体实现看 [nodejs.md](./nodejs.md) 或 [php.md](./php.md)。

### `POST /api/auth/callback`

请求：

```json
{ "code": "CODE_abc123" }
```

后端内部做：

```
POST {AUTH}/oauth/token
  grant_type=authorization_code
  code=CODE_abc123
  client_id=al_xxx
  client_secret=als_yyy            ← 只有后端知道
  redirect_uri=https://app.example.com/auth/callback.html
        ↓
GET {AUTH}/oauth/userinfo
  Authorization: Bearer <access_token>
        ↓
写你自己的会话 Cookie，返回
```

响应：

```json
{ "ok": true, "redirect": "/dashboard" }
```

失败：

```json
{ "ok": false, "message": "授权码无效或已使用" }
```

### `GET /api/auth/me`

前端用来判断「现在是否已登录」：

```js
const res = await fetch('/api/auth/me', { credentials: 'include' });
if (res.status === 401) {
  // 未登录，显示登录按钮
} else {
  const me = await res.json();
  // { id, username, name, email, avatar }
}
```

### `POST /api/auth/logout`

```js
await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
location.href = '/';
```

---

## 四、用 fetch 直接查用户信息（可选）

如果后端已经把 `access_token` 存进了会话，也可以让后端提供一个代理接口，前端只跟自己的后端打交道：

```js
// 推荐：前端 → 自己的后端 → 认证中心
const me = await fetch('/api/auth/me', { credentials: 'include' }).then(r => r.json());
```

**不建议**把 `access_token` 直接发到前端再让前端去调 `/oauth/userinfo`。理由：

- token 有效期 30 天，暴露在前端就等于长期凭证泄露
- 前端每次都要跨域请求认证中心，多一次 RTT
- 撤销 token 后前端手里的副本还在，容易出现「看起来还登录着」的错觉

---

## 五、前端框架示例

### Vue 3（组合式）

```vue
<script setup>
import { ref } from 'vue'

const AUTH_ORIGIN = 'https://auth.example.com'
const CLIENT_ID   = 'al_你的ClientID'
const REDIRECT    = location.origin + '/auth/callback'

const loading = ref(false)

function login() {
  loading.value = true
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  const state = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')

  sessionStorage.setItem('oauth_state', state)

  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT,
    scope: 'profile email user',
    state,
  })
  location.href = `${AUTH_ORIGIN}/oauth/authorize?${q}`
}
</script>

<template>
  <button :disabled="loading" @click="login">
    {{ loading ? '跳转中…' : '用 Auth Login 登录' }}
  </button>
</template>
```

### React

```jsx
const AUTH_ORIGIN = 'https://auth.example.com';
const CLIENT_ID = 'al_你的ClientID';
const REDIRECT = window.location.origin + '/auth/callback';

export function LoginButton() {
  const [loading, setLoading] = useState(false);

  function login() {
    setLoading(true);
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const state = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

    sessionStorage.setItem('oauth_state', state);

    const q = new URLSearchParams({
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT,
      scope: 'profile email user',
      state,
    });

    window.location.href = `${AUTH_ORIGIN}/oauth/authorize?${q}`;
  }

  return (
    <button onClick={login} disabled={loading}>
      {loading ? '跳转中…' : '用 Auth Login 登录'}
    </button>
  );
}
```

### 回调路由（React Router）

```jsx
// src/pages/AuthCallback.jsx
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export default function AuthCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;   // 防 StrictMode 双执行
    ran.current = true;

    (async () => {
      if (params.get('error')) return setError('你取消了授权');

      const code = params.get('code');
      const state = params.get('state');
      const saved = sessionStorage.getItem('oauth_state');

      if (!code || !state || state !== saved) {
        return setError('登录状态校验失败，请重新登录');
      }
      sessionStorage.removeItem('oauth_state');

      const res = await fetch('/api/auth/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code }),
      });

      const data = await res.json();
      if (!res.ok) return setError(data.message || '登录失败');

      navigate(data.redirect || '/dashboard', { replace: true });
    })();
  }, [params, navigate]);

  if (error) {
    return (
      <div>
        <p>{error}</p>
        <a href="/">返回首页</a>
      </div>
    );
  }
  return <p>正在完成登录…</p>;
}
```

> React 18 的 `StrictMode` 在开发环境会把 effect 跑两次，导致 code 被用两次。上面用 `useRef` 挡住了。

---

## 六、纯静态站的方案（架构 B）

没有后端，但可以用云函数。以 **Vercel** 为例：

```
api/auth/callback.js      ← 一个文件就是后端
```

```js
// api/auth/callback.js
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { code } = req.body || {};
  if (!code) return res.status(400).json({ ok: false, message: '缺少 code' });

  // ① 换 token
  const tokenRes = await fetch(`${process.env.AUTH_ORIGIN}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: process.env.AUTH_CLIENT_ID,
      client_secret: process.env.AUTH_CLIENT_SECRET,
      redirect_uri: process.env.AUTH_REDIRECT_URI,
    }),
  });
  const token = await tokenRes.json();
  if (!tokenRes.ok) {
    return res.status(400).json({ ok: false, message: token.error_description || '换取 token 失败' });
  }

  // ② 取用户
  const meRes = await fetch(`${process.env.AUTH_ORIGIN}/oauth/userinfo`, {
    headers: { Authorization: 'Bearer ' + token.access_token },
  });
  const me = await meRes.json();
  if (!meRes.ok) {
    return res.status(401).json({ ok: false, message: me.error_description || '获取用户失败' });
  }

  // ③ 写 HttpOnly Cookie（前端读不到，防 XSS 偷 token）
  res.setHeader('Set-Cookie', [
    `al_uid=${me.id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`,
    `al_name=${encodeURIComponent(me.name || '')}; Path=/; Secure; SameSite=Lax; Max-Age=2592000`,
  ]);

  return res.status(200).json({ ok: true, redirect: '/dashboard' });
}
```

环境变量在 Vercel 后台配（`AUTH_CLIENT_SECRET` 等），不进仓库。

**Cloudflare Pages Functions** 同理，文件放 `functions/api/auth/callback.js`，`process.env` 换成 `context.env`。

---

## 七、纯静态、无任何后端的边界

如果你**真的**一个后端都没有（比如纯 GitHub Pages），那么：

### ✅ 能做的

- 跳转到授权页
- 接收回调的 `code` 和 `state`
- 校验 `state`（前端自校验，防误触和串号）
- 展示「登录成功」并让用户手动确认

### ❌ 做不到的

- 用 `code` 换 `access_token`（没有 secret）
- 拿到真实的用户信息（`/oauth/userinfo` 需要 Bearer）
- 建立可信的登录态（前端存的任何东西用户都能改）

### 折中方案

把 `code` 显示出来，让用户手动粘贴到你的另一个有后端的系统里完成绑定。
或者退一步：只把认证中心当作「统一入口」，用 `state` 传一个你自己的短链参数，跳回来之后由后端补全流程。

> 如果你的项目真的没有后端，可以考虑用 Cloudflare Workers 免费额度搭一个只有几十行的换 token 接口——这也是本项目本身跑的地方。

---

## 八、跨域配置

前后端不同域时（`app.example.com` → `auth.example.com`）：

**认证中心侧**已经配好了，所有 `/oauth/*` 都返回：

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Headers: Content-Type, Authorization
Access-Control-Allow-Methods: GET, POST, OPTIONS
```

**你自己的后端**如果被前端跨域调用，需要：

```js
res.setHeader('Access-Control-Allow-Origin', 'https://app.example.com');  // 不能是 *
res.setHeader('Access-Control-Allow-Credentials', 'true');                // 要带 Cookie 时
res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
```

> `Allow-Origin: *` 和 `Allow-Credentials: true` **不能同时用**，浏览器会直接拒绝。

---

## 九、检查清单

上线前对照：

- [ ] 前端代码里搜一遍 `als_`，确认没有 secret
- [ ] `state` 用 `crypto.getRandomValues` 生成，不是 `Math.random()`
- [ ] 回调页 `state` 用完立刻 `removeItem`
- [ ] 回调页用了 `location.replace` 而不是 `href`
- [ ] React 里防了 StrictMode 双执行
- [ ] 后端 Cookie 是 `HttpOnly` + `Secure` + `SameSite=Lax`
- [ ] 401 时跳登录页，不弹报错
- [ ] `redirect_uri` 和后台白名单逐字符一致（含 `.html` 后缀）

---

## 十、常见问题

**Q：`redirect_uri` 能不能带 query 参数？**
能，但必须整串填进白名单。比如 `https://app.com/cb?from=web` 要一字不差地配上。

**Q：回调页可以就是首页吗？**
可以，但要在首页 JS 里判断 `location.search` 有没有 `code`。更清晰的做法是单独一个 `/auth/callback` 页面。

**Q：`state` 一定要校验吗？**
强烈建议。不校验的话，攻击者可以构造一个带自己 code 的链接诱导你点击，把你的账号绑到他的身份上（登录 CSRF）。

**Q：能记住上次登录吗？**
认证中心的会话 Cookie 有效期 30 天。用户再次点登录时会直接跳过登录页，只显示授权页；如果之前授权过且 scope 没变，会直接 302 回你的回调地址。

更多报错排查见 [faq.md](./faq.md)。