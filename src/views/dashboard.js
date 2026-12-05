import { escapeHtml } from '../lib/http.js';
import { page, header, footer, toastScript } from '../ui/layout.js';
import { avatarFallback } from '../lib/validate.js';
import { lineChart } from '../ui/chart.js';

export function dashboardPage({ user, site, authorizations, stats, activity }) {
  const avatar = user.avatar || avatarFallback(user.display_name || user.username);

  const appRows = authorizations.length
    ? authorizations
        .map(
          (a) => `
      <div class="row-item" data-auth="${a.id}">
        <img class="avatar" src="${escapeHtml(a.icon || avatarFallback(a.name))}" alt="">
        <div class="grow">
          <div class="t">${escapeHtml(a.name)}</div>
          <div class="s">授权于 ${fmtDate(a.created_at)} · 权限 ${escapeHtml(a.scope)}</div>
        </div>
        <button class="btn btn-danger btn-sm revoke" data-id="${a.id}" data-name="${escapeHtml(a.name)}">撤销</button>
      </div>`
        )
        .join('')
    : `<div class="empty"><div class="em">🔗</div><p>还没有任何项目使用你的账号登录</p></div>`;

  const body = `
<style>
.dash{padding:34px 0 60px}
.hero-card{padding:26px;display:flex;align-items:center;gap:18px;flex-wrap:wrap;position:relative;overflow:hidden}
.hero-card::after{content:"";position:absolute;right:-60px;top:-80px;width:240px;height:240px;border-radius:50%;
  background:radial-gradient(circle,rgba(129,140,248,.22),transparent 68%);pointer-events:none}
.hero-card .avatar{width:74px;height:74px;border-radius:22px;box-shadow:0 16px 40px -16px rgba(0,0,0,.95)}
.hero-name{font-size:23px;font-weight:800;letter-spacing:-.02em;display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.hero-mail{color:var(--muted);font-size:13.5px;margin-top:3px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hero-actions{margin-left:auto;display:flex;gap:9px;flex-wrap:wrap}
.kv{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px dashed rgba(255,255,255,.07);font-size:13px}
.kv:last-child{border-bottom:0}
.kv .k{color:var(--muted-2)}
.kv .v{font-weight:600;text-align:right;word-break:break-all}
.modal .field:last-child{margin-bottom:4px}
.tabs-sm{display:flex;gap:4px;padding:4px;border-radius:12px;background:rgba(255,255,255,.045);border:1px solid var(--border);margin-bottom:18px}
.tabs-sm button{flex:1;appearance:none;border:0;background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:650;padding:8px;border-radius:9px;cursor:pointer;transition:.18s}
.tabs-sm button.on{background:rgba(255,255,255,.1);color:var(--text)}
</style>

<div class="wrap dash">
  <div class="card hero-card">
    <img class="avatar" id="heroAvatar" src="${escapeHtml(avatar)}" alt="">
    <div style="min-width:0">
      <div class="hero-name">
        <span id="heroName">${escapeHtml(user.display_name)}</span>
        <span style="font-size:13px;font-weight:500;color:var(--muted-2)">@${escapeHtml(user.username)}</span>
        ${Number(user.is_admin) === 1 ? '<span class="badge y">管理员</span>' : ''}
      </div>
      <div class="hero-mail">
        <span id="heroEmail">${escapeHtml(user.email)}</span>
        <span class="badge g">已验证</span>
      </div>
    </div>
    <div class="hero-actions">
      <button class="btn btn-ghost btn-sm" id="openProfile">修改资料</button>
      <button class="btn btn-ghost btn-sm" id="openPassword">修改密码</button>
      <a class="btn btn-danger btn-sm" href="/logout">退出登录</a>
    </div>
  </div>

  <div class="grid grid-4" style="margin-top:16px">
    <div class="card stat">
      <div class="ico">📅</div>
      <div class="k">注册于</div>
      <div class="v" style="font-size:19px" id="statCreated">${fmtDate(user.created_at)}</div>
      <div class="delta">账号创建时间</div>
    </div>
    <div class="card stat">
      <div class="ico">🔗</div>
      <div class="k">已授权项目</div>
      <div class="v">${authorizations.length}</div>
      <div class="delta">可随时撤销</div>
    </div>
    <div class="card stat">
      <div class="ico">🕒</div>
      <div class="k">最近登录</div>
      <div class="v" style="font-size:19px">${fmtDate(user.last_login_at)}</div>
      <div class="delta">${escapeHtml(user.last_ip || '—')}</div>
    </div>
    <div class="card stat">
      <div class="ico">📈</div>
      <div class="k">累计登录</div>
      <div class="v">${stats.loginCount || 0}</div>
      <div class="delta">近 14 天 ${stats.recentLogins || 0} 次</div>
    </div>
  </div>

  <div class="card chart-card" style="margin-top:16px">
    <div class="chart-head">
      <div>
        <h2 class="section-title">最近 14 天活动</h2>
        <p class="section-sub" style="margin-bottom:0">你的账号登录与授权记录</p>
      </div>
      <div class="chart-legend">
        <span><i style="background:#818cf8"></i>登录</span>
        <span><i style="background:#22d3ee"></i>授权</span>
      </div>
    </div>
    ${lineChart({
      id: 'useract',
      data: activity,
      series: [
        { key: 'login', name: '登录', color: '#818cf8' },
        { key: 'auth', name: '授权', color: '#22d3ee' },
      ],
      height: 200,
    })}
  </div>

  <div class="grid grid-2" style="margin-top:16px;align-items:start">
    <div class="card card-pad">
      <h2 class="section-title">授权状态</h2>
      <p class="section-sub">以下项目可以使用你的账号登录，点击撤销可解除授权</p>
      <div style="display:flex;flex-direction:column;gap:10px" id="authList">${appRows}</div>
    </div>

    <div class="card card-pad">
      <h2 class="section-title">账号信息</h2>
      <p class="section-sub">你在这台服务器上的身份信息</p>
      <div class="kv"><span class="k">账号 ID</span><span class="v mono">#${user.id}</span></div>
      <div class="kv"><span class="k">用户名</span><span class="v mono">${escapeHtml(user.username)}</span></div>
      <div class="kv"><span class="k">显示名</span><span class="v">${escapeHtml(user.display_name)}</span></div>
      <div class="kv"><span class="k">邮箱</span><span class="v">${escapeHtml(user.email)}</span></div>
      <div class="kv"><span class="k">注册时间</span><span class="v">${fmtDate(user.created_at)}</span></div>
      <div class="kv"><span class="k">最近登录 IP</span><span class="v mono">${escapeHtml(user.last_ip || '—')}</span></div>
      <div class="kv"><span class="k">头像</span><span class="v" style="font-size:12px;color:var(--muted-2)">${user.avatar ? '自定义直链' : '系统生成'}</span></div>
    </div>
  </div>
</div>

<!-- ============ 修改资料 ============ -->
<div class="modal-mask" id="modalProfile">
  <div class="card modal card-pad">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
      <h3 style="margin:0;font-size:17px">修改资料</h3>
      <button class="btn btn-ghost btn-sm" data-close="modalProfile">关闭</button>
    </div>
    <div class="msg" id="profileMsg"></div>

    <div class="tabs-sm">
      <button type="button" data-ptab="info" class="on">基本资料</button>
      <button type="button" data-ptab="email">更换邮箱</button>
    </div>

    <div data-ppane="info">
      <div class="field">
        <label>显示名</label>
        <input class="input" id="pf-name" value="${escapeHtml(user.display_name)}" maxlength="96">
        <div class="hint">支持 emoji，最多 24 个字符</div>
      </div>
      <div class="field">
        <label>头像直链</label>
        <input class="input" id="pf-avatar" value="${escapeHtml(user.avatar || '')}" placeholder="https://example.com/avatar.png">
        <div class="hint">填写 http(s) 图片直链，留空则使用系统生成的头像</div>
      </div>
      <button class="btn btn-primary btn-block" id="saveProfile">保存修改</button>
    </div>

    <div data-ppane="email" style="display:none">
      <div class="field">
        <label>当前邮箱</label>
        <input class="input" value="${escapeHtml(user.email)}" disabled style="opacity:.6">
      </div>
      <div class="field">
        <label>新邮箱</label>
        <input class="input" id="em-new" type="email" placeholder="new@qq.com">
      </div>
      <div class="field">
        <label>验证码</label>
        <div style="display:flex;gap:8px">
          <input class="input" id="em-code" inputmode="numeric" maxlength="6" placeholder="6 位数字" style="flex:1">
          <button class="btn btn-ghost" id="em-send" style="white-space:nowrap;min-width:112px">发送验证码</button>
        </div>
      </div>
      <button class="btn btn-primary btn-block" id="saveEmail">确认更换</button>
    </div>
  </div>
</div>

<!-- ============ 修改密码 ============ -->
<div class="modal-mask" id="modalPassword">
  <div class="card modal card-pad">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
      <h3 style="margin:0;font-size:17px">修改密码</h3>
      <button class="btn btn-ghost btn-sm" data-close="modalPassword">关闭</button>
    </div>
    <div class="msg" id="pwMsg"></div>
    <div class="field">
      <label>当前密码</label>
      <input class="input" id="pw-cur" type="password" autocomplete="current-password">
    </div>
    <div class="field">
      <label>新密码</label>
      <input class="input" id="pw-new" type="password" autocomplete="new-password">
      <div class="hint">大于 8 位、小于 64 位，需含大写字母、小写字母和数字</div>
    </div>
    <div class="field">
      <label>确认新密码</label>
      <input class="input" id="pw-new2" type="password" autocomplete="new-password">
    </div>
    <button class="btn btn-primary btn-block" id="savePassword">保存新密码</button>
  </div>
</div>

${toastScript()}
<script>
(() => {
  const openModal = (id) => $('#' + id).classList.add('show');
  const closeModal = (id) => $('#' + id).classList.remove('show');
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
  $$('.modal-mask').forEach(m => m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('show'); }));

  $('#openProfile').addEventListener('click', () => { hideMsg($('#profileMsg')); openModal('modalProfile'); });
  $('#openPassword').addEventListener('click', () => { hideMsg($('#pwMsg')); openModal('modalPassword'); });

  // 资料 tab
  $$('[data-ptab]').forEach(b => b.addEventListener('click', () => {
    $$('[data-ptab]').forEach(x => x.classList.toggle('on', x === b));
    $$('[data-ppane]').forEach(p => p.style.display = p.dataset.ppane === b.dataset.ptab ? '' : 'none');
    hideMsg($('#profileMsg'));
  }));

  // 保存资料
  $('#saveProfile').addEventListener('click', async () => {
    const msg = $('#profileMsg');
    const name = $('#pf-name').value.trim();
    const avatar = $('#pf-avatar').value.trim();
    if (!name) return showMsg(msg, '显示名不能为空');
    if (Array.from(name).length > 24) return showMsg(msg, '显示名不能超过 24 个字符');
    const btn = $('#saveProfile');
    btn.disabled = true; btn.textContent = '保存中…';
    const { data } = await api('/api/profile', { method: 'POST', body: JSON.stringify({ display_name: name, avatar }) });
    btn.disabled = false; btn.textContent = '保存修改';
    if (data.ok) {
      showMsg(msg, '资料已更新', 'ok');
      $('#heroName').textContent = name;
      if (data.avatar) $('#heroAvatar').src = data.avatar;
      toast('资料已更新');
    } else showMsg(msg, data.error || '保存失败');
  });

  // 更换邮箱 - 发码
  let emTimer = null;
  $('#em-send').addEventListener('click', async () => {
    const msg = $('#profileMsg');
    const email = $('#em-new').value.trim();
    if (!email) return showMsg(msg, '请先填写新邮箱');
    const btn = $('#em-send');
    btn.disabled = true; btn.textContent = '发送中…';
    const { data } = await api('/api/email/send-code', { method: 'POST', body: JSON.stringify({ email }) });
    if (data.ok) {
      showMsg(msg, '验证码已发送至 ' + email, 'ok');
      let cd = data.cooldown || 60;
      btn.textContent = cd + 's';
      clearInterval(emTimer);
      emTimer = setInterval(() => {
        cd--;
        if (cd <= 0) { clearInterval(emTimer); btn.disabled = false; btn.textContent = '重新发送'; }
        else btn.textContent = cd + 's';
      }, 1000);
    } else {
      btn.disabled = false; btn.textContent = '发送验证码';
      showMsg(msg, data.error || '发送失败');
    }
  });

  // 更换邮箱 - 确认
  $('#saveEmail').addEventListener('click', async () => {
    const msg = $('#profileMsg');
    const email = $('#em-new').value.trim();
    const code = $('#em-code').value.trim();
    if (!email || !code) return showMsg(msg, '请填写新邮箱与验证码');
    const btn = $('#saveEmail');
    btn.disabled = true; btn.textContent = '提交中…';
    const { data } = await api('/api/email/change', { method: 'POST', body: JSON.stringify({ email, code }) });
    btn.disabled = false; btn.textContent = '确认更换';
    if (data.ok) {
      $('#heroEmail').textContent = data.email;
      showMsg(msg, '邮箱已更换为 ' + data.email, 'ok');
      toast('邮箱已更新');
    } else showMsg(msg, data.error || '更换失败');
  });

  // 修改密码
  $('#savePassword').addEventListener('click', async () => {
    const msg = $('#pwMsg');
    const cur = $('#pw-cur').value, n1 = $('#pw-new').value, n2 = $('#pw-new2').value;
    if (!cur) return showMsg(msg, '请输入当前密码');
    if (n1 !== n2) return showMsg(msg, '两次输入的新密码不一致');
    if (n1.length <= 8 || n1.length >= 64) return showMsg(msg, '密码长度必须大于 8 位且小于 64 位');
    if (!/[A-Z]/.test(n1) || !/[a-z]/.test(n1) || !/[0-9]/.test(n1))
      return showMsg(msg, '密码需包含大写字母、小写字母和数字');
    const btn = $('#savePassword');
    btn.disabled = true; btn.textContent = '保存中…';
    const { data } = await api('/api/password', { method: 'POST', body: JSON.stringify({ current: cur, password: n1 }) });
    btn.disabled = false; btn.textContent = '保存新密码';
    if (data.ok) {
      showMsg(msg, '密码已更新', 'ok');
      $('#pw-cur').value = ''; $('#pw-new').value = ''; $('#pw-new2').value = '';
      toast('密码已更新');
    } else showMsg(msg, data.error || '修改失败');
  });

  // 撤销授权
  $$('.revoke').forEach(b => b.addEventListener('click', async () => {
    const id = b.dataset.id, name = b.dataset.name;
    if (!confirm('确定要撤销「' + name + '」的授权吗？撤销后该应用将无法继续使用你的账号。')) return;
    b.disabled = true; b.textContent = '撤销中';
    const { data } = await api('/api/authorizations/' + id + '/revoke', { method: 'POST' });
    if (data.ok) {
      const row = b.closest('[data-auth]');
      row.style.transition = 'opacity .25s';
      row.style.opacity = '0';
      setTimeout(() => {
        row.remove();
        if (!$('#authList').querySelector('[data-auth]')) {
          $('#authList').innerHTML = '<div class="empty"><div class="em">🔗</div><p>还没有任何项目使用你的账号登录</p></div>';
        }
      }, 240);
      toast('已撤销「' + name + '」的授权');
    } else {
      b.disabled = false; b.textContent = '撤销';
      toast(data.error || '撤销失败', 'err');
    }
  }));
})();
</script>
${footer(site)}`;

  return page({ title: '仪表板', site, body: header(user, site, { current: 'dashboard' }) + body });
}

function fmtDate(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}