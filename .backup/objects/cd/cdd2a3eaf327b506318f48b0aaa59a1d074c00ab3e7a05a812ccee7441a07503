# Node.js 接入示例

三种跑法，挑一个。

---

## A. Express（推荐）

```bash
cd examples/nodejs
npm install
cp .env.example .env      # 填 AUTH_ORIGIN / CLIENT_ID / SECRET / REDIRECT_URI
npm start                 # node --env-file=.env server.js
```

打开 `http://localhost:3000`。

| 文件 | 说明 |
| --- | --- |
| `auth.js` | 与框架无关的封装：`authorizeUrl` / `exchangeToken` / `fetchUserInfo` / `revoke` |
| `server.js` | Express 完整示例：登录、回调、守卫、退出、解绑 |

> 本地 `http://` 下 Cookie 不能带 `Secure`，`server.js` 用 `NODE_ENV === 'production'` 判断，本地不要设 `NODE_ENV=production`。

---

## B. 零依赖原生 http

不需要 `npm install`：

```bash
AUTH_ORIGIN=https://auth.example.com \
AUTH_CLIENT_ID=al_xxx \
AUTH_CLIENT_SECRET=als_xxx \
AUTH_REDIRECT_URI=http://localhost:3000/auth/callback \
node raw.mjs
```

`raw.mjs` 用一个 HMAC 签名的 Cookie 存会话，不依赖任何第三方库。

---

## C. 只看代码，不跑

`auth.js` 是最小可复制的核心，把它拷进你的项目，配上环境变量即可。

---

## 配置项

| 环境变量 | 说明 |
| --- | --- |
| `AUTH_ORIGIN` | 认证中心地址，末尾不带 `/` |
| `AUTH_CLIENT_ID` | 后台拿到的 Client ID（`al_...`） |
| `AUTH_CLIENT_SECRET` | 后台拿到的 Client Secret（`als_...`），**只在服务端** |
| `AUTH_REDIRECT_URI` | 回调地址，必须与后台白名单逐字符一致 |
| `AUTH_SCOPE` | 可选，默认 `profile email user` |
| `SESSION_SECRET` | 会话签名密钥，生产环境必须换掉 |
| `PORT` | 默认 3000 |

---

## 自检

```bash
node --check auth.js && node --check server.js && node --check raw.mjs
```

---

## 注意

- `client_secret` 不能出现在任何会被浏览器下载的文件里
- 回调地址本地是 `http://localhost:3000/auth/callback`，如果认证中心强制 HTTPS，本地要自签证书或用 ngrok 之类做隧道
- 详细原理看 [`docs/nodejs.md`](../../docs/nodejs.md)，报错看 [`docs/faq.md`](../../docs/faq.md)