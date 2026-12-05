import { escapeHtml } from '../lib/http.js';
import { avatarFallback } from '../lib/validate.js';

export const BRAND = 'Auth Login';

/** 全局 CSS（彩色玻璃拟态 + 渐变） */
export const CSS = `
:root{
  color-scheme:dark;
  --bg:#07070d;
  --panel:rgba(19,19,30,.72);
  --panel-2:rgba(24,24,38,.85);
  --border:rgba(255,255,255,.085);
  --border-strong:rgba(255,255,255,.16);
  --text:#eceef7;
  --muted:#8f95ad;
  --muted-2:#6d7390;
  --indigo:#818cf8;
  --purple:#c084fc;
  --cyan:#22d3ee;
  --pink:#f472b6;
  --amber:#fbbf24;
  --green:#34d399;
  --red:#fb7185;
  --grad:linear-gradient(120deg,#818cf8,#c084fc 35%,#22d3ee 68%,#fbbf24);
  --grad-btn:linear-gradient(135deg,#8b5cf6,#6366f1 45%,#22d3ee);
  --radius:18px;
  --shadow:0 26px 70px -28px rgba(0,0,0,.9);
}
*{box-sizing:border-box}
html,body{height:100%}
body{
  margin:0;
  background:var(--bg);
  color:var(--text);
  font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  -webkit-font-smoothing:antialiased;
  line-height:1.6;
  overflow-x:hidden;
}
body::before{
  content:"";
  position:fixed;inset:-25%;z-index:-2;pointer-events:none;
  background:
    radial-gradient(38% 38% at 12% 16%,rgba(129,140,248,.34),transparent 68%),
    radial-gradient(34% 34% at 88% 10%,rgba(244,114,182,.24),transparent 68%),
    radial-gradient(42% 42% at 78% 88%,rgba(34,211,238,.22),transparent 70%),
    radial-gradient(30% 30% at 30% 92%,rgba(192,132,252,.22),transparent 70%);
  filter:blur(28px);
  animation:drift 26s ease-in-out infinite alternate;
}
body::after{
  content:"";
  position:fixed;inset:0;z-index:-1;pointer-events:none;opacity:.35;
  background-image:linear-gradient(rgba(255,255,255,.028) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.028) 1px,transparent 1px);
  background-size:52px 52px;
  mask-image:radial-gradient(circle at 50% 30%,#000 10%,transparent 78%);
  -webkit-mask-image:radial-gradient(circle at 50% 30%,#000 10%,transparent 78%);
}
@keyframes drift{
  0%{transform:translate3d(0,0,0) scale(1)}
  50%{transform:translate3d(2%,-2%,0) scale(1.06)}
  100%{transform:translate3d(-2%,2%,0) scale(1.02)}
}
@keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:scale(1)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes shimmer{0%{background-position:0% 50%}100%{background-position:200% 50%}}

a{color:var(--indigo);text-decoration:none}
a:hover{text-decoration:underline}

.wrap{width:100%;max-width:1120px;margin:0 auto;padding:0 20px}

/* ---------- 顶栏 ---------- */
header.top{
  position:sticky;top:0;z-index:40;
  backdrop-filter:blur(16px);
  background:rgba(9,9,16,.62);
  border-bottom:1px solid var(--border);
}
.top-in{display:flex;align-items:center;gap:14px;height:62px}
.logo{display:flex;align-items:center;gap:10px;font-weight:750;letter-spacing:.2px;color:var(--text)}
.logo .mark{
  width:32px;height:32px;border-radius:10px;display:grid;place-items:center;
  background:var(--grad);color:#0a0a12;font-weight:900;font-size:15px;
  box-shadow:0 8px 22px -8px rgba(129,140,248,.9);
}
.logo small{display:block;font-size:10.5px;font-weight:500;color:var(--muted-2);letter-spacing:.13em;text-transform:uppercase;margin-top:-3px}
.nav{margin-left:auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.nav a.link{
  color:var(--muted);padding:8px 13px;border-radius:10px;font-size:13.5px;font-weight:500;
  transition:.18s;text-decoration:none
}
.nav a.link:hover{color:var(--text);background:rgba(255,255,255,.06);text-decoration:none}
.nav a.link.active{color:var(--text);background:rgba(255,255,255,.08)}

/* ---------- 卡片 / 面板 ---------- */
.card{
  background:var(--panel);
  border:1px solid var(--border);
  border-radius:var(--radius);
  backdrop-filter:blur(20px);
  box-shadow:var(--shadow);
}
.card-pad{padding:26px 26px}
@media(max-width:640px){.card-pad{padding:20px 18px}}

.section-title{font-size:15px;font-weight:700;margin:0 0 4px;display:flex;align-items:center;gap:9px}
.section-sub{color:var(--muted);font-size:13px;margin:0 0 18px}

/* ---------- 按钮 ---------- */
.btn{
  appearance:none;border:0;cursor:pointer;font:inherit;font-size:14px;font-weight:650;
  padding:11px 20px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;gap:8px;
  transition:transform .16s,box-shadow .2s,background .2s,opacity .2s;
  text-decoration:none;line-height:1.2;
}
.btn:hover{text-decoration:none}
.btn:active{transform:translateY(1px) scale(.995)}
.btn:disabled{opacity:.55;cursor:not-allowed;transform:none}
.btn-primary{
  background:var(--grad-btn);color:#07070d;
  box-shadow:0 14px 34px -14px rgba(99,102,241,.95), inset 0 1px 0 rgba(255,255,255,.4);
}
.btn-primary:hover:not(:disabled){box-shadow:0 18px 42px -14px rgba(99,102,241,1), inset 0 1px 0 rgba(255,255,255,.55)}
.btn-ghost{background:rgba(255,255,255,.07);color:var(--text);border:1px solid var(--border-strong)}
.btn-ghost:hover:not(:disabled){background:rgba(255,255,255,.12)}
.btn-danger{background:rgba(251,113,133,.14);color:#ffd2d9;border:1px solid rgba(251,113,133,.4)}
.btn-danger:hover:not(:disabled){background:rgba(251,113,133,.24)}
.btn-sm{padding:7px 13px;font-size:12.5px;border-radius:9px}
.btn-block{width:100%}
.btn .spinner{width:14px;height:14px;border-radius:50%;border:2px solid rgba(0,0,0,.25);border-top-color:#07070d;animation:spin .7s linear infinite}

/* ---------- 表单 ---------- */
.field{margin-bottom:16px}
.field label{display:block;font-size:12.5px;font-weight:600;color:var(--muted);margin-bottom:7px;letter-spacing:.02em}
.input,.select,textarea.input{
  width:100%;padding:12px 14px;border-radius:12px;font:inherit;font-size:14px;
  background:rgba(10,10,18,.7);border:1px solid var(--border-strong);color:var(--text);
  transition:.18s;outline:none;
}
.input::placeholder{color:#5b6080}
.input:focus,.select:focus,textarea.input:focus{
  border-color:rgba(129,140,248,.75);
  box-shadow:0 0 0 4px rgba(129,140,248,.14);
  background:rgba(12,12,22,.9);
}
textarea.input{resize:vertical;min-height:90px;line-height:1.65}
select.select{appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%238f95ad' d='M6 8.5 1.5 4h9z'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;padding-right:36px}
.hint{font-size:12px;color:var(--muted-2);margin-top:6px}
.field-row{display:flex;gap:10px}
.field-row .input{flex:1}

/* ---------- 提示条 ---------- */
.msg{padding:11px 14px;border-radius:11px;font-size:13px;margin-bottom:14px;display:none;line-height:1.6}
.msg.show{display:block;animation:pop .2s ease}
.msg.err{background:rgba(251,113,133,.12);border:1px solid rgba(251,113,133,.35);color:#ffc9d2}
.msg.ok{background:rgba(52,211,153,.12);border:1px solid rgba(52,211,153,.35);color:#a7f3d0}
.msg.info{background:rgba(129,140,248,.12);border:1px solid rgba(129,140,248,.32);color:#c7d2fe}

/* ---------- 徽章 ---------- */
.badge{
  display:inline-flex;align-items:center;gap:5px;font-size:11.5px;font-weight:650;
  padding:3px 9px;border-radius:999px;letter-spacing:.02em;
}
.badge.g{background:rgba(52,211,153,.14);color:#86efac;border:1px solid rgba(52,211,153,.3)}
.badge.r{background:rgba(251,113,133,.14);color:#fecdd3;border:1px solid rgba(251,113,133,.32)}
.badge.b{background:rgba(129,140,248,.16);color:#c7d2fe;border:1px solid rgba(129,140,248,.32)}
.badge.y{background:rgba(251,191,36,.14);color:#fde68a;border:1px solid rgba(251,191,36,.3)}
.badge.n{background:rgba(255,255,255,.07);color:var(--muted);border:1px solid var(--border)}

/* ---------- 头像 ---------- */
.avatar{width:44px;height:44px;border-radius:13px;object-fit:cover;background:rgba(255,255,255,.06);flex:none;display:block}
.avatar-lg{width:64px;height:64px;border-radius:18px}
.avatar-sm{width:32px;height:32px;border-radius:10px}
.avatar-ring{box-shadow:0 0 0 2px rgba(255,255,255,.1),0 10px 26px -12px rgba(0,0,0,.9)}

/* ---------- 表格 ---------- */
.table-wrap{overflow-x:auto;border-radius:14px;border:1px solid var(--border)}
table.tbl{width:100%;border-collapse:collapse;font-size:13.5px;min-width:640px}
table.tbl th{
  text-align:left;padding:12px 14px;font-size:11.5px;font-weight:700;color:var(--muted-2);
  text-transform:uppercase;letter-spacing:.1em;background:rgba(255,255,255,.035);
  border-bottom:1px solid var(--border);white-space:nowrap;
}
table.tbl td{padding:13px 14px;border-bottom:1px solid rgba(255,255,255,.05);vertical-align:middle}
table.tbl tr:last-child td{border-bottom:0}
table.tbl tbody tr{transition:background .15s}
table.tbl tbody tr:hover{background:rgba(255,255,255,.035)}
.mono{font-family:"SF Mono",ui-monospace,Menlo,Consolas,monospace;font-size:12px}

/* ---------- 网格 ---------- */
.grid{display:grid;gap:16px}
.grid-4{grid-template-columns:repeat(4,minmax(0,1fr))}
.grid-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.grid-2{grid-template-columns:repeat(2,minmax(0,1fr))}
@media(max-width:900px){.grid-4{grid-template-columns:repeat(2,minmax(0,1fr))}.grid-3{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.grid-4,.grid-3,.grid-2{grid-template-columns:1fr}}

/* ---------- 统计卡 ---------- */
.stat{padding:18px 20px;position:relative;overflow:hidden}
.stat .k{font-size:11.5px;color:var(--muted-2);text-transform:uppercase;letter-spacing:.1em;font-weight:650}
.stat .v{font-size:28px;font-weight:800;letter-spacing:-.02em;margin-top:6px;background:linear-gradient(120deg,#fff,#c7d2fe);-webkit-background-clip:text;background-clip:text;color:transparent}
.stat .ico{position:absolute;right:16px;top:16px;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;font-size:16px;background:rgba(255,255,255,.06);border:1px solid var(--border)}
.stat .delta{font-size:12px;margin-top:4px;color:var(--muted)}

/* ---------- 折线图 ---------- */
.chart-card{padding:20px 22px}
.chart-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:6px;flex-wrap:wrap}
.chart-legend{display:flex;gap:14px;font-size:12px;color:var(--muted);flex-wrap:wrap}
.chart-legend i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px;vertical-align:middle}
svg.linechart{width:100%;height:auto;display:block;overflow:visible}
.chart-tip{
  position:fixed;z-index:99;pointer-events:none;opacity:0;transition:opacity .12s;
  background:rgba(14,14,24,.96);border:1px solid var(--border-strong);
  border-radius:10px;padding:8px 11px;font-size:12px;color:var(--text);
  box-shadow:0 16px 40px -14px rgba(0,0,0,.9);white-space:nowrap;
}
.chart-tip.show{opacity:1}

/* ---------- 空状态 ---------- */
.empty{text-align:center;padding:44px 20px;color:var(--muted-2)}
.empty .em{font-size:34px;margin-bottom:10px;opacity:.85}
.empty p{margin:0;font-size:13.5px}

/* ---------- 列表行 ---------- */
.row-item{
  display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:14px;
  background:rgba(255,255,255,.035);border:1px solid var(--border);transition:.18s
}
.row-item:hover{background:rgba(255,255,255,.06);border-color:var(--border-strong)}
.row-item .grow{flex:1;min-width:0}
.row-item .t{font-size:14px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row-item .s{font-size:12.5px;color:var(--muted-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* ---------- 分页 ---------- */
.pager{display:flex;gap:8px;justify-content:center;align-items:center;margin-top:18px;flex-wrap:wrap}
.pager a,.pager span{padding:7px 12px;border-radius:9px;font-size:13px;border:1px solid var(--border);background:rgba(255,255,255,.04);color:var(--muted);text-decoration:none}
.pager a:hover{background:rgba(255,255,255,.1);color:var(--text);text-decoration:none}
.pager .cur{background:rgba(129,140,248,.2);color:#c7d2fe;border-color:rgba(129,140,248,.4)}

/* ---------- 模态 ---------- */
.modal-mask{
  position:fixed;inset:0;z-index:80;display:none;place-items:center;padding:20px;
  background:rgba(4,4,10,.7);backdrop-filter:blur(8px);
}
.modal-mask.show{display:grid;animation:pop .2s ease}
.modal{width:100%;max-width:480px;max-height:88vh;overflow:auto}
footer.foot{text-align:center;color:var(--muted-2);font-size:12px;padding:40px 20px 30px}
footer.foot a{color:var(--muted)}

/* ---------- 彩色跳转进度条 ---------- */
#__pbar{
  position:fixed;top:0;left:0;right:0;height:3px;z-index:9999;pointer-events:none;
  transform:scaleX(0);transform-origin:0 50%;opacity:0;
  background:linear-gradient(90deg,#818cf8,#c084fc 30%,#22d3ee 58%,#34d399 78%,#fbbf24);
  background-size:220% 100%;
  box-shadow:0 0 12px rgba(129,140,248,.85),0 0 22px rgba(34,211,238,.55);
  transition:transform .28s cubic-bezier(.22,1,.36,1),opacity .22s ease;
  animation:pbarFlow 2.4s linear infinite;
}
#__pbar.on{opacity:1}
@keyframes pbarFlow{0%{background-position:0% 50%}100%{background-position:220% 50%}}
#__pveil{
  position:fixed;inset:0;z-index:9998;pointer-events:none;opacity:0;
  background:radial-gradient(circle at 50% 0%,rgba(129,140,248,.16),transparent 62%);
  transition:opacity .25s ease;
}
#__pveil.on{opacity:1}

/* ---------- 移动端顶栏 ---------- */
@media(max-width:680px){
  .wrap{padding:0 14px}
  .top-in{height:56px;gap:8px}
  .logo{gap:8px;min-width:0;flex:1 1 auto;overflow:hidden}
  .logo .mark{width:28px;height:28px;border-radius:9px;font-size:13px;flex:none}
  .logo>span{
    display:block;min-width:0;max-width:100%;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    font-size:15px;line-height:1.25
  }
  .logo small{display:none}
  .nav{flex-wrap:nowrap;gap:2px;flex:none}
  .nav a.link{padding:7px 9px;font-size:12.5px;border-radius:9px}
  .nav a.link span{max-width:66px!important}
  .nav .btn{padding:7px 12px;font-size:12.5px;border-radius:9px}
  .nav .avatar-sm{width:24px;height:24px;border-radius:8px}
  footer.foot{padding:32px 16px 26px}
}
@media(max-width:380px){
  .logo>span{font-size:14px}
  .nav a.link{padding:7px 7px}
}
`;

