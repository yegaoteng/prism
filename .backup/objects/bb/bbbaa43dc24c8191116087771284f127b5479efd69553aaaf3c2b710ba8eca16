/**
 * ============================================================================
 *  Auth Login · Express 示例（完整可跑）
 * ----------------------------------------------------------------------------
 *  1. npm i express express-session
 *  2. 把 .env.example 复制成 .env 填好
 *  3. node --env-file=.env server.js
 *  4. 打开 http://localhost:3000
 * ============================================================================
 */

import express from 'express';
import session from 'express-session';
import {
  assertConfig, authorizeUrl, exchangeToken, fetchUserInfo, revoke, makeState,
} from './auth.js';

assertConfig();

const app = express();

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-only-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 3600 * 1000,
  },
}));

/* ---------------------------------------------------------------------------
   内存用户表（示例用；真实项目换成数据库）
   --------------------------------------------------------------------------- */
const users = new Map();   // authLoginId -> user

function upsertUser(me) {
  const prev = users.get(me.id) || {};
  const next = {
    authLoginId: me.id,
    username: me.username,
    name: me.name || me.username,
    email: me.email ?? prev.email ?? null,
    avatar: me.avatar || prev.avatar || null,
  };
  users.set(me.id, next);
  return next;
}

/* ---------------------------------------------------------------------------
   路由
   --------------------------------------------------------------------------- */

// ① 发起登录
app.get('/auth/login', (req, res) => {
  const state = makeState();
  req.session.oauthState = state;
  res.redirect(authorizeUrl(state));
});

// ② 回调
app.get('/auth/callback', async (req, res) => {
  const { code, state, error, error_description: desc } = req.query;
  const saved = req.session.oauthState;
  delete req.session.oauthState;          // 用掉就删，防重放

  if (error) {
    return res.redirect('/?error=denied' + (desc ? '&desc=' + encodeURIComponent(desc) : ''));
  }

  // 常量时间比较
  const ok = typeof saved === 'string' && typeof state === 'string'
    && saved.length === state.length
    && Buffer.from(saved).equals(Buffer.from(state));

  if (!ok) {
    return res.status(400).type('text').send('登录状态校验失败，请重新登录。');
  }

  try {
    const tok = await exchangeToken(code);
    const me  = await fetchUserInfo(tok.access_token);

    if (!me) {
      return res.status(401).type('text').send('授权已失效，请重新登录。');
    }

    req.session.user        = upsertUser(me);
    req.session.accessToken = tok.access_token;
    res.redirect('/dashboard');
  } catch (e) {
    // 重复回调：code 已使用但会话已建立，直接放行
    if (e.oauthError === 'invalid_grant' && req.session.user) {
      return res.redirect('/dashboard');
    }
    console.error('[oauth]', e.message);
    res.status(500).type('text').send('登录失败：' + e.message);
  }
});

// ③ 登录守卫
function requireLogin(req, res, next) {
  if (!req.session.user) return res.redirect('/auth/login');
  next();
}

// ④ 页面
app.get('/', (req, res) => {
  const user = req.session.user;
  res.type('html').send(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Express 示例</title>
<style>
  body{margin:0;min-height:100vh;display:grid;place-items:center;font:15px/1.7 system-ui,sans-serif;
       background:#0b1020;color:#e9edf7}
  .card{padding:32px 28px;border-radius:16px;background:rgba(255,255,255,.06);
        border:1px solid rgba(255,255,255,.12);text-align:center;width:min(400px,90vw)}
  a.btn{display:inline-block;margin-top:12px;padding:11px 22px;border-radius:10px;color:#fff;
        text-decoration:none;background:linear-gradient(135deg,#6366f1,#8b5cf6)}
  .warn{color:#fb7185;font-size:13px}
  code{background:rgba(255,255,255,.1);padding:1px 5px;border-radius:4px}
</style></head>
<body><div class="card">
  ${user
    ? `<h2>你好，${escapeAttr(user.name)}</h2>
       <p>${escapeAttr(user.email || '无邮箱')}</p>
       <p><a class="btn" href="/dashboard">控制台</a></p>`
    : `<h2>Express 示例</h2>
       <p>用 Auth Login 账号登录试试</p>
       <p><a class="btn" href="/auth/login">用 Auth Login 登录</a></p>`}
  ${req.query.error === 'denied' ? '<p class="warn">你取消了授权</p>' : ''}
</div></body></html>`);
});

app.get('/dashboard', requireLogin, (req, res) => {
  res.json({ ok: true, user: req.session.user });
});

// ⑤ 前端查身份
app.get('/api/auth/me', (req, res) => {
  if (!req.session.user) return res.status(401).json({ ok: false });
  res.json({ ok: true, ...req.session.user });
});

// ⑥ 退出（本地）
app.post('/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

// ⑦ 解绑（撤销 + 本地）
app.post('/auth/unbind', requireLogin, async (req, res) => {
  try {
    if (req.session.accessToken) await revoke(req.session.accessToken);
  } catch (e) {
    console.warn('[revoke]', e.message);
  }
  req.session.destroy(() => res.json({ ok: true }));
});

/* 转义 HTML（避免模板拼接 XSS）；用 code point 写法，防止被工具链改写实体 */
const ESC = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  [String.fromCharCode(34)]: '&#' + '34;',
  [String.fromCharCode(39)]: '&#' + '39;',
};

function escapeAttr(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c] || c);
}

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`http://localhost:${port}`));