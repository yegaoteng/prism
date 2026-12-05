# Auth Login · 单点登录授权中心

一个 "注册一次，通行所有项目" 的 SSO 认证中心。边缘 Serverless 架构，数据存放在 SQLite，无 KV、无 R2、无外部依赖，前端全部内联（零构建、零 CDN）。

OAuth 2.0 授权码模式，授权页仿 GitHub 的 "一个按钮点到底" 体验。

---

## 功能

**用户侧**
- 邮箱验证码注册，临时邮箱拦截 + 主流邮箱白名单
- 双通道登录：**密码登录** / **验证码登录**
- 退出、修改密码、修改资料（显示名 / 头像直链）、换绑邮箱
- 仪表板：账号信息、已授权应用列表、一键撤销授权、近 14 天活动 SVG 折线图

**OAuth**
- `/oauth/authorize` 授权页（未登录自动跳登录并回跳）
- `/oauth/authorize/confirm` 确认授权，签发一次性 `code`
- `/oauth/token` code 换 `access_token`（需 `client_id` + `client_secret`）
- `/oauth/userinfo` Bearer Token 取用户信息
- `/oauth/revoke` 撤销 token
- `redirect_uri` 严格白名单校验

**管理后台 `/admin`**
- 应用管理：新建、改回调白名单、重置密钥、删除
- 用户管理：封禁 / 解封、设/撤管理员、删除、查看 IP 与注册时间
- 站点设置：站名、简介、头像、是否开放注册
- 统计：注册 / 登录 14 天折线图

**UI**
- 彩色玻璃拟态 + 渐变主题，响应式适配手机端
- 全站彩色跳转进度条（站内链接、表单提交、OAuth 跳转均覆盖）

---

## 目录结构

```
.
├── schema.sql              # 建表脚本
├── wrangler.toml           # Worker 配置（D1 绑定、vars）
├── package.json
├── src
│   ├── index.js            # 入口 + 路由分发
│   ├── lib
│   │   ├── crypto.js       # PBKDF2 密码、SHA-256、随机数
│   │   ├── db.js           # D1 查询封装
│   │   ├── http.js         # JSON/HTML/跳转/Cookie/CORS/转义
│   │   ├── mail.js         # Brevo 发信
│   │   ├── session.js      # 会话与 Bearer 校验
│   │   └── validate.js     # 邮箱/用户名/密码校验
│   ├── routes
│   │   ├── api.js          # 注册/登录/资料/邮箱/授权管理
│   │   ├── oauth.js        # OAuth 2.0 全套
│   │   └── admin.js        # 后台 API
│   ├── ui
│   │   ├── layout.js       # 页面框架 + 全局 CSS + 进度条
│   │   └── chart.js        # 无依赖 SVG 折线图
│   └── views               # home / login / authorize / dashboard / admin
└── test
    └── smoke.mjs           # 端到端冒烟测试（node:sqlite 模拟 D1）
```

---

## 部署

### 1. 安装依赖

```bash
npm install
```

### 2. 创建 D1 数据库

```bash
npx wrangler login
npx wrangler d1 create authlogin
```

把输出里的 `database_id` 填进 `wrangler.toml`：