/** 前端通用辅助函数（注入到 <head>，保证页面内联脚本可用） */
const HELPER_JS = `
window.$ = (s, r = document) => r.querySelector(s);
window.$$ = (s, r = document) => Array.from(r.querySelectorAll(s));
window.showMsg = (el, text, type = 'err') => {
  if (!el) return;
  el.textContent = text;
  el.className = 'msg show ' + type;
};
window.hideMsg = (el) => { if (el) el.className = 'msg'; };
window.api = async (url, opts = {}) => {
  let data = null;
  try {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts,
    });
    try { data = await res.json(); } catch (e) { data = { ok: false, error: '响应解析失败' }; }
    return { res, data };
  } catch (e) {
    return { res: null, data: { ok: false, error: '网络错误，请检查连接' } };
  }
};
window.fmtTime = (ts) => {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
};
window.copyText = async (t) => {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    const ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    ta.remove(); return ok;
  }
};

/* ---------------- 彩色跳转进度条 ---------------- */
(() => {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const ensure = () => {
    let bar = document.getElementById('__pbar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = '__pbar';
      document.body.appendChild(bar);
      const veil = document.createElement('div');
      veil.id = '__pveil';
      document.body.appendChild(veil);
    }
    return bar;
  };

  let timer = null, done = false;
  window.pbarStart = () => {
    const bar = ensure();
    done = false;
    bar.classList.add('on');
    const veil = document.getElementById('__pveil');
    if (veil) veil.classList.add('on');
    let p = 0.12;
    bar.style.transform = 'scaleX(' + p + ')';
    clearInterval(timer);
    timer = setInterval(() => {
      p += (0.92 - p) * 0.14;
      if (p > 0.9) p = 0.9;
      bar.style.transform = 'scaleX(' + p + ')';
    }, 220);
  };
  window.pbarDone = () => {
    if (done) return;
    done = true;
    const bar = ensure();
    clearInterval(timer);
    bar.style.transform = 'scaleX(1)';
    const veil = document.getElementById('__pveil');
    if (veil) veil.classList.remove('on');
    setTimeout(() => {
      bar.classList.remove('on');
      setTimeout(() => { bar.style.transform = 'scaleX(0)'; }, 240);
    }, 190);
  };

  /* 跳转：统一走这里，先跑进度条再换页 */
  window.go = (url, delay) => {
    if (!url) return;
    window.pbarStart();
    setTimeout(() => { location.href = url; }, delay == null ? 320 : delay);
  };

  /* 所有站内 <a> 自动接管 */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    if (a.target && a.target !== '_self') return;
    if (a.hasAttribute('download') || a.dataset.nobar === '1') return;
    let u;
    try { u = new URL(a.href, location.href); } catch (_) { return; }
    if (u.origin !== location.origin) return;          // 外链不接管
    if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
    e.preventDefault();
    window.go(u.pathname + u.search + u.hash);
  }, true);

  /* 表单提交也走进度条（冒泡阶段：已被 JS preventDefault 的不触发） */
  document.addEventListener('submit', (e) => {
    if (e.defaultPrevented) return;
    window.pbarStart();
  });

  /* 后退/前进缓存恢复时收尾 */
  window.addEventListener('pageshow', () => {
    const bar = document.getElementById('__pbar');
    if (bar) { bar.classList.remove('on'); bar.style.transform = 'scaleX(0)'; }
    const veil = document.getElementById('__pveil');
    if (veil) veil.classList.remove('on');
    clearInterval(timer);
    done = false;
  });

  /* 页面加载完成：若进度条在跑则收尾 */
  window.addEventListener('load', () => window.pbarDone());
  if (!reduce) document.documentElement.style.scrollBehavior = 'smooth';
})();
`;

