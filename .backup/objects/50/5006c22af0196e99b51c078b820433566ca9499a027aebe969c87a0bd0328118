# 接入总览

> 本文只讲**把 Auth Login 接进你自己的项目**需要知道的东西：流程、参数、接口、安全。
> 具体技术栈的完整代码看下面几篇：
>
> | 技术栈 | 文档 | 示例代码 |
> | --- | --- | --- |
> | 纯 HTML / 前端 JS | [html.md](./html.md) | [`examples/html/`](../examples/html/) |
> | PHP（含虚拟主机） | [php.md](./php.md) | [`examples/php/`](../examples/php/) |
> | Node.js（Express / 原生 http） | [nodejs.md](./nodejs.md) | [`examples/nodejs/`](../examples/nodejs/) |
>
> 部署认证中心本身请看 [README.md](../README.md)。

---

## 0. 术语与约定

假设你的环境是：

| 项目 | 值 |
| --- | --- |
| 认证中心地址（下文简称 `AUTH`） | `https://auth.example.com` |
| 你的项目地址 | `https://app.example.com` |
| 你的回调地址 | `https://app.example.com/auth/callback` |

`AUTH` 就是你部署 Worker 后拿到的域名。如果 `wrangler.toml` 里配了 `SITE_URL`，以那个为准。

---

## 1. 在后台创建应用

1. 打开 `https://auth.example.com/admin`，用管理员账号登录
2. 切到「应用管理」→「新建应用」
3. 填写：

| 字段 | 填什么 | 说明 |
| --- | --- | --- |
| 应用名称 | `我的项目` | 会显示在授权页上 |
| 应用图标 | `https://app.example.com/logo.png` | 可选，图片直链 |
| 首页地址 | `https://app.example.com` | 可选 |
| 回调地址白名单 | `https://app.example.com/auth/callback` | **必须精确匹配**，多个用换行分隔 |
| 描述 | `用于演示的示例应用` | 可选 |

4. 保存后会显示两个值：

```
Client ID:     al_xxxxxxxxxxxxxxxxxxxx
Client Secret: als_yyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy
```

> **Client Secret 可以随时在后台查看**：应用列表里点「凭据」即可打开，点任意一行直接复制。
> 即便如此，也请把它只放在服务端环境变量里，**不要写进前端代码**——前端能拿到的只有 Client ID。
>
> 怀疑泄露就到后台点「重置密钥」，旧密钥立即作废，所有接入方都要换成新的。

---

## 2. 授权码流程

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

三个关键点：

1. **`code` 走 URL，`client_secret` 只在服务端用。** 这样 URL 被日志记录也不怕。
2. **`code` 一次性、60 秒过期。** 拿到就立刻换，不要缓存、不要重试同一条。
3. **`state` 必须校验。** 不校验就等于把 CSRF 入口开着。

---

## 3. 第一步：拼授权地址

```
GET {AUTH}/oauth/authorize?client_id=...&redirect_uri=...&scope=...&state=...
```

| 参数 | 必填 | 说明 |
| --- | --- | --- |
| `client_id` | ✅ | 后台拿到的 Client ID |
| `redirect_uri` | ✅ | 必须与白名单**逐字符一致**（协议、域名、端口、路径、末尾斜杠） |
| `scope` | ❌ | 空格分隔，默认 `profile email` |
| `state` | 强烈建议 | 随机串，回调时原样带回，用来防 CSRF |

### scope 可选值

| scope | 授予的数据 |
| --- | --- |
| `profile` | `username`、`name`、`display_name`、`avatar` |
| `email` | `email`、`email_verified` |
| `user` | `id`、`created_at` |

不传时默认 `profile email`。授权页会把每一项权限用中文列给用户看。

### 未登录时会怎样

如果用户在认证中心还没登录，`/oauth/authorize` 会自动 302 到 `/login?next=...`，
登录完成后**自动跳回授权页**，不需要你做任何处理。

---

## 4. 第二步：回调，用 code 换 token

用户点「授权」后，浏览器被跳到：

```
https://app.example.com/auth/callback?code=CODE_abc123&state=STATE_xyz
```

点「拒绝」则带回 `?error=access_denied`。

### 请求

```
POST {AUTH}/oauth/token
Content-Type: application/x-www-form-urlencoded
```

```
grant_type=authorization_code
&code=CODE_abc123
&client_id=al_xxx
&client_secret=als_yyy
&redirect_uri=https%3A%2F%2Fapp.example.com%2Fauth%2Fcallback
```

也接受 `application/json`，也支持 HTTP Basic（`Authorization: Basic base64(client_id:client_secret)`）。

### 成功响应

```json
{
  "access_token": "al_9f8e7d6c5b4a...",
  "token_type": "Bearer",
  "expires_in": 2592000,
  "scope": "profile email"
}
```

| 字段 | 说明 |
| --- | --- |
| `access_token` | 访问令牌，放 `Authorization: Bearer` 头 |
| `token_type` | 固定 `Bearer` |
| `expires_in` | 有效期秒数（30 天 = 2592000） |
| `scope` | 实际授予的权限（可能比你申请的少） |

### 失败响应

```json
{ "error": "invalid_grant", "error_description": "授权码无效或已使用" }
```