```toml
[[d1_databases]]
binding = "DB"
database_name = "authlogin"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 3. 初始化表结构

```bash
npm run db:init          # 远端
npm run db:init:local    # 本地开发用
```

### 4. 配置密钥

```bash
npx wrangler secret put BREVO_API_KEY
```

其他可选变量写在 `wrangler.toml` 的 `[vars]`：

| 变量 | 说明 |
| --- | --- |
| `MAIL_FROM` | Brevo 已验证的发件人邮箱 |
| `MAIL_FROM_NAME` | 发件人显示名 |
| `PASSWORD_ITERATIONS` | PBKDF2 迭代次数，默认 100000（免费版 CPU 紧可降到 30000） |
| `ALLOW_ANY_EMAIL` | `true` 放开所有邮箱域名 |
| `EXTRA_EMAIL_DOMAINS` | 额外放行域名，逗号分隔 |
| `ADMIN_EMAILS` | 这些邮箱注册后自动成为管理员，逗号分隔 |
| `SITE_URL` | 自定义站点地址，留空自动取请求域名 |

### 5. 部署

```bash
npm run deploy
```

首次注册的账号会自动成为管理员；也可以用 `ADMIN_EMAILS` 指定。

---

## 本地开发

```bash
npm run db:init:local
npx wrangler dev
```

本地是 HTTP，Session Cookie 的 `Secure` 标志会自动关闭（`isSecureRequest()` 判断协议），因此登录态可正常保持。

---

# 接入教程（完整版）

假设：

| 项目 | 值 |
| --- | --- |
| 认证中心地址 | `https://auth.example.com` |
| 你的项目地址 | `https://app.example.com` |
| 你的回调地址 | `https://app.example.com/auth/callback` |

> 认证中心地址就是你部署后拿到的域名。下文所有 `AUTH` 都指它。

---

## 第 1 步 · 在后台创建应用

1. 浏览器打开 `https://auth.example.com/admin`
2. 用管理员账号登录
3. 切到「应用管理」→ 点「新建应用」
4. 填写：

| 字段 | 填什么 | 说明 |
| --- | --- | --- |
| 应用名称 | `我的项目` | 会显示在授权页上 |
| 应用图标 | `https://app.example.com/logo.png` | 可选，图片直链 |
| 首页地址 | `https://app.example.com` | 可选 |
| 回调地址白名单 | `https://app.example.com/auth/callback` | **必须精确匹配**，多个用换行分隔 |
| 描述 | `用于演示的示例应用` | 可选 |

5. 保存后，页面会显示这个应用的 **Client ID** 和 **Client Secret**

```
Client ID:     al_xxxxxxxxxxxxxxxxxxxxxxxx
Client Secret: sk_yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy
```

> ⚠️ **Client Secret 只在这里显示一次**，请立刻复制保存到你的项目环境变量里（如 `.env`、平台 Secrets）。
> 如果泄露，回到后台点「重置密钥」即可作废旧密钥。
> **Secret 绝对不能出现在前端代码里**，只能在服务端使用。

---

## 第 2 步 · 理解整个流程

```
┌──────────┐                                  ┌──────────────┐
│  浏览器   │                                  │  认证中心     │
└────┬─────┘                                  └──────┬───────┘
     │  ① 点「用 Auth Login 登录」                    │
     │ ─────────────────────────────────────────────> │
     │      GET /oauth/authorize?client_id=...        │
     │                                  （未登录先去登录页）│
     │  ② 用户看到授权页，点「授权」                    │
     │ ─────────────────────────────────────────────> │
     │  ③ 302 跳回 redirect_uri?code=xxx&state=yyy    │
     │ <───────────────────────────────────────────── │
     │                                                │
┌────┴─────┐   ④ 服务端用 code 换 token              │
│ 你的服务端 │ ─────────────────────────────────────> │
│          │      POST /oauth/token                   │
│          │ <─────────────────────────────────────  │
│          │      { access_token, ... }              │
│          │                                         │
│          │   ⑤ 用 token 取用户信息                   │
│          │ ─────────────────────────────────────> │
│          │      GET /oauth/userinfo                │
│          │ <─────────────────────────────────────  │
│          │      { id, name, email, ... }           │
└──────────┘                                         │
```

**关键点**：`code` 只走 URL（浏览器可见），`client_secret` 只在服务端用。这样即使 URL 被记录，攻击者也换不到 token。

---

## 第 3 步 · 前端：跳转到授权页

在你的登录页放一个按钮：

```html
<a href="/auth/login">用 Auth Login 登录</a>
```

对应后端开一个 `/auth/login` 路由，生成 `state` 后跳转：