/** 页面骨架 */
export function page({ title, body, site = {}, head = '' }) {
  const siteName = escapeHtml(site.site_name || BRAND);
  const icon = site.site_icon ? escapeHtml(site.site_icon) : '';
  const defaultIcon = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop stop-color='%23818cf8'/%3E%3Cstop offset='1' stop-color='%2322d3ee'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='32' height='32' rx='9' fill='url(%23g)'/%3E%3Cpath d='M16 7l2.6 5.9 6.4.6-4.8 4.3 1.4 6.3L16 20.8 10.4 24l1.4-6.3L7 13.5l6.4-.6z' fill='%2307070d'/%3E%3C/svg%3E`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#07070d">
<title>${escapeHtml(title)} · ${siteName}</title>
<link rel="icon" href="${icon || defaultIcon}">
<meta name="description" content="${escapeHtml(site.site_desc || '一个账号，通行所有项目')}">
<style>${CSS}</style>
<script>${HELPER_JS}</script>
${head}
</head>
<body>
${body}
</body>
</html>`;
}

/** 顶栏 */
export function header(user, site = {}, { current = '' } = {}) {
  const name = site.site_name || BRAND;
  const navItems = user
    ? [
        { href: '/dashboard', label: '仪表板', key: 'dashboard' },
        ...(Number(user.is_admin) === 1 ? [{ href: '/admin', label: '管理后台', key: 'admin' }] : []),
      ]
    : [];

  const avatarUrl = user ? (user.avatar || avatarFallback(user.display_name || user.username)) : '';
  return `<header class="top"><div class="wrap top-in">
  <a href="/" class="logo" style="text-decoration:none">
    ${site.site_icon
      ? `<img src="${escapeHtml(site.site_icon)}" class="mark" style="object-fit:cover;background:none" alt="">`
      : `<span class="mark">✦</span>`}
    <span>${escapeHtml(name)}<small>Single Sign-On</small></span>
  </a>
  <nav class="nav">
    ${navItems.map((n) => `<a class="link ${current === n.key ? 'active' : ''}" href="${n.href}">${n.label}</a>`).join('')}
    ${user
      ? `<a class="link ${current === 'dashboard' ? 'active' : ''}" href="/dashboard" title="${escapeHtml(user.display_name)}" style="display:flex;align-items:center;gap:7px;padding-left:6px">
           <img class="avatar avatar-sm" src="${escapeHtml(avatarUrl)}" alt="">
           <span style="max-width:120px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(user.display_name)}</span>
         </a>
         <a class="btn btn-ghost btn-sm" href="/logout">退出</a>`
      : `<a class="link ${current === 'login' ? 'active' : ''}" href="/login">登录</a>
         <a class="btn btn-primary btn-sm" href="/login?tab=register">注册</a>`}
  </nav>
</div></header>`;
}

