import { escapeHtml } from '../lib/http.js';
import { page, header, footer, toastScript } from '../ui/layout.js';
import { lineChart } from '../ui/chart.js';

export function adminPage({ user, site, stats, days, apps, users, settings }) {
  const statCards = [
    { k: '用户总数', v: stats.users, d: `封禁 ${stats.banned}`, ico: '👥' },
    { k: '接入应用', v: stats.apps, d: `启用 ${stats.activeApps}`, ico: '🧩' },
    { k: '有效授权', v: stats.auths, d: `活跃令牌 ${stats.tokens}`, ico: '🔗' },
    { k: '累计登录', v: stats.logins, d: '全部时间', ico: '📈' },
  ];

  const appRows = apps
    .map(
      (a) => `
    <tr data-app="${a.id}">
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <img class="avatar avatar-sm" src="${escapeHtml(a.icon || '')}" onerror="this.style.display='none'" alt="">
          <div style="min-width:0">
            <div style="font-weight:650">${escapeHtml(a.name)}</div>
            <div style="font-size:11.5px;color:var(--muted-2)" class="mono">${escapeHtml(a.client_id)}</div>
          </div>
        </div>
      </td>
      <td><span class="badge ${Number(a.is_active) === 1 ? 'g' : 'n'}">${Number(a.is_active) === 1 ? '启用' : '停用'}</span></td>
      <td class="mono" style="font-size:11.5px;color:var(--muted)">${((a.redirect_uris || '').split('\n').filter(Boolean).length)} 个</td>
      <td>${a.auth_count}</td>
      <td style="white-space:nowrap">
        <button class="btn btn-ghost btn-sm" data-app-cred="${a.id}">凭据</button>
        <button class="btn btn-ghost btn-sm" data-app-edit="${a.id}">编辑</button>
        <button class="btn btn-ghost btn-sm" data-app-rotate="${a.id}">重置密钥</button>
        <button class="btn btn-danger btn-sm" data-app-del="${a.id}">删除</button>
      </td>
    </tr>`
    )
    .join('');

  const userRows = users
    .map(
      (u) => `
    <tr data-user="${u.id}">
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <img class="avatar avatar-sm" src="${escapeHtml(u.avatar || '')}" onerror="this.style.display='none'" alt="">
          <div style="min-width:0">
            <div style="font-weight:650">${escapeHtml(u.display_name)}</div>
            <div style="font-size:11.5px;color:var(--muted-2)" class="mono">@${escapeHtml(u.username)} #${u.id}</div>
          </div>
        </div>
      </td>
      <td style="font-size:12.5px;color:var(--muted)">${escapeHtml(u.email)}</td>
      <td>
        ${Number(u.is_admin) === 1 ? '<span class="badge y">管理员</span> ' : ''}
        ${Number(u.is_banned) === 1 ? '<span class="badge r">已封禁</span>' : '<span class="badge g">正常</span>'}
      </td>
      <td class="mono" style="font-size:11.5px;color:var(--muted)">${escapeHtml(u.last_ip || '—')}</td>
      <td style="font-size:12px;color:var(--muted-2);white-space:nowrap">${fmt(u.created_at)}</td>
      <td style="font-size:12px;color:var(--muted-2);white-space:nowrap">${fmt(u.last_login_at)}</td>
      <td style="white-space:nowrap">
        <button class="btn btn-ghost btn-sm" data-user-ban="${u.id}" data-banned="${u.is_banned}">
          ${Number(u.is_banned) === 1 ? '解封' : '封禁'}
        </button>
        <button class="btn btn-ghost btn-sm" data-user-admin="${u.id}" data-admin="${u.is_admin}">
          ${Number(u.is_admin) === 1 ? '取消管理' : '设为管理'}
        </button>
        <button class="btn btn-danger btn-sm" data-user-del="${u.id}">删除</button>
      </td>
    </tr>`
    )
    .join('');

  const body = `
<style>
.admin{padding:30px 0 60px}
.admin-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:20px}
.admin-head h1{font-size:26px;margin:0;letter-spacing:-.02em;font-weight:800}
.admin-head p{margin:5px 0 0;color:var(--muted);font-size:13.5px}
.tabbar{display:flex;gap:5px;padding:5px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid var(--border);margin-bottom:18px;overflow-x:auto}
.tabbar button{appearance:none;border:0;background:transparent;color:var(--muted);font:inherit;font-size:13.5px;font-weight:650;
  padding:9px 16px;border-radius:10px;cursor:pointer;transition:.18s;white-space:nowrap}
.tabbar button.on{background:rgba(255,255,255,.1);color:var(--text)}
.pane{display:none}
.pane.on{display:block;animation:pop .22s ease}
.toolbar{display:flex;gap:9px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.toolbar .input{max-width:280px}
.uri-list{display:flex;flex-direction:column;gap:5px;font-size:11.5px;color:var(--muted)}
.scope-tags{display:flex;gap:5px;flex-wrap:wrap}
.scope-tags span{font-size:11px;padding:2px 7px;border-radius:99px;background:rgba(129,140,248,.14);border:1px solid rgba(129,140,248,.3);color:#c7d2fe}
.copy-btn{cursor:pointer}
.secret-box{font-family:"SF Mono",ui-monospace,monospace;font-size:11.5px;padding:8px 10px;border-radius:9px;
  background:rgba(8,8,16,.7);border:1px solid var(--border);word-break:break-all;color:#a7f3d0}
.secret-box.copyable{cursor:pointer;position:relative;padding-right:52px;transition:.16s}
.secret-box.copyable::after{content:"复制";position:absolute;right:8px;top:50%;transform:translateY(-50%);
  font-family:system-ui,sans-serif;font-size:10.5px;font-weight:650;color:var(--muted-2);
  background:rgba(255,255,255,.07);border:1px solid var(--border);border-radius:6px;padding:2px 6px;pointer-events:none}
.secret-box.copyable:hover{border-color:rgba(129,140,248,.55);background:rgba(129,140,248,.08)}
.secret-box.copyable:hover::after{color:#c7d2fe;border-color:rgba(129,140,248,.45);background:rgba(129,140,248,.16)}
.secret-box.copied{border-color:rgba(52,211,153,.6)}
.secret-box.copied::after{content:"已复制";color:#6ee7b7;border-color:rgba(52,211,153,.45);background:rgba(52,211,153,.14)}
.chk{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);cursor:pointer;user-select:none}
.chk input{width:16px;height:16px;accent-color:#818cf8}
</style>

<div class="wrap admin">
  <div class="admin-head">
    <div>
      <h1>管理后台</h1>
      <p>管理用户、应用与站点设置 · ${escapeHtml(site.site_name || 'Auth Login')}</p>
    </div>
    <div style="display:flex;gap:9px;flex-wrap:wrap">
      <a class="btn btn-ghost btn-sm" href="/dashboard">返回仪表板</a>
      <button class="btn btn-primary btn-sm" id="newAppBtn">＋ 新建应用</button>
    </div>
  </div>

  <div class="grid grid-4" style="margin-bottom:16px">
    ${statCards
      .map(
        (s) => `
      <div class="card stat">
        <div class="ico">${s.ico}</div>
        <div class="k">${s.k}</div>
        <div class="v">${s.v}</div>
        <div class="delta">${s.d}</div>
      </div>`
      )
      .join('')}
  </div>

  <div class="card chart-card" style="margin-bottom:18px">
    <div class="chart-head">
      <div>
        <h2 class="section-title">用户增长与活跃</h2>
        <p class="section-sub" style="margin-bottom:0">最近 14 天数据变化</p>
      </div>
      <div class="chart-legend">
        <span><i style="background:#818cf8"></i>注册</span>
        <span><i style="background:#22d3ee"></i>登录</span>
        <span><i style="background:#f472b6"></i>授权</span>
      </div>
    </div>
    ${lineChart({
      id: 'adminTrend',
      data: days,
      series: [
        { key: 'register', name: '注册', color: '#818cf8' },
        { key: 'login', name: '登录', color: '#22d3ee' },
        { key: 'authorize', name: '授权', color: '#f472b6' },
      ],
      height: 230,
    })}
  </div>

  <div class="tabbar">
    <button data-tab="apps" class="on">应用管理</button>
    <button data-tab="users">用户管理</button>
    <button data-tab="site">站点设置</button>
  </div>

  <!-- ================= 应用 ================= -->
  <div class="pane on" data-pane="apps">
    <div class="card card-pad">
      <h2 class="section-title">接入的应用</h2>
      <p class="section-sub">每个应用拥有独立的 client_id / client_secret 与回调地址白名单</p>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>应用</th><th>状态</th><th>回调地址</th><th>授权数</th><th>操作</th></tr></thead>
          <tbody>${appRows || '<tr><td colspan="5"><div class="empty"><div class="em">🧩</div><p>还没有应用，点击右上角新建</p></div></td></tr>'}</tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- ================= 用户 ================= -->
  <div class="pane" data-pane="users">
    <div class="card card-pad">
      <h2 class="section-title">用户管理</h2>
      <p class="section-sub">查看 IP、注册时间，封禁 / 提权 / 删除用户</p>
      <div class="toolbar">
        <input class="input" id="userSearch" placeholder="搜索用户名 / 邮箱 / 显示名">
        <select class="select" id="userFilter" style="max-width:150px">
          <option value="all">全部用户</option>
          <option value="banned">仅封禁</option>
          <option value="admin">仅管理员</option>
        </select>
        <span style="font-size:12.5px;color:var(--muted-2)" id="userCount">共 ${users.length} 位</span>
      </div>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>用户</th><th>邮箱</th><th>状态</th><th>最后 IP</th><th>注册时间</th><th>最近登录</th><th>操作</th></tr></thead>
          <tbody id="userTbody">${userRows || '<tr><td colspan="7"><div class="empty"><div class="em">👥</div><p>暂无用户</p></div></td></tr>'}</tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- ================= 站点 ================= -->
  <div class="pane" data-pane="site">
    <div class="grid grid-2" style="align-items:start">
      <div class="card card-pad">
        <h2 class="section-title">站点信息</h2>
        <p class="section-sub">展示在登录页与邮件中</p>
        <div class="msg" id="siteMsg"></div>
        <div class="field">
          <label>站点名称</label>
          <input class="input" id="st-name" value="${escapeHtml(settings.site_name || '')}">
        </div>
        <div class="field">
          <label>副标题</label>
          <input class="input" id="st-desc" value="${escapeHtml(settings.site_desc || '')}">
        </div>
        <div class="field">
          <label>站点图标直链</label>
          <input class="input" id="st-icon" value="${escapeHtml(settings.site_icon || '')}" placeholder="https://example.com/logo.png">
          <div class="hint">http(s) 图片直链，留空使用默认图标</div>
        </div>
        <label class="chk" style="margin-bottom:16px">
          <input type="checkbox" id="st-register" ${settings.allow_register === '1' ? 'checked' : ''}>
          允许新用户注册
        </label>
        <button class="btn btn-primary btn-block" id="saveSite">保存设置</button>
      </div>

      <div class="card card-pad">
        <h2 class="section-title">环境信息</h2>
        <p class="section-sub">当前服务运行参数</p>
        <div class="kv" style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px dashed rgba(255,255,255,.07);font-size:13px">
          <span style="color:var(--muted-2)">服务模式</span><span style="font-weight:600">边缘 Serverless</span>
        </div>
        <div class="kv" style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px dashed rgba(255,255,255,.07);font-size:13px">
          <span style="color:var(--muted-2)">数据存储</span><span style="font-weight:600">SQLite (D1)</span>
        </div>
        <div class="kv" style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px dashed rgba(255,255,255,.07);font-size:13px">
          <span style="color:var(--muted-2)">邮件服务</span><span style="font-weight:600">Brevo</span>
        </div>
        <div class="kv" style="display:flex;justify-content:space-between;padding:9px 0;font-size:13px">
          <span style="color:var(--muted-2)">当前管理员</span><span style="font-weight:600">@${escapeHtml(user.username)}</span>
        </div>
        <div style="margin-top:16px;padding:13px;border-radius:12px;background:rgba(129,140,248,.08);border:1px solid rgba(129,140,248,.25);font-size:12.5px;line-height:1.75;color:#c7d2fe">
          建议将所有敏感配置用 <span class="mono">wrangler secret put</span> 设置，例如 BREVO_API_KEY、ADMIN_EMAILS。
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ============ 应用表单 ============ -->
<div class="modal-mask" id="modalApp">
  <div class="card modal card-pad" style="max-width:560px">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
      <h3 style="margin:0;font-size:17px" id="appModalTitle">新建应用</h3>
      <button class="btn btn-ghost btn-sm" data-close="modalApp">关闭</button>
    </div>
    <div class="msg" id="appMsg"></div>
    <input type="hidden" id="ap-id">
    <div class="field">
      <label>应用名称</label>
      <input class="input" id="ap-name" placeholder="例如：我的博客">
    </div>
    <div class="field">
      <label>应用简介</label>
      <input class="input" id="ap-desc" placeholder="一句话介绍（可选）">
    </div>
    <div class="field">
      <label>主页地址</label>
      <input class="input" id="ap-home" placeholder="https://my.app（可选）">
    </div>
    <div class="field">
      <label>图标直链</label>
      <input class="input" id="ap-icon" placeholder="https://example.com/icon.png（可选）">
    </div>
    <div class="field">
      <label>回调地址白名单</label>
      <textarea class="input" id="ap-uris" rows="3" placeholder="https://my.app/api/auth/callback&#10;每行一个"></textarea>
      <div class="hint">必须与应用跳转时携带的 redirect_uri 完全一致</div>
    </div>
    <div class="field">
      <label>申请权限</label>
      <div style="display:flex;gap:14px;flex-wrap:wrap">
        <label class="chk"><input type="checkbox" class="ap-scope" value="profile" checked> 基本资料</label>
        <label class="chk"><input type="checkbox" class="ap-scope" value="email" checked> 邮箱</label>
        <label class="chk"><input type="checkbox" class="ap-scope" value="user"> 账号编号</label>
      </div>
    </div>
    <label class="chk" style="margin-bottom:16px">
      <input type="checkbox" id="ap-active" checked> 启用该应用
    </label>
    <button class="btn btn-primary btn-block" id="saveApp">保存应用</button>
  </div>
</div>

<!-- ============ 密钥展示 ============ -->
<div class="modal-mask" id="modalSecret">
  <div class="card modal card-pad" style="max-width:560px">
    <h3 style="margin:0 0 6px;font-size:17px">应用凭据</h3>
    <p style="color:var(--muted);font-size:13px;margin:0 0 16px">点击任意一项可直接复制。</p>
    <div class="field">
      <label>Client ID</label>
      <div class="secret-box copyable" id="sec-id" data-copy-label="Client ID"></div>
    </div>
    <div class="field">
      <label>Client Secret</label>
      <div class="secret-box copyable" id="sec-secret" data-copy-label="Client Secret"></div>
    </div>
    <div class="field">
      <label>授权地址</label>
      <div class="secret-box copyable" id="sec-url" style="color:#c7d2fe" data-copy-label="授权地址"></div>
    </div>
    <div style="display:flex;gap:9px;margin-top:6px">
      <button class="btn btn-ghost" id="copyCred" style="flex:1">复制全部</button>
      <button class="btn btn-primary" data-close="modalSecret" style="flex:1">关闭</button>
    </div>
  </div>
</div>

${toastScript()}
<script>
(() => {
  const openModal = (id) => $('#' + id).classList.add('show');
  const closeModal = (id) => $('#' + id).classList.remove('show');
  $$('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
  $$('.modal-mask').forEach(m => m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('show'); }));

  // tabs
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => {
    $$('[data-tab]').forEach(x => x.classList.toggle('on', x === b));
    $$('[data-pane]').forEach(p => p.classList.toggle('on', p.dataset.pane === b.dataset.tab));
  }));

  const APPS = ${JSON.stringify(apps.map((a) => ({ id: a.id, name: a.name, description: a.description || '', homepage: a.homepage || '', icon: a.icon || '', redirect_uris: a.redirect_uris || '', scopes: a.scopes || '', is_active: Number(a.is_active), client_id: a.client_id })))};

  const showCred = (id, secret) => {
    $('#sec-id').textContent = id;
    $('#sec-secret').textContent = secret;
    $('#sec-url').textContent = location.origin + '/oauth/authorize?client_id=' + id + '&redirect_uri=YOUR_CALLBACK&scope=profile%20email&state=random';
    $('#copyCred').onclick = async () => {
      const ok = await copyText('CLIENT_ID=' + id + '\\nCLIENT_SECRET=' + secret + '\\nAUTHORIZE_URL=' + location.origin + '/oauth/authorize');
      toast(ok ? '已复制到剪贴板' : '复制失败');
    };
    openModal('modalSecret');
  };

  // 点击任意凭据行直接复制
  $$('#modalSecret .copyable').forEach(el => el.addEventListener('click', async () => {
    const text = el.textContent;
    if (!text) return;
    const ok = await copyText(text);
    if (!ok) return toast('复制失败', 'err');
    el.classList.add('copied');
    setTimeout(() => el.classList.remove('copied'), 1200);
    toast('已复制 ' + (el.dataset.copyLabel || '内容'));
  }));

  // 查看已有应用的凭据（无需重置）
  $$('[data-app-cred]').forEach(b => b.addEventListener('click', async () => {
    const a = APPS.find(x => String(x.id) === b.dataset.appCred);
    if (!a) return;
    b.disabled = true;
    const { data } = await api('/api/admin/apps/' + a.id + '/secret');
    b.disabled = false;
    if (data.ok) showCred(data.client_id, data.client_secret);
    else toast(data.error || '读取凭据失败', 'err');
  }));

  // 新建
  $('#newAppBtn').addEventListener('click', () => {
    $('#appModalTitle').textContent = '新建应用';
    $('#ap-id').value = '';
    $('#ap-name').value = ''; $('#ap-desc').value = ''; $('#ap-home').value = ''; $('#ap-icon').value = '';
    $('#ap-uris').value = ''; $('#ap-active').checked = true;
    $$('.ap-scope').forEach(c => c.checked = c.value !== 'user');
    hideMsg($('#appMsg'));
    openModal('modalApp');
  });

  // 编辑
  $$('[data-app-edit]').forEach(b => b.addEventListener('click', () => {
    const a = APPS.find(x => String(x.id) === b.dataset.appEdit);
    if (!a) return;
    $('#appModalTitle').textContent = '编辑应用';
    $('#ap-id').value = a.id;
    $('#ap-name').value = a.name; $('#ap-desc').value = a.description;
    $('#ap-home').value = a.homepage; $('#ap-icon').value = a.icon;
    $('#ap-uris').value = a.redirect_uris; $('#ap-active').checked = a.is_active === 1;
    const sc = a.scopes.split(/\\s+/);
    $$('.ap-scope').forEach(c => c.checked = sc.includes(c.value));
    hideMsg($('#appMsg'));
    openModal('modalApp');
  }));

  // 保存应用
  $('#saveApp').addEventListener('click', async () => {
    const msg = $('#appMsg');
    const id = $('#ap-id').value;
    const scopes = $$('.ap-scope').filter(c => c.checked).map(c => c.value);
    const payload = {
      name: $('#ap-name').value.trim(),
      description: $('#ap-desc').value.trim(),
      homepage: $('#ap-home').value.trim(),
      icon: $('#ap-icon').value.trim(),
      redirect_uris: $('#ap-uris').value.trim(),
      scopes: scopes.join(' '),
      is_active: $('#ap-active').checked,
    };
    if (!payload.name) return showMsg(msg, '请填写应用名称');
    if (!payload.redirect_uris) return showMsg(msg, '请填写回调地址');
    if (!scopes.length) return showMsg(msg, '请至少选择一项权限');
    const btn = $('#saveApp');
    btn.disabled = true; btn.textContent = '保存中…';
    const { data } = id
      ? await api('/api/admin/apps/' + id, { method: 'POST', body: JSON.stringify(payload) })
      : await api('/api/admin/apps', { method: 'POST', body: JSON.stringify(payload) });
    btn.disabled = false; btn.textContent = '保存应用';
    if (data.ok) {
      if (!id) {
        closeModal('modalApp');
        showCred(data.client_id, data.client_secret);
        setTimeout(() => location.reload(), 200);
      } else {
        showMsg(msg, '已保存', 'ok');
        toast('应用已更新');
        setTimeout(() => location.reload(), 600);
      }
    } else showMsg(msg, data.error || '保存失败');
  });

  // 重置密钥
  $$('[data-app-rotate]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('重置后旧的 client_secret 立即失效，确定继续？')) return;
    const { data } = await api('/api/admin/apps/' + b.dataset.appRotate + '/rotate', { method: 'POST' });
    if (data.ok) showCred(APPS.find(a => String(a.id) === b.dataset.appRotate).client_id, data.client_secret);
    else toast(data.error || '操作失败', 'err');
  }));

  // 删除应用
  $$('[data-app-del]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('删除后该应用的所有授权与令牌一并失效，确定删除？')) return;
    const { data } = await api('/api/admin/apps/' + b.dataset.appDel + '/delete', { method: 'POST' });
    if (data.ok) { b.closest('tr').remove(); toast('已删除'); }
    else toast(data.error || '删除失败', 'err');
  }));

  // 用户：封禁/解封
  $$('[data-user-ban]').forEach(b => b.addEventListener('click', async () => {
    const banned = b.dataset.banned === '1';
    let reason = '';
    if (!banned) reason = prompt('封禁原因（可选）：', '') || '';
    const { data } = await api('/api/admin/users/' + b.dataset.userBan + '/ban', {
      method: 'POST', body: JSON.stringify({ ban: !banned, reason }),
    });
    if (data.ok) { toast(banned ? '已解封' : '已封禁'); setTimeout(() => location.reload(), 500); }
    else toast(data.error || '操作失败', 'err');
  }));

  // 用户：设为/取消管理员
  $$('[data-user-admin]').forEach(b => b.addEventListener('click', async () => {
    const isAdmin = b.dataset.admin === '1';
    if (!confirm((isAdmin ? '取消' : '设为') + '管理员权限？')) return;
    const { data } = await api('/api/admin/users/' + b.dataset.userAdmin + '/admin', {
      method: 'POST', body: JSON.stringify({ is_admin: !isAdmin }),
    });
    if (data.ok) { toast('已更新'); setTimeout(() => location.reload(), 500); }
    else toast(data.error || '操作失败', 'err');
  }));

  // 用户：删除
  $$('[data-user-del]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm('删除后该用户的账号、授权与令牌将无法恢复，确定删除？')) return;
    const { data } = await api('/api/admin/users/' + b.dataset.userDel + '/delete', { method: 'POST' });
    if (data.ok) { b.closest('tr').remove(); toast('用户已删除'); }
    else toast(data.error || '删除失败', 'err');
  }));

  // 用户搜索（前端过滤）
  const search = $('#userSearch'), filter = $('#userFilter');
  const flt = () => {
    const q = search.value.trim().toLowerCase();
    const f = filter.value;
    let n = 0;
    $$('#userTbody tr[data-user]').forEach(tr => {
      const txt = tr.textContent.toLowerCase();
      const banned = txt.includes('已封禁');
      const admin = txt.includes('管理员');
      let show = true;
      if (q && !txt.includes(q)) show = false;
      if (f === 'banned' && !banned) show = false;
      if (f === 'admin' && !admin) show = false;
      tr.style.display = show ? '' : 'none';
      if (show) n++;
    });
    $('#userCount').textContent = '匹配 ' + n + ' 位';
  };
  search.addEventListener('input', flt);
  filter.addEventListener('change', flt);

  // 保存站点设置
  $('#saveSite').addEventListener('click', async () => {
    const msg = $('#siteMsg');
    const payload = {
      site_name: $('#st-name').value.trim(),
      site_desc: $('#st-desc').value.trim(),
      site_icon: $('#st-icon').value.trim(),
      allow_register: $('#st-register').checked,
    };
    const btn = $('#saveSite');
    btn.disabled = true; btn.textContent = '保存中…';
    const { data } = await api('/api/admin/settings', { method: 'POST', body: JSON.stringify(payload) });
    btn.disabled = false; btn.textContent = '保存设置';
    if (data.ok) { showMsg(msg, '设置已保存', 'ok'); toast('设置已保存'); }
    else showMsg(msg, data.error || '保存失败');
  });
})();
</script>
${footer(site)}`;

  return page({ title: '管理后台', site, body: header(user, site, { current: 'admin' }) + body });
}

function fmt(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}