| error | 原因 |
| --- | --- |
| `invalid_request` | 缺少必填参数 |
| `invalid_client` | `client_id` / `client_secret` 不对，或应用被停用 |
| `invalid_grant` | code 无效 / 已使用 / 已过期 / `redirect_uri` 不一致 |
| `unsupported_grant_type` | 只支持 `authorization_code` |

> 同一用户在同一应用下只保留**一个**有效 token：重新授权会让旧 token 立即失效。

---

## 5. 第三步：取用户信息

```
GET {AUTH}/oauth/userinfo
Authorization: Bearer al_9f8e7d6c5b4a...
```

### 返回

```json
{
  "id": 1,
  "username": "seal",
  "name": "🐾Seal",
  "display_name": "🐾Seal",
  "email": "seal@qq.com",
  "email_verified": true,
  "avatar": "https://cdn.example.com/a.png",
  "profile_url": "",
  "created_at": "2026-01-02T03:04:05.000Z"
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | number | **唯一稳定关联键，用它做你系统里的外键** |
| `username` | string | 用户名，全局唯一 |
| `name` / `display_name` | string | 显示名，用户可改，支持 emoji（两个字段值相同） |
| `email` | string | 邮箱，已验证 |
| `email_verified` | boolean | 固定 `true` |
| `avatar` | string | 头像直链，**可能为空串** |
| `created_at` | string | 注册时间（ISO 8601） |

**按 scope 裁剪**：只申请了 `profile` 就不会出现 `email`。取值前先判空。

### 建号逻辑

```js
// 优先用 id 关联，email 只做辅助（用户可能换绑邮箱）
let user = await db.users.findOne({ authLoginId: me.id });
if (!user) {
  user = await db.users.create({
    authLoginId: me.id,          // ← 强关联键
    email: me.email ?? null,
    nickname: me.name || me.username,
    avatar: me.avatar || null,
  });
} else {
  await db.users.update(user.id, {
    email: me.email ?? user.email,
    nickname: me.name || user.nickname,
    avatar: me.avatar || user.avatar,
  });
}
```

---

## 6. 第四步：撤销授权

用户在你项目里点「解除绑定」时：

```
POST {AUTH}/oauth/revoke
Content-Type: application/json

{ "token": "al_9f8e7d6c5b4a..." }
```

```json
{ "ok": true }
```

之后该 token 立即失效，`/oauth/userinfo` 返回 `401`。

> 用户也可能在认证中心仪表板里自己撤销。所以**你的项目必须能优雅处理 401**——
> 当成「需要重新登录」的信号跳回登录页，而不是弹一个红色错误框。

---

## 7. 接口速查

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| `GET` | `/oauth/authorize` | 浏览器会话 | 授权页 |
| `POST` | `/oauth/authorize/confirm` | 浏览器会话 | 确认授权，返回 `{ok, redirect}` |
| `POST` | `/oauth/token` | client 凭证 | code 换 access_token |
| `GET` | `/oauth/userinfo` | Bearer | 取用户信息 |
| `POST` | `/oauth/revoke` | 任意 | 撤销 token |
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

所有 `/api/*` 与 `/oauth/*` 都返回 CORS 头，可跨域调用。

### `/oauth/authorize/confirm` 说明

这个接口是给**授权页自己的前端**用的，正常接入用不到。它的请求体：

```json
{
  "client_id": "al_xxx",
  "redirect_uri": "https://app.example.com/auth/callback",
  "scope": "profile email",
  "state": "xxx",
  "action": "allow"
}
```

`action` 为 `deny` 时返回带 `error=access_denied` 的跳转地址。

---

## 8. 安全清单

上线前逐条打勾：

- [ ] `client_secret` 只存在服务端环境变量，前端代码 / `localStorage` / 仓库里都没有
- [ ] `.env`、`config.php` 已加入 `.gitignore`
- [ ] `state` 每次登录随机生成（≥16 字节），回调时**常量时间比较**并立即从会话删除
- [ ] 校验失败直接拒绝，不要「宽容处理」
- [ ] `code` 换完 token 立刻丢弃，不落日志、不进缓存
- [ ] `/oauth/userinfo` 返回 401 时跳登录页，不抛异常
- [ ] 用户表用 `id` 做外键，不用 `email`
- [ ] 全站 HTTPS，回调地址也是 HTTPS
- [ ] 生产环境关掉调试输出（不要把 token 打到页面上）
- [ ] 用环境变量而不是硬编码

### 环境变量命名建议

不管什么语言，统一用这套名字：

| 变量 | 示例 |
| --- | --- |
| `AUTH_ORIGIN` | `https://auth.example.com` |
| `AUTH_CLIENT_ID` | `al_abcdef1234` |
| `AUTH_CLIENT_SECRET` | `als_xxxxxxxx` |
| `AUTH_REDIRECT_URI` | `https://app.example.com/auth/callback` |
| `AUTH_SCOPE` | `profile email user` |

---

## 9. 下一步

| 你的项目是 | 去看 |
| --- | --- |
| 纯静态站 / 前端框架，想先看看能做什么 | [html.md](./html.md) |
| PHP 虚拟主机、宝塔、共享主机 | [php.md](./php.md) |
| Node.js / Express / Next.js / Hono | [nodejs.md](./nodejs.md) |
| 报错了 | [faq.md](./faq.md) |