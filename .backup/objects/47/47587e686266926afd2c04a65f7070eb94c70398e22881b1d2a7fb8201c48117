import { escapeHtml } from '../lib/http.js';
import { page, footer } from '../ui/layout.js';
import { avatarFallback } from '../lib/validate.js';

const SCOPE_INFO = {
  profile: { icon: '👤', label: '基本资料', desc: '读取你的用户名、显示名与头像' },
  email: { icon: '✉️', label: '邮箱地址', desc: '读取你已验证的邮箱地址' },
  user: { icon: '🪪', label: '账号编号', desc: '读取你的唯一账号 ID 与注册时间' },
};

export function authorizePage({ user, site, app, params, scopeList }) {
  const avatar = user.avatar || avatarFallback(user.display_name || user.username);
  const appIcon = app.icon || avatarFallback(app.name);
  const host = (() => {
    try {
      return new URL(params.redirect_uri).host;
    } catch {
      return '';
    }
  })();

  const scopes = scopeList.map((s) => (
    `<div style="display:flex;gap:12px;align-items:flex-start;padding:11px 13px;border-radius:12px;background:rgba(255,255,255,.035);border:1px solid var(--border)">
       <div style="font-size:15px;line-height:1.4;flex:none">${SCOPE_INFO[s] ? SCOPE_INFO[s].icon : '🔑'}</div>
       <div style="min-width:0">
         <div style="font-size:13px;font-weight:650">${escapeHtml(SCOPE_INFO[s] ? SCOPE_INFO[s].label : s)}</div>
         <div style="font-size:12px;color:var(--muted-2);margin-top:1px">${escapeHtml(SCOPE_INFO[s] ? SCOPE_INFO[s].desc : '自定义权限范围')}</div>
       </div>
     </div>`
  )).join('');

  const body = `
<style>
.authz-wrap{min-height:calc(100vh - 62px);display:grid;place-items:center;padding:44px 20px 60px}
.authz{width:100%;max-width:492px;animation:fadeUp .45s ease}
.authz-card{padding:0;overflow:hidden}
.authz-top{padding:26px 26px 20px;position:relative;
  background:linear-gradient(150deg,rgba(129,140,248,.14),rgba(192,132,252,.09) 45%,transparent 75%)}
.authz-flow{display:flex;align-items:center;justify-content:center;gap:12px;margin-bottom:6px}
.app-bub{display:flex;flex-direction:column;align-items:center;gap:7px;width:84px}
.app-bub img{width:52px;height:52px;border-radius:16px;object-fit:cover;border:1px solid var(--border-strong);box-shadow:0 12px 30px -14px rgba(0,0,0,.9)}
.app-bub span{font-size:11.5px;color:var(--muted);max-width:84px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:center}
.link-arrow{flex:none;display:flex;align-items:center;gap:3px}
.link-arrow i{display:block;width:5px;height:5px;border-radius:50%;background:var(--indigo);opacity:.8;animation:pulseDot 1.4s infinite}
.link-arrow i:nth-child(2){animation-delay:.2s;opacity:.6}
.link-arrow i:nth-child(3){animation-delay:.4s;opacity:.4}
@keyframes pulseDot{0%,100%{transform:scale(1)}50%{transform:scale(1.55)}}
.authz-title{text-align:center;font-size:19px;font-weight:780;margin:16px 0 6px;letter-spacing:-.01em}
.authz-sub{text-align:center;color:var(--muted);font-size:13px;margin:0}
.authz-body{padding:20px 26px 24px}
.scope-list{display:flex;flex-direction:column;gap:8px;margin:0 0 6px}
.whoami{display:flex;align-items:center;gap:12px;padding:13px;border-radius:14px;
  background:rgba(255,255,255,.04);border:1px solid var(--border);margin-bottom:16px}
.whoami .grow{min-width:0;flex:1}
.whoami .n{font-size:13.5px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.whoami .e{font-size:12px;color:var(--muted-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.uri-box{font-family:"SF Mono",ui-monospace,monospace;font-size:11.5px;color:var(--muted);
  background:rgba(8,8,16,.6);border:1px solid var(--border);border-radius:10px;padding:9px 11px;
  word-break:break-all;line-height:1.6;margin-top:8px}
.actions{display:flex;gap:10px;margin-top:20px}
.actions .btn{flex:1}
.warn{font-size:11.5px;color:var(--muted-2);margin-top:14px;line-height:1.75;text-align:center}
</style>

<div class="authz-wrap">
  <div class="authz">
    <div class="card authz-card">
      <div class="authz-top">
        <div class="authz-flow">
          <div class="app-bub">
            <img src="${escapeHtml(appIcon)}" alt="">
            <span>${escapeHtml(app.name)}</span>
          </div>
          <div class="link-arrow"><i></i><i></i><i></i></div>
          <div class="app-bub">
            <img src="${escapeHtml(avatar)}" alt="" style="border-radius:50%">
            <span>${escapeHtml(user.display_name)}</span>
          </div>
        </div>
        <h1 class="authz-title">授权 ${escapeHtml(app.name)} 访问你的账号</h1>
        <p class="authz-sub">${host ? escapeHtml(host) + ' 请求以下权限' : '该应用请求以下权限'}</p>
      </div>

      <div class="authz-body">
        <div style="font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted-2);margin-bottom:9px">即将授权的账号</div>
        <div class="whoami">
          <img class="avatar avatar-ring" src="${escapeHtml(avatar)}" alt="">
          <div class="grow">
            <div class="n">${escapeHtml(user.display_name)} <span style="color:var(--muted-2);font-weight:500">@${escapeHtml(user.username)}</span></div>
            <div class="e">${escapeHtml(user.email)}</div>
          </div>
          <span class="badge g" style="flex:none">已登录</span>
        </div>

        <div style="font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted-2);margin-bottom:9px">申请权限</div>
        <div class="scope-list">${scopes}</div>

        <div style="font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--muted-2);margin:18px 0 0">回调地址</div>
        <div class="uri-box">${escapeHtml(params.redirect_uri)}</div>

        <div class="msg" id="msg" style="margin-top:16px"></div>

        <div class="actions">
          <button class="btn btn-ghost" type="button" id="denyBtn">取消</button>
          <button class="btn btn-primary" type="button" id="allowBtn">${'确认授权'}</button>
        </div>

        <div class="warn">
          授权后，${escapeHtml(app.name)} 将可以读取上述信息。<br>
          你可以随时在仪表板中撤销该授权。
        </div>
      </div>
    </div>

    <div style="text-align:center;margin-top:18px;font-size:12px;color:var(--muted-2)">
      当前登录身份：${escapeHtml(user.email)} · <a href="/logout?redirect=${encodeURIComponent(params.backTo || '/')}">切换账号</a>
    </div>
  </div>
</div>

<script>
(() => {
  const msg = $('#msg');
  const payload = ${JSON.stringify({
    client_id: params.client_id,
    redirect_uri: params.redirect_uri,
    scope: params.scope,
    state: params.state,
  })};

  const goConfirm = async (action) => {
    hideMsg(msg);
    const btn = action === 'allow' ? $('#allowBtn') : $('#denyBtn');
    const other = action === 'allow' ? $('#denyBtn') : $('#allowBtn');
    btn.disabled = true; other.disabled = true;
    const old = btn.textContent;
    btn.innerHTML = '<span class="spinner' + (action === 'allow' ? '' : '" style="border-color:rgba(255,255,255,.25);border-top-color:#fff') + '"></span> 处理中';
    const { data } = await api('/oauth/authorize/confirm', {
      method: 'POST',
      body: JSON.stringify({ ...payload, action }),
    });
    if (data.ok && data.redirect) {
      // 跨域跳回第三方项目：先跑进度条再离开
      window.pbarStart();
      setTimeout(() => { location.href = data.redirect; }, 380);
    } else {
      btn.disabled = false; other.disabled = false; btn.textContent = old;
      showMsg(msg, data.error || '操作失败，请重试');
    }
  };

  $('#allowBtn').addEventListener('click', () => goConfirm('allow'));
  $('#denyBtn').addEventListener('click', () => goConfirm('deny'));
})();
</script>
${footer(site)}`;

  return page({ title: `授权 ${app.name}`, site, body: body });
}