```js
// Node / Express 示例
app.get('/auth/login', (req, res) => {
  const state = crypto.randomUUID();
  req.session.oauthState = state;        // 存起来，回调时要校验

  const params = new URLSearchParams({
    client_id: process.env.AUTH_CLIENT_ID,
    redirect_uri: process.env.AUTH_REDIRECT_URI,
    scope: 'profile email',
    state,
  });

  res.redirect(`${process.env.AUTH_ORIGIN}/oauth/authorize?${params}`);
});
```

### 参数说明

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `client_id` | ✅ | 后台拿到的 Client ID |
| `redirect_uri` | ✅ | 必须与白名单里配置的**完全一致**（协议、域名、路径、末尾斜杠都要一致） |
| `scope` | ❌ | 空格分隔，默认 `profile email`。可选值见下表 |
| `state` | 强烈建议 | 随机字符串，回调时原样带回，用来防 CSRF |

### scope 可选值

| scope | 授予的数据 |
| --- | --- |
| `profile` | `username`、`name`（显示名）、`avatar` |
| `email` | `email`、`email_verified` |
| `user` | `id`、`created_at` |

不传 `scope` 时默认 `profile email`。用户可以在授权页看到每一项权限的中文说明。

---

## 第 4 步 · 回调页：用 code 换 token

用户在认证中心点了「授权」后，浏览器会被跳到：

```
https://app.example.com/auth/callback?code=CODE_abc123&state=STATE_xyz
```

如果用户点了「拒绝」，会带回 `?error=access_denied`。

```js
app.get('/auth/callback', async (req, res) => {
  const { code, state, error } = req.query;

  // ① 用户拒绝
  if (error) return res.redirect('/login?error=' + encodeURIComponent(error));

  // ② 校验 state，防 CSRF
  if (!state || state !== req.session.oauthState) {
    return res.status(400).send('state 校验失败');
  }
  delete req.session.oauthState;

  // ③ 用 code 换 access_token（服务端请求，带 secret）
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
  if (!tokenRes.ok || !token.access_token) {
    return res.status(400).send('换取 token 失败：' + (token.error || '未知错误'));
  }

  // ④ 用 token 拿用户信息
  const meRes = await fetch(`${process.env.AUTH_ORIGIN}/oauth/userinfo`, {
    headers: { Authorization: 'Bearer ' + token.access_token },
  });
  const me = await meRes.json();

  // ⑤ 在你的系统里"找到或创建"这个用户
  const user = await findOrCreateUser({
    externalId: me.id,
    email: me.email,
    name: me.name,
    avatar: me.avatar,
  });

  // ⑥ 建立你自己的登录态
  req.session.userId = user.id;
  res.redirect('/dashboard');
});
```

### `/oauth/token` 也接受 JSON

```js
fetch('https://auth.example.com/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    grant_type: 'authorization_code',
    code,
    client_id,
    client_secret,
    redirect_uri,
  }),
});
```

### 成功响应

```json
{
  "access_token": "al_at_9f8e7d6c5b4a...",
  "token_type": "Bearer",
  "expires_in": 2592000,
  "refresh_token": null,
  "scope": "profile email",
  "user_id": 1
}
```

| 字段 | 说明 |
| --- | --- |
| `access_token` | 访问令牌，放 `Authorization: Bearer` 头 |
| `token_type` | 固定 `Bearer` |
| `expires_in` | 有效期秒数（30 天） |
| `scope` | 实际授予的权限 |

### 失败响应

```json
{ "error": "invalid_grant", "error_description": "授权码无效或已使用" }
```

可能的 `error` 值：

| error | 原因 |
| --- | --- |
| `invalid_request` | 缺少必填参数 |
| `invalid_client` | `client_id` 或 `client_secret` 不对 |
| `invalid_grant` | code 无效 / 已使用 / 已过期 / `redirect_uri` 不匹配 |

---

## 第 5 步 · 获取用户信息

```bash
curl https://auth.example.com/oauth/userinfo \
  -H "Authorization: Bearer al_at_9f8e7d6c5b4a..."
```

### 返回

