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
├── examples
│   ├── html
│   │   ├── login.html      # 登录按钮页（拼授权地址 + 跳转）
│   │   └── callback.html   # 回调页（校验 state → 交给后端）
│   ├── nodejs
│   │   ├── auth.js         # 与框架无关的核心封装
│   │   ├── server.js       # Express 完整示例
│   │   ├── raw.mjs         # 零依赖原生 http 示例
│   │   ├── package.json
│   │   └── .env.example
│   └── php
│       ├── auth.php        # 可直接上传虚拟主机的接入测试页
│       ├── config.example.php
│       ├── mock-auth-server.py
│       └── test.sh
├── docs                    # 接入教程（按技术栈拆分）
│   ├── index.md            # 总览：流程 / 参数 / 接口 / 安全
│   ├── html.md             # 纯 HTML / 前端 JS
│   ├── php.md              # PHP（含虚拟主机实战）
│   ├── nodejs.md           # Node.js（Express / 原生 / Next.js）
│   └── faq.md              # 报错排查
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

## 接入教程

**接入自己的项目请看 → [docs/index.md](./docs/index.md)**

按技术栈拆分，挑你要的那篇看：

| 你的项目 | 文档 | 示例代码 |
| --- | --- | --- |
| 纯 HTML / 前端 JS / Vue / React | [docs/html.md](./docs/html.md) | [`examples/html/`](./examples/html/) |
| PHP（含虚拟主机 / 宝塔 / 共享主机） | [docs/php.md](./docs/php.md) | [`examples/php/`](./examples/php/) |
| Node.js（Express / 原生 http / Next.js / Hono） | [docs/nodejs.md](./docs/nodejs.md) | [`examples/nodejs/`](./examples/nodejs/) |
| 报错了 / 排查问题 | [docs/faq.md](./docs/faq.md) | — |

`docs/index.md` 里有 OAuth 2.0 完整流程、参数说明、接口速查和上线安全清单，是公共前置。

### PHP 虚拟主机快速开始

```
examples/php/
├── auth.php            # 上传即可跑通的单文件接入测试页
├── config.example.php  # 复制成 config.php，填 3 个值
├── mock-auth-server.py # 本地测试用的假认证中心
└── test.sh             # 44 个断言的端到端测试
```

上传 `auth.php` + `config.php` 到任意目录，打开页面 → 复制页面顶部的回调地址 → 填进后台白名单 → 点登录。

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
| `POST` | `/api/register/verify` | 无 | 校验验证码 |
| `POST` | `/api/register/create` | 无 | 创建账号 |
| `POST` | `/api/login` | 无 | 密码登录 |
| `POST` | `/api/login/send-code` | 无 | 登录发码 |
| `POST` | `/api/login/code` | 无 | 验证码登录 |
| `POST` | `/api/logout` | 会话 | 退出 |
| `GET` | `/api/me` | 会话 | 当前用户 |
| `GET` | `/api/authorizations` | 会话 | 我的授权列表 |
| `GET` | `/health` | 无 | 健康检查 |

所有 `/api/*` 与 `/oauth/*` 均返回 CORS 头，可跨域调用。

---

## 测试

```bash
node test/smoke.mjs
```

用 `node:sqlite` 在内存里模拟 D1，拦截 `fetch` 模拟发信，跑通：
邮箱校验 → 验证码冷却 → 注册 → 登录 → 会话 → 授权 → 换 token → userinfo → 撤销 → 管理操作 → 站点设置 → 跨域预检 → 改密码 → 改邮箱 → 验证码登录 → 页面文案

共 **95 个断言**，全部通过。

PHP 接入示例另有独立测试（44 个断言）：

```bash
php -l examples/php/auth.php
```

---

## 安全说明

- 密码 PBKDF2-SHA256 加盐哈希，格式 `pbkdf2$iterations$salt$hash`
- 会话 token 32 字节随机，DB 只存 SHA-256，Cookie `HttpOnly` + `SameSite=Lax` + 30 天
- OAuth `code` 一次性、60 秒 TTL；`access_token` 有效期 30 天
- 验证码 SHA-256 加盐落库，错误 6 次即作废，同一邮箱 60 秒冷却
- `redirect_uri` 必须命中白名单才会签发 code
- 所有 API 走 CORS，token 通过 `Authorization` 头传输（不走 Cookie，避免 CSRF）
- 页面输出统一 `escapeHtml()` 转义
