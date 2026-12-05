import { escapeHtml } from '../lib/http.js';
import { page, header, footer } from '../ui/layout.js';

export function homePage({ user, site }) {
  const siteName = escapeHtml(site.site_name || 'Auth Login');

  const hero = `
<main class="wrap" style="padding-top:56px">
  <section style="text-align:center;max-width:800px;margin:0 auto;animation:fadeUp .6s ease">
    <div style="display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;
                background:rgba(255,255,255,.05);border:1px solid var(--border-strong);font-size:12.5px;color:var(--muted);margin-bottom:22px">
      <span style="width:7px;height:7px;border-radius:50%;background:var(--green);box-shadow:0 0 12px var(--green)"></span>
      统一身份认证 · OAuth 2.0 · Cloudflare Workers
    </div>
    <h1 style="font-size:clamp(34px,6vw,58px);line-height:1.08;letter-spacing:-.03em;margin:0 0 18px;font-weight:800">
      一个账号<span style="background:var(--grad);-webkit-background-clip:text;background-clip:text;color:transparent">通行所有项目</span>
    </h1>
    <p style="font-size:clamp(14px,2vw,17px);color:var(--muted);max-width:600px;margin:0 auto 30px;line-height:1.75">
      注册一次，之后在你的每个项目里点一下按钮即可授权登录。<br>
      无需重复注册，用户数据一处管理，安全可控。
    </p>
    <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      ${user
        ? `<a class="btn btn-primary" href="/dashboard" style="padding:13px 26px">进入仪表板</a>`
        : `<a class="btn btn-primary" href="/login?tab=register" style="padding:13px 26px">免费注册</a>
           <a class="btn btn-ghost" href="/login" style="padding:13px 26px">登录</a>`}
    </div>
    <div style="margin-top:14px;font-size:12.5px;color:var(--muted-2)">支持 Gmail · Outlook · QQ · 163 等主流邮箱</div>
  </section>

  <section class="grid grid-3" style="margin-top:64px;animation:fadeUp .8s ease">
    ${[
      ['🔐', 'OAuth 2.0 标准授权', '完整实现 authorization_code 流程，附带 client_secret 校验与一次性授权码，接入方式与 GitHub 一致。'],
      ['🎨', '高级彩色界面', '渐变玻璃拟态 UI，管理后台自带数据折线图，授权页可视化展示第三方应用信息。'],
      ['⚡', 'Serverless 部署', '运行在 Cloudflare Workers 边缘网络，数据存储于 D1，无需服务器，全球低延迟。'],
    ].map(([icon, title, desc]) => `
      <div class="card card-pad" style="position:relative;overflow:hidden">
        <div style="position:absolute;right:-30px;top:-30px;width:110px;height:110px;border-radius:50%;
                    background:radial-gradient(circle,rgba(129,140,248,.22),transparent 70%)"></div>
        <div style="width:44px;height:44px;border-radius:13px;display:grid;place-items:center;font-size:21px;
                    background:rgba(255,255,255,.06);border:1px solid var(--border);margin-bottom:14px">${icon}</div>
        <h3 style="margin:0 0 8px;font-size:16px;font-weight:750">${title}</h3>
        <p style="margin:0;color:var(--muted);font-size:13.5px;line-height:1.7">${desc}</p>
      </div>`).join('')}
  </section>

  <section class="card card-pad" style="margin-top:28px;animation:fadeUp 1s ease">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap">
      <div>
        <h2 class="section-title">四条命令，接入你自己的项目</h2>
        <p class="section-sub" style="margin-bottom:0">在 <code class="mono">/admin</code> 创建应用拿到 client_id 与 client_secret，然后跳转授权即可。</p>
      </div>
      <a class="btn btn-ghost btn-sm" href="/docs" target="_blank">查看接入文档</a>
    </div>
    <div style="margin-top:18px;border-radius:14px;border:1px solid var(--border);overflow:hidden">
      <div style="padding:9px 16px;background:rgba(255,255,255,.04);border-bottom:1px solid var(--border);
                  font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted-2);font-weight:700">GET</div>
      <pre class="mono" style="margin:0;padding:18px 16px;overflow-x:auto;font-size:12.5px;line-height:1.85;color:#c7d2fe">/oauth/authorize?client_id=<span style="color:#fbbf24">YOUR_CLIENT_ID</span>&amp;redirect_uri=<span style="color:#34d399">https://your.app/callback</span>&amp;scope=profile+email&amp;state=<span style="color:#f472b6">random</span></pre>
    </div>
  </section>

  <section class="grid grid-4" style="margin-top:28px">
    ${[
      ['单点登录', '一个 Cookie 会话'],
      ['邮箱验证', 'Brevo 验证码'],
      ['授权管理', '随时撤销授权'],
      ['用户后台', '封禁 / 删除 / 提权'],
    ].map(([t, s]) => `
      <div class="card" style="padding:16px 18px">
        <div style="font-size:13.5px;font-weight:700">${t}</div>
        <div style="font-size:12px;color:var(--muted-2);margin-top:3px">${s}</div>
      </div>`).join('')}
  </section>
</main>
${footer(site)}`;

  return page({
    title: '一个账号，通行所有项目',
    site,
    body: header(user, site, { current: 'home' }) + hero,
  });
}

