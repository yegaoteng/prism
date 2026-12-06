# HTML 接入示例

纯静态、零构建，两个文件。

| 文件 | 作用 |
| --- | --- |
| `login.html` | 登录按钮页：生成随机 `state` 存进 `sessionStorage`，拼授权地址并跳转 |
| `callback.html` | 回调页：校验 `state`，把 `code` POST 给你的后端，成功后 `location.replace` |

---

## 怎么用

### 1. 改三个常量

`login.html` 顶部：

```js
const AUTH_ORIGIN  = 'https://auth.example.com';   // 你的认证中心
const CLIENT_ID    = 'al_你的ClientID';
const REDIRECT_URI = location.origin + '/callback.html';
```

如果放在子目录，`REDIRECT_URI` 要跟着改成 `/auth/callback.html` 之类。

### 2. 复制到你自己的站点

放到站点根目录（或任意可访问目录），确保：

- `https://你的域名/login.html` 能打开
- `https://你的域名/callback.html` 能打开

### 3. 配白名单

把 `REDIRECT_URI` 的实际值（例如 `https://你的域名/callback.html`）**一字不差**填进认证中心后台 → 应用 → 回调地址白名单。

### 4. 准备后端接口

`callback.html` 会 POST 到 `/api/auth/callback`，你的后端只需要做一件事：拿 `code` 换 token、取用户、写你自己的会话。

```json
// 请求
{ "code": "CODE_abc123" }

// 成功
{ "ok": true, "redirect": "/dashboard" }

// 失败
{ "ok": false, "message": "授权码无效或已使用" }
```

后端实现照抄 [`docs/html.md`](../../docs/html.md) 第三节，或直接用 [`examples/nodejs/`](../nodejs/) / [`examples/php/`](../php/) 里的。

---

## 本地试

```bash
cd examples/html
python3 -m http.server 8080
```

打开 `http://localhost:8080/login.html`。

> `file://` 直接打开不行——`sessionStorage` 和相对路径都会出问题，必须走 http。

---

## 关键点

| 点 | 为什么 |
| --- | --- |
| `crypto.getRandomValues` 生成 state | `Math.random()` 可预测，起不到防 CSRF 作用 |
| state 存 `sessionStorage` | 只在这个标签页有效，关闭即清 |
| 回调页 `location.replace` | 避免用户按后退又触发一次 code 提交 |
| 前端只发 `{ code }` | `client_secret` 绝不下发到浏览器 |
| `credentials: 'include'` | 跨域时带上你自己的会话 Cookie |

详细原理看 [`docs/html.md`](../../docs/html.md)。