```json
{
  "id": 1,
  "username": "seal",
  "name": "🐾Seal",
  "email": "seal@qq.com",
  "email_verified": true,
  "avatar": "https://cdn.example.com/a.png",
  "created_at": 1796000000000
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | number | 用户在认证中心的唯一 ID，**用它做你系统里的关联键** |
| `username` | string | 用户名，全局唯一，可作为默认昵称 |
| `name` | string | 显示名，用户可改，支持 emoji |
| `email` | string | 邮箱，已验证 |
| `email_verified` | boolean | 固定 `true`（未验证的邮箱进不来） |
| `avatar` | string | 头像直链，可能为空串 |
| `created_at` | number | 注册时间戳（毫秒） |

### 只返回部分字段

如果授权时 `scope` 只有 `profile`，则响应里不会出现 `email` / `email_verified`。请按需判断。

### 建议的建号逻辑

```js
// 优先用 id 关联，email 只做辅助（用户可能换绑邮箱）
let user = await db.users.findOne({ authLoginId: me.id });
if (!user) {
  user = await db.users.create({
    authLoginId: me.id,      // ← 强关联键
    email: me.email,
    nickname: me.name || me.username,
    avatar: me.avatar || null,
  });
} else {
  // 同步最新资料
  await db.users.update(user.id, {
    email: me.email,
    nickname: me.name,
    avatar: me.avatar || user.avatar,
  });
}
```

---

## 第 6 步 · 撤销授权

用户在你的项目里点「解除绑定」时，调用：

```bash
curl -X POST https://auth.example.com/oauth/revoke \
  -H "Content-Type: application/json" \
  -d '{ "token": "al_at_9f8e7d6c5b4a...", "client_id": "...", "client_secret": "..." }'
```

```json
{ "ok": true }
```

之后该 token 立即失效，`/oauth/userinfo` 会返回 `401`。

> 用户也可以在认证中心的仪表板里自己撤销，撤销后你的 token 同样立即失效。所以你的项目要能优雅处理 `401`——跳回登录页重新授权，而不是报错崩溃。

---

## 第 7 步 · 处理常见问题

### `redirect_uri_mismatch` / 授权页报错

回调地址必须**逐字符一致**：

| 你配的 | 你传的 | 结果 |
| --- | --- | --- |
| `https://app.com/cb` | `https://app.com/cb` | ✅ |
| `https://app.com/cb` | `https://app.com/cb/` | ❌ 多了斜杠 |
| `https://app.com/cb` | `http://app.com/cb` | ❌ 协议不同 |
| `https://app.com/cb` | `https://www.app.com/cb` | ❌ 域名不同 |

### 用 Python 接入

```python
import os, secrets, urllib.parse
import requests

AUTH = os.environ["AUTH_ORIGIN"]
CID  = os.environ["AUTH_CLIENT_ID"]
CSEC = os.environ["AUTH_CLIENT_SECRET"]
REDIRECT = os.environ["AUTH_REDIRECT_URI"]

def login_url(session):
    state = secrets.token_urlsafe(24)
    session["oauth_state"] = state
    q = urllib.parse.urlencode({
        "client_id": CID,
        "redirect_uri": REDIRECT,
        "scope": "profile email user",
        "state": state,
    })
    return f"{AUTH}/oauth/authorize?{q}"

def handle_callback(session, code, state):
    assert state == session.pop("oauth_state"), "state 校验失败"

    r = requests.post(f"{AUTH}/oauth/token", data={
        "grant_type": "authorization_code",
        "code": code,
        "client_id": CID,
        "client_secret": CSEC,
        "redirect_uri": REDIRECT,
    }, timeout=10)
    token = r.json()["access_token"]

    me = requests.get(f"{AUTH}/oauth/userinfo",
                      headers={"Authorization": f"Bearer {token}"},
                      timeout=10).json()
    return me   # { id, username, name, email, avatar, created_at }
```

### 用 PHP 接入