export function docsPage({ user, site, origin }) {
  const code = `// 1. 生成随机 state 并跳转
const state = crypto.randomUUID();
sessionStorage.setItem('oauth_state', state);

location.href = '${origin}/oauth/authorize'
  + '?client_id=' + encodeURIComponent(CLIENT_ID)
  + '&redirect_uri=' + encodeURIComponent(REDIRECT_URI)
  + '&scope=' + encodeURIComponent('profile email')
  + '&state=' + encodeURIComponent(state);

// 2. 回调页拿 code 换取 token（服务端请求）
const res = await fetch('${origin}/oauth/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    grant_type: 'authorization_code',
    code,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    redirect_uri: REDIRECT_URI,
  }),
});
const { access_token } = await res.json();

// 3. 用 token 获取用户信息
const me = await fetch('${origin}/oauth/userinfo', {
  headers: { Authorization: 'Bearer ' + access_token },
}).then(r => r.json());

// => { name, email, ... }`;

  const body = `
<main class="wrap" style="padding-top:40px;max-width:900px">
  <h1 style="font-size:28px;margin:0 0 8px;letter-spacing:-.02em">接入文档</h1>
  <p style="color:var(--muted);margin:0 0 26px;font-size:14px">Auth Login 兼容标准 OAuth 2.0 授权码模式，接入方式与 GitHub OAuth 基本一致。</p>

  <div class="grid grid-2" style="margin-bottom:20px">
    <div class="card card-pad">
      <h3 class="section-title">授权地址</h3>
      <p class="section-sub" style="margin-bottom:10px">浏览器跳转，展示授权确认页</p>
      <div class="mono" style="font-size:12px;color:#c7d2fe;word-break:break-all">${origin}/oauth/authorize</div>
    </div>
    <div class="card card-pad">
      <h3 class="section-title">参数说明</h3>
      <ul style="margin:0;padding-left:18px;color:var(--muted);font-size:13px;line-height:1.9">
        <li><code class="mono">client_id</code> 必填</li>
        <li><code class="mono">redirect_uri</code> 必填，需在白名单内</li>
        <li><code class="mono">scope</code> 可选，默认 <code class="mono">profile email</code></li>
        <li><code class="mono">state</code> 强烈建议传入</li>
      </ul>
    </div>
  </div>

  <div class="card card-pad" style="margin-bottom:20px">
    <h3 class="section-title">接口清单</h3>
    <div class="table-wrap" style="margin-top:14px">
      <table class="tbl">
        <thead><tr><th>方法</th><th>路径</th><th>说明</th></tr></thead>
        <tbody>
          <tr><td><span class="badge b">GET</span></td><td class="mono">/oauth/authorize</td><td>授权页（浏览器跳转）</td></tr>
          <tr><td><span class="badge b">POST</span></td><td class="mono">/oauth/token</td><td>用 code 换 access_token</td></tr>
          <tr><td><span class="badge b">GET</span></td><td class="mono">/oauth/userinfo</td><td>Bearer token 获取用户信息</td></tr>
          <tr><td><span class="badge b">GET</span></td><td class="mono">/api/me</td><td>Cookie 会话获取当前用户</td></tr>
          <tr><td><span class="badge b">POST</span></td><td class="mono">/oauth/revoke</td><td>撤销 access_token</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card card-pad" style="margin-bottom:20px">
    <h3 class="section-title">返回的用户数据示例</h3>
    <p class="section-sub">回调时以 JSON 明文传输</p>
    <pre class="mono" style="margin:0;padding:18px;border-radius:14px;background:rgba(8,8,16,.8);border:1px solid var(--border);overflow-x:auto;font-size:12.5px;line-height:1.8;color:#a7f3d0">{
  "id": 1,
  "username": "seal",
  "name": "🐾Seal",
  "email": "seal@qq.com",
  "email_verified": true,
  "avatar": "https://...",
  "created_at": "2026-01-01T00:00:00.000Z"
}</pre>
  </div>

  <div class="card card-pad">
    <h3 class="section-title">最简接入代码</h3>
    <p class="section-sub">前端跳转 + 服务端换 token</p>
    <pre class="mono" style="margin:0;padding:18px;border-radius:14px;background:rgba(8,8,16,.8);border:1px solid var(--border);overflow-x:auto;font-size:12.5px;line-height:1.8;color:#c7d2fe">${escapeHtml(code)}</pre>
  </div>
</main>
${footer(site)}`;

  return page({ title: '接入文档', site, body: header(user, site) + body });
}