/** 错误 / 提示页（授权流程内使用，不带顶栏） */
export function oauthErrorPage({ site, title, message, detail = '' }) {
  const body = `
<div style="min-height:100vh;display:grid;place-items:center;padding:32px 20px">
  <div class="card card-pad" style="max-width:470px;width:100%;text-align:center;animation:fadeUp .4s ease">
    <div style="width:56px;height:56px;border-radius:18px;display:grid;place-items:center;margin:0 auto 16px;
                background:rgba(251,113,133,.14);border:1px solid rgba(251,113,133,.35);font-size:24px">⚠️</div>
    <h1 style="font-size:19px;margin:0 0 10px">${escapeHtml(title)}</h1>
    <p style="color:var(--muted);font-size:13.5px;line-height:1.75;margin:0">${escapeHtml(message)}</p>
    ${detail ? `<div class="mono" style="margin-top:14px;padding:10px 12px;border-radius:10px;background:rgba(8,8,16,.6);border:1px solid var(--border);font-size:11.5px;color:var(--muted-2);word-break:break-all">${escapeHtml(detail)}</div>` : ''}
    <a class="btn btn-ghost btn-sm" href="/dashboard" style="margin-top:20px">返回仪表板</a>
  </div>
</div>`;
  return page({ title, site, body });
}