export function footer(site = {}) {
  return `<footer class="foot">
  <div>${escapeHtml(site.site_name || BRAND)} · 一个账号，通行所有项目</div>
</footer>`;
}

/** 简单提示弹窗 */
export function toastScript() {
  return `<script>
window.toast = (text, type = 'ok') => {
  let box = document.getElementById('__toast');
  if (!box) {
    box = document.createElement('div');
    box.id = '__toast';
    box.style.cssText = 'position:fixed;left:50%;bottom:32px;transform:translateX(-50%) translateY(20px);z-index:200;padding:12px 20px;border-radius:13px;font-size:13.5px;font-weight:600;opacity:0;transition:.25s;backdrop-filter:blur(14px);box-shadow:0 20px 50px -18px rgba(0,0,0,.9)';
    document.body.appendChild(box);
  }
  box.textContent = text;
  const ok = type === 'ok';
  box.style.background = ok ? 'rgba(52,211,153,.16)' : 'rgba(251,113,133,.16)';
  box.style.border = '1px solid ' + (ok ? 'rgba(52,211,153,.42)' : 'rgba(251,113,133,.42)');
  box.style.color = ok ? '#a7f3d0' : '#ffc9d2';
  box.style.opacity = '1';
  box.style.transform = 'translateX(-50%) translateY(0)';
  clearTimeout(window.__toastT);
  window.__toastT = setTimeout(() => {
    box.style.opacity = '0';
    box.style.transform = 'translateX(-50%) translateY(20px)';
  }, 2400);
};
</script>`;
}