```php
<?php
$auth = getenv('AUTH_ORIGIN');

// 1. 跳转
$state = bin2hex(random_bytes(16));
$_SESSION['oauth_state'] = $state;
$url = $auth . '/oauth/authorize?' . http_build_query([
    'client_id'     => getenv('AUTH_CLIENT_ID'),
    'redirect_uri'  => getenv('AUTH_REDIRECT_URI'),
    'scope'         => 'profile email',
    'state'         => $state,
]);
header('Location: ' . $url);

// 2. 回调
if ($_GET['state'] !== ($_SESSION['oauth_state'] ?? '')) {
    exit('state 校验失败');
}
$ch = curl_init($auth . '/oauth/token');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POSTFIELDS => http_build_query([
        'grant_type'    => 'authorization_code',
        'code'          => $_GET['code'],
        'client_id'     => getenv('AUTH_CLIENT_ID'),
        'client_secret' => getenv('AUTH_CLIENT_SECRET'),
        'redirect_uri'  => getenv('AUTH_REDIRECT_URI'),
    ]),
]);
$token = json_decode(curl_exec($ch), true);

// 3. 取用户
$ch = curl_init($auth . '/oauth/userinfo');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $token['access_token']],
]);
$me = json_decode(curl_exec($ch), true);
```

### 纯前端（无后端）能用吗

不能。OAuth 授权码模式必须由**服务端**持有 `client_secret` 去换 token。纯前端拿不到 secret，也不该拿。
如果你的项目确实没有后端，可以退一步只做「跳转登录」：把 `code` 拿到你已有的某个云函数里换 token。

---

## 接口速查

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| `GET` | `/oauth/authorize` | 会话 | 授权页（浏览器跳转） |
| `POST` | `/oauth/authorize/confirm` | 会话 | 确认授权，返回 `redirect` |
| `POST` | `/oauth/token` | client 凭证 | 用 code 换 access_token |
| `GET` | `/oauth/userinfo` | Bearer | 获取用户信息 |
| `POST` | `/oauth/revoke` | client 凭证 | 撤销 access_token |
| `POST` | `/api/register/send-code` | 无 | 注册发码 |
| `POST` | `/api/register/verify` | 无 | 校验验证码，返回 ticket |
| `POST` | `/api/register/create` | 无 | 凭 ticket 创建账号 |
| `POST` | `/api/login` | 无 | 密码登录 |
| `POST` | `/api/login/send-code` | 无 | 登录发码 |
| `POST` | `/api/login/code` | 无 | 验证码登录 |
| `POST` | `/api/logout` | 会话 | 退出 |
| `GET` | `/api/me` | 会话 | 当前用户 |
| `GET` | `/api/authorizations` | 会话 | 我的授权列表 |
| `POST` | `/api/authorizations/:id/revoke` | 会话 | 撤销某项目授权 |
| `GET` | `/health` | 无 | 健康检查 |

所有 `/api/*` 与 `/oauth/*` 均返回 CORS 头，可跨域调用。

---

## 测试

```bash
node test/smoke.mjs
```

用 `node:sqlite` 在内存里模拟 D1，拦截 `fetch` 模拟发信，跑通：

邮箱校验 → 验证码冷却 → 注册 → 登录 → 会话 → 授权 → 换 token → userinfo → 撤销 → 管理操作 → 站点设置 → 跨域预检 → 改密码 → 改邮箱 → 验证码登录 → 页面文案

共 95 个断言，全部通过。

---

## 安全说明

- 密码 PBKDF2-SHA256 加盐哈希，格式 `pbkdf2$iterations$salt$hash`
- 会话 token 32 字节随机，DB 只存 SHA-256，Cookie `HttpOnly` + `SameSite=Lax` + 30 天
- OAuth `code` 一次性、20 分钟 TTL；`access_token` 入库为哈希
- 验证码 SHA-256 加盐落库，错误 6 次即作废，同一邮箱 60 秒冷却、每小时 8 次上限
- `redirect_uri` 必须命中白名单才会签发 code
- 所有 API 走 CORS，token 通过 `Authorization` 头传输（不走 Cookie，避免 CSRF）
- 页面输出统一 `escapeHtml()` 转义
- 封禁用户会立即被会话校验拦截