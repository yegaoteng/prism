# Auth Login · 单点登录授权中心

一个 "注册一次，通行所有项目" 的 SSO 认证中心。跑在 **Cloudflare Workers + D1**，无 KV、无 R2、无外部依赖，前端全部内联（零构建、零 CDN）。

OAuth 2.0 授权码模式，授权页仿 GitHub 的 "一个按钮点到底" 体验。

---

## 功能

**用户侧**
- 邮箱验证码注册（Brevo 发信），临时邮箱拦截 + 主流邮箱白名单
- 登录 / 退出、修改密码、修改资料（显示名 / 头像直链）、换绑邮箱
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

---

## 目录结构

```
.
├── schema.sql              # D1 建表脚本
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
│   │   ├── layout.js       # 页面框架 + 全局 CSS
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

## 接入你的项目

1. 登录后台 `/admin` → 新建应用，填名称、回调地址白名单
2. 拿到 `client_id` / `client_secret`
3. 前端跳转：

```
https://你的域名/oauth/authorize?client_id=xxx&redirect_uri=https://app.example.com/cb&state=random
```

4. 回调拿到 `code` 后，服务端换 token：

```bash
curl -X POST https://你的域名/oauth/token \
  -d client_id=xxx \
  -d client_secret=yyy \
  -d code=CODE \
  -d redirect_uri=https://app.example.com/cb
```

5. 取用户信息：

```bash
curl https://你的域名/oauth/userinfo -H "Authorization: Bearer ACCESS_TOKEN"
```

返回：

```json
{
  "id": 1,
  "name": "显示名",
  "username": "seal",
  "email": "xxx@qq.com",
  "avatar": "https://...",
  "created_at": 1796000000000
}
```

---

## 测试

```bash
node test/smoke.mjs
```

用 `node:sqlite` 在内存里模拟 D1，拦截 `fetch` 模拟 Brevo，跑通：

邮箱校验 → 验证码冷却 → 注册 → 登录 → 会话 → 授权 → 换 token → userinfo → 撤销 → 管理操作 → 站点设置 → 跨域预检 → 改密码 → 改邮箱

共 77 个断言，全部通过。

---

## 安全说明

- 密码 PBKDF2-SHA256 加盐哈希，格式 `pbkdf2$iterations$salt$hash`
- 会话 token 32 字节随机，DB 只存 SHA-256，Cookie `HttpOnly` + `SameSite=Lax` + 30 天
- OAuth `code` 一次性、短 TTL；`access_token` 入库为哈希
- 所有 API 走 CORS，token 通过 `Authorization` 头传输（不走 Cookie，避免 CSRF）
- 页面输出统一 `escapeHtml()` 转义
- 封禁用户会立即被会话校验拦截
