const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

export function html(body, status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

export function text(body, status = 200, extraHeaders = {}) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS, ...extraHeaders },
  });
}

export function redirect(location, status = 302, extraHeaders = {}) {
  return new Response(null, {
    status,
    headers: { Location: location, 'Cache-Control': 'no-store', ...extraHeaders },
  });
}

export function errorPage(message, status = 400, title = '出错了') {
  return html(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  :root{color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;
       background:#0a0a12;color:#e8e8f0;padding:24px}
  body::before{content:"";position:fixed;inset:-20%;background:
      radial-gradient(45% 45% at 15% 20%,rgba(129,140,248,.28),transparent 70%),
      radial-gradient(40% 40% at 85% 15%,rgba(244,114,182,.22),transparent 70%),
      radial-gradient(50% 50% at 50% 95%,rgba(34,211,238,.20),transparent 70%);
      filter:blur(20px);pointer-events:none}
  .card{position:relative;max-width:520px;width:100%;padding:36px 32px;border-radius:22px;
        background:rgba(20,20,32,.72);border:1px solid rgba(255,255,255,.09);
        box-shadow:0 24px 60px -20px rgba(0,0,0,.8);backdrop-filter:blur(18px)}
  .badge{display:inline-flex;align-items:center;gap:8px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;
         color:#a5b4fc;margin-bottom:14px}
  h1{font-size:22px;margin:0 0 10px}
  p{margin:0;color:#9aa0b5;line-height:1.7;font-size:14px;word-break:break-word}
  a{display:inline-block;margin-top:22px;color:#0a0a12;background:linear-gradient(135deg,#a5b4fc,#f0abfc);
    text-decoration:none;padding:10px 20px;border-radius:11px;font-size:14px;font-weight:600}
</style></head>
<body><div class="card">
  <div class="badge">● Auth Login</div>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(message)}</p>
  <a href="/">返回首页</a>
</div></body></html>`, status);
}

export function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** CORS：所有 API 都放开跨域，因为 token 走 Authorization 头而不是 cookie */
export function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '*';
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

export function withCors(request, res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(corsHeaders(request))) headers.set(k, v);
  return new Response(res.body, { status: res.status, headers });
}

export function preflight(request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

/** 解析 cookie */
export function getCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export function serializeCookie(name, value, opts = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  if (opts.maxAge != null) parts.push(`Max-Age=${Math.floor(opts.maxAge)}`);
  parts.push(`Path=${opts.path || '/'}`);
  if (opts.httpOnly !== false) parts.push('HttpOnly');
  if (opts.secure !== false) parts.push('Secure');
  parts.push(`SameSite=${opts.sameSite || 'Lax'}`);
  return parts.join('; ');
}

export function clearCookie(name, opts = {}) {
  return serializeCookie(name, '', { ...opts, maxAge: 0 });
}

export function clientIp(request) {
  return (
    request.headers.get('CF-Connecting-IP') ||
    (request.headers.get('X-Forwarded-For') || '').split(',')[0].trim() ||
    'unknown'
  );
}

export async function readJson(request) {
  try {
    const ct = request.headers.get('Content-Type') || '';
    if (ct.includes('application/json')) return await request.json();
    const body = await request.text();
    if (!body) return {};
    if (body.startsWith('{') || body.startsWith('[')) return JSON.parse(body);
    return Object.fromEntries(new URLSearchParams(body));
  } catch {
    return {};
  }
}

export async function readForm(request) {
  try {
    const body = await request.text();
    return Object.fromEntries(new URLSearchParams(body));
  } catch {
    return {};
  }
}

export function siteOrigin(request, env) {
  const raw = String(env.SITE_URL || '').trim().replace(/\/+$/, '');
  if (!raw) return new URL(request.url).origin;
  // 允许只填域名（如 auth.example.com），自动补全协议，避免生成非法回调地址
  return /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
}
export function safeRedirectUri(uri, whitelist) {
  const list = String(whitelist || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return list.find((item) => item === uri) || null;
}