# 常见问题排查

> 前置阅读：[index.md](./index.md)
> 这里的报错文案全部来自认证中心真实返回，可以按关键词直接搜。

---

## 一、按现象查

| 现象 | 跳到 |
| --- | --- |
| 点登录报 `回调地址未授权` / `redirect_uri 与授权时不一致` | [2.1](#21-redirect_uri-对不上) |
| 报 `invalid_client` | [2.2](#22-invalid_client) |
| 报 `invalid_grant：授权码已使用 / 已过期` | [2.3](#23-invalid_grant) |
| 回调后 state 校验失败 | [2.4](#24-state-校验失败) |
| 取用户信息 401 | [2.5](#25-userinfo-返回-401) |
| 注册收不到验证码 | [3.1](#31-收不到验证码) |
| 登录后马上掉登录态 | [3.2](#32-登录后又变回未登录) |
| 本地能跑、上线不行 | [3.3](#33-本地正常线上失败) |
| 页面是源码 / 直接下载 | [3.4](#34-页面显示-php-源码) |
| 授权页中文乱码 | [3.5](#35-中文乱码) |

---

## 二、OAuth 报错逐条

### 2.1 `redirect_uri` 对不上

授权页阶段：

```json
{ "ok": false, "error": "回调地址未授权" }
```

换 token 阶段：

```json
{ "error": "invalid_grant", "error_description": "redirect_uri 与授权时不一致" }
```

**原因**：`redirect_uri` 必须与后台白名单**逐字符一致**。以下任意一处不同都会失败：

- 协议：`http` vs `https`
- 主机：`app.com` vs `www.app.com`
- 端口：`https://app.com:443` vs `https://app.com`
- 路径：`/auth/callback` vs `/auth/callback/`（末尾斜杠）
- 文件后缀：`/auth/callback` vs `/auth/callback.php`
- 编码：空格 / 中文没编码

**还有一条容易忽略**：换 token 时传的 `redirect_uri` 必须和**发起授权时**用的那个完全一样，不是和后台白名单一样就行。

**排查步骤**：

1. 打开浏览器开发者工具 → Network → 找 `/oauth/authorize` 请求，看 `redirect_uri` 参数
2. 再看 `/oauth/token` 请求体里的 `redirect_uri`
3. 两者对比，必须一模一样
4. 再和后台白名单对比

> PHP 用户：直接用 `auth.php` 页面顶部自动生成的回调地址，复制粘贴，不要手打。

---

### 2.2 `invalid_client`

```json
{ "error": "invalid_client", "error_description": "client_id 或 client_secret 不正确" }
```

可能的原因，按概率排序：

| 原因 | 怎么确认 |
| --- | --- |
| `client_secret` 复制时带了空格/换行 | `trim()` 一下再比 |
| 密钥被「重置」过，手上是旧的 | 后台重新生成并更新配置 |
| 应用被停用 | 后台看应用状态 |
| `client_id` 用成了另一个应用的 | 核对前缀和后台一致 |
| 把 Client Secret 写进了前端 | 前端只能有 `client_id` |

`invalid_client` 返回 **401**；`应用已停用` 返回 **403**。

> **secret 随时可以回后台看**：应用列表 →「凭据」，点一下就复制。不用为了拿密钥去重置。
> 只有在你**主动点「重置密钥」**时，旧 secret 才会立即作废，所有接入方都得更新。

---

### 2.3 `invalid_grant`

四种细分文案：

| 文案 | 原因 | 处理 |
| --- | --- | --- |
| `授权码无效` | code 是编的 / 不存在的 | 检查是否把 URL 参数取错 |
| `授权码已使用` | 同一个 code 换了两次 token | code 一次性，换完就丢；检查是否有重试逻辑 |
| `授权码已过期` | 超过 60 秒 | 回调后立刻换，不要先跳页面再异步换 |
| `授权码与应用不匹配` | code 是 A 应用发的，却用 B 应用的凭证换 | 检查 client_id 和后台应用是否对应 |
| `redirect_uri 与授权时不一致` | 见 [2.1](#21-redirect_uri-对不上) | — |

**最容易踩的坑**：React StrictMode / 浏览器预取 / 用户刷新回调页，都会让同一个 code 被提交两次。第二次必然报 `授权码已使用`。

处理方式：第二次失败时**判断是否已经登录了**，如果已有会话就直接放行，不要弹错。

```js
try {
  const tok = await exchangeToken(code);
} catch (e) {
  if (e.message.includes('已使用') && req.session.user) {
    return res.redirect('/dashboard');   // 已经登录过，忽略
  }
  throw e;
}
```

---

### 2.4 state 校验失败

这是**你自己代码**报的，不是认证中心。说明发起登录时存的 state 和回调带回来的对不上。

| 原因 | 处理 |
| --- | --- |
| session 没存住 | PHP 看 `session.save_path` 写权限；Node 看 Cookie 是否被 `secure` 拦下 |
| 存 state 和校验用的不是同一个 session | 检查域名 / 路径 / 是否有多个子域 |
| 回调页刷新了 | state 用一次就删，第二次必然失败，属于正常 |
| 用户开了多个标签页同时登录 | 后发起的会覆盖前一个 state，属于设计限制 |
| `session_start()` 前有输出 | PHP 会 warning 并丢 session |

> **不要为了「跑通」而注释掉 state 校验**。那是登录 CSRF 的入口。

---

### 2.5 `userinfo` 返回 401

```json
{ "error": "invalid_token", "error_description": "访问令牌无效或已过期" }
```

| 原因 | 处理 |
| --- | --- |
| token 被撤销（用户解绑 / 后台撤销） | 当成「需要重新登录」，跳登录页 |
| 同一用户在同一应用下重新授权，旧 token 已失效 | 同上，本项目**每个用户每个应用只保留一个有效 token** |
| token 超过 30 天 | 同上 |
| `Authorization` 头格式错 | 必须是 `Bearer <token>`，中间一个空格 |
| 账号被封禁 | 返回 **403** `account_banned`，提示用户联系管理员 |

**正确姿势**：

```js
const me = await fetchUserInfo(token);
if (!me) {
  req.session.destroy(() => res.redirect('/auth/login'));
  return;
}
```

不要抛异常、不要弹红色错误框。用户看到的应该是「请重新登录」，不是「系统错误」。

---

## 三、其他常见问题

### 3.1 收不到验证码

| 检查项 | 说明 |
| --- | --- |
| 邮箱域名 | 临时邮箱/一次性邮箱被拦截；企业自建域名默认不在白名单 |
| 垃圾邮件箱 | Brevo 发信偶尔进垃圾箱 |
| 冷却时间 | 同一邮箱 60 秒内只能发一次 |
| 后台开关 | 站点设置里关闭了「开放注册」 |
| 发信配置 | 认证中心后台看 `BREVO_API_KEY` 是否配了、发件人是否已验证 |

> 认证中心后台「环境信息」里能看到发信相关配置的状态。

### 3.2 登录后又变回未登录

99% 是 Cookie 的 `Secure` 标志问题：

| 场景 | 现象 | 处理 |
| --- | --- | --- |
| 本地 `http://localhost` | Cookie 带 `Secure`，浏览器直接丢弃 | 本项目已按请求协议自动判断（`isSecureRequest()`），本地不会带 Secure |
| 你的项目在 HTTPS 反代后面 | 后端以为是 HTTP，Cookie 没带 Secure 但… | 确认 `X-Forwarded-Proto: https` 传到了后端 |
| 跨域 | `SameSite=Lax` + 跨站 POST 不带 Cookie | 改成同站部署，或后端配 CORS 允许凭证 |
| 域名不一致 | 登录在 `www.a.com`，回调到 `a.com` | 统一域名，或 Cookie 设 `Domain=.a.com` |

### 3.3 本地正常，线上失败

按这个顺序查：

1. **`redirect_uri` 变了** — 线上域名和白名单不一致（最常见）
2. **HTTPS 判断错** — 反代后面 PHP/Node 以为自己是 HTTP
3. **出网被限制** — 主机不允许访问外网，`/oauth/token` 请求发不出去
4. **DNS / 防火墙** — 服务器解析不到认证中心域名
5. **PHP 版本** — 低于 7.4 会有语法错误

自测出网：

```bash
curl -i https://auth.example.com/health
```

返回 `{"ok":true}` 就说明网络通。

### 3.4 页面显示 PHP 源码

浏览器把 `.php` 当文本下载或直接显示代码，说明 **PHP 没被解析**：

- 文件放错目录（不在站点根目录内）
- 文件后缀不是 `.php`
- 主机没开 PHP，或 PHP 版本池没绑定这个站点
- Nginx 缺 `location ~ \.php$` 配置

这不是本项目的问题，找主机商或面板解决。

### 3.5 中文乱码

所有响应都带 `charset=utf-8`。如果乱码，通常是：

- 你自己页面没写 `<meta charset="utf-8">`
- 数据库连接没设 `utf8mb4`
- 编辑器保存成了 GBK

---

## 四、调试技巧

### 4.1 看认证中心到底返回了什么

```bash
# 换 token（把值换成你自己的）
curl -i -X POST https://auth.example.com/oauth/token \
  -d grant_type=authorization_code \
  -d code=你的code \
  -d client_id=al_xxx \
  -d client_secret=als_yyy \
  -d redirect_uri=https://app.example.com/auth/callback
```

```bash
# 取用户
curl -i https://auth.example.com/oauth/userinfo \
  -H "Authorization: Bearer 你的token"
```

`-i` 会带上响应头，能看 HTTP 状态码。

### 4.2 健康检查

```bash
curl https://auth.example.com/health
```

### 4.3 用 PHP 示例当参照物

如果自己的项目死活跑不通，先跑 `examples/php/auth.php`：

- 它能跑通 → 说明认证中心配置没问题，问题在你的代码
- 它也跑不通 → 说明是应用配置 / 白名单 / 网络问题

对照两边算出来的 `redirect_uri`，基本一眼就能看出差在哪。

### 4.4 别忘了关调试输出

`debug = true` 时页面会显示完整 token。上线前务必改成 `false`，或者直接删掉调试区块。

---

## 五、还是不行？

收集这四样东西，基本能定位：

1. 你请求的完整 URL（含所有参数，**去掉 code 和 secret**）
2. 认证中心返回的完整 JSON 响应
3. 你用的技术栈和版本（PHP 8.1 / Node 20 / …）
4. `redirect_uri` 在后台白名单里配的是什么样

> ⚠️ 贴问题时**不要**贴 `client_secret` 和 `access_token`。需要贴就打个码。
