import { escapeHtml } from '../lib/http.js';
import { page, header, footer } from '../ui/layout.js';

const AUTH_CSS = `
<style>
.auth-shell{min-height:calc(100vh - 62px);display:grid;place-items:center;padding:44px 20px 60px}
.auth-card{width:100%;max-width:452px;animation:fadeUp .5s ease}
.auth-head{text-align:center;margin-bottom:22px}
.auth-head h1{margin:0 0 8px;font-size:25px;letter-spacing:-.02em;font-weight:800}
.auth-head p{margin:0;color:var(--muted);font-size:13.5px}
.tabs{display:flex;gap:4px;padding:4px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid var(--border);margin-bottom:22px}
.tabs button{
  flex:1;appearance:none;border:0;background:transparent;color:var(--muted);font:inherit;font-size:13.5px;font-weight:650;
  padding:10px;border-radius:10px;cursor:pointer;transition:.18s
}
.tabs button.on{background:rgba(255,255,255,.1);color:var(--text);box-shadow:0 6px 18px -10px rgba(0,0,0,.9)}
.step{display:none}
.step.on{display:block;animation:pop .28s ease}
.stepper{display:flex;align-items:center;gap:8px;margin-bottom:20px;font-size:12px;color:var(--muted-2)}
.stepper .dot{width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:750;
  background:rgba(255,255,255,.07);border:1px solid var(--border);color:var(--muted)}
.stepper .dot.on{background:var(--grad-btn);color:#07070d;border-color:transparent}
.stepper .bar{flex:1;height:1px;background:var(--border)}
.pw-meter{height:4px;border-radius:99px;background:rgba(255,255,255,.08);margin-top:8px;overflow:hidden}
.pw-meter i{display:block;height:100%;width:0;border-radius:99px;transition:.3s;background:var(--red)}
.pw-rules{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}
.pw-rules span{font-size:11.5px;padding:2px 8px;border-radius:99px;background:rgba(255,255,255,.055);border:1px solid var(--border);color:var(--muted-2);transition:.2s}
.pw-rules span.ok{background:rgba(52,211,153,.14);border-color:rgba(52,211,153,.35);color:#86efac}
.code-row{display:flex;gap:8px}
.code-row .input{flex:1;letter-spacing:.35em;font-family:"SF Mono",ui-monospace,monospace;font-weight:700}
.code-row .btn{white-space:nowrap;min-width:118px}
.divider{display:flex;align-items:center;gap:12px;color:var(--muted-2);font-size:12px;margin:18px 0}
.divider::before,.divider::after{content:"";flex:1;height:1px;background:var(--border)}
.foot-note{text-align:center;font-size:12.5px;color:var(--muted-2);margin-top:18px;line-height:1.8}
.auth-shell{padding:32px 16px 52px}
@media(max-width:680px){
  .auth-shell{padding:26px 14px 44px}
  .auth-card{max-width:100%}
  .auth-head{margin-bottom:16px}
  .auth-head h1{font-size:22px}
  .tabs{margin-bottom:18px;gap:3px;padding:3px}
  .tabs button{padding:9px 4px;font-size:12.5px;white-space:nowrap}
  .code-row{gap:6px}
  .code-row .btn{min-width:0;padding:11px 12px;font-size:12.5px}
  .code-row .input{letter-spacing:.28em;font-size:15px}
}
</style>`;

export function loginPage({ user, site, tab = 'login', notice = '' }) {
  const body = `
${AUTH_CSS}
<div class="auth-shell">
  <div class="auth-card">
    <div class="auth-head">
      <h1>${tab === 'register' ? '创建你的账号' : '欢迎回来'}</h1>
      <p>一个账号，通行所有项目</p>
    </div>

    ${notice ? `<div class="msg show info">${escapeHtml(notice)}</div>` : ''}

    <div class="card card-pad">
      <div class="tabs">
        <button type="button" data-tab="login" class="${tab === 'login' ? 'on' : ''}">密码登录</button>
        <button type="button" data-tab="code" class="${tab === 'code' ? 'on' : ''}">验证码登录</button>
        <button type="button" data-tab="register" class="${tab === 'register' ? 'on' : ''}">注册</button>
      </div>

      <div class="msg" id="msg"></div>

      <!-- ================= 密码登录 ================= -->
      <div class="step ${tab === 'login' ? 'on' : ''}" id="step-login">
        <form id="loginForm" autocomplete="on">
          <div class="field">
            <label for="li-account">邮箱或用户名</label>
            <input class="input" id="li-account" name="account" placeholder="you@gmail.com" autocomplete="username" required>
          </div>
          <div class="field">
            <label for="li-password">密码</label>
            <input class="input" id="li-password" name="password" type="password" placeholder="请输入密码" autocomplete="current-password" required>
          </div>
          <button class="btn btn-primary btn-block" type="submit" id="loginBtn" style="margin-top:6px">登录</button>
        </form>
      </div>

      <!-- ================= 验证码登录 ================= -->
      <div class="step ${tab === 'code' ? 'on' : ''}" id="step-code">
        <form id="codeLoginForm">
          <div class="field">
            <label for="cl-email">邮箱</label>
            <input class="input" id="cl-email" name="email" type="email" placeholder="you@gmail.com" autocomplete="email" required>
            <div class="hint">仅支持已注册的邮箱，验证码 10 分钟内有效</div>
          </div>
          <div class="field">
            <label for="cl-code">邮箱验证码</label>
            <div class="code-row">
              <input class="input" id="cl-code" name="code" inputmode="numeric" maxlength="6" placeholder="6 位数字" autocomplete="one-time-code" required>
              <button class="btn btn-ghost" type="button" id="clSendBtn">发送验证码</button>
            </div>
          </div>
          <button class="btn btn-primary btn-block" type="submit" id="codeLoginBtn" style="margin-top:6px">登录</button>
        </form>
      </div>

      <!-- ================= 注册 ================= -->
      <div class="step ${tab === 'register' ? 'on' : ''}" id="step-register">
        <div class="stepper">
          <span class="dot on" id="sd1">1</span><span class="bar"></span>
          <span class="dot" id="sd2">2</span>
          <span style="font-size:11.5px" id="stepLabel">验证邮箱</span>
        </div>

        <!-- 第一步 -->
        <form id="regForm">
          <div class="field">
            <label for="rg-email">邮箱</label>
            <input class="input" id="rg-email" name="email" type="email" placeholder="you@gmail.com" autocomplete="email" required>
            <div class="hint">仅支持 Gmail / Outlook / QQ / 163 等主流邮箱，临时邮箱不可用</div>
          </div>
          <div class="field">
            <label for="rg-code">邮箱验证码</label>
            <div class="code-row">
              <input class="input" id="rg-code" name="code" inputmode="numeric" maxlength="6" placeholder="6 位数字" autocomplete="one-time-code" required>
              <button class="btn btn-ghost" type="button" id="sendCodeBtn">发送验证码</button>
            </div>
          </div>
          <div class="field">
            <label for="rg-username">用户名</label>
            <input class="input" id="rg-username" name="username" placeholder="seal_blue" autocomplete="off" required>
            <div class="hint">唯一，仅英文字母 / 数字 / 下划线，3-20 位</div>
          </div>
          <div class="field">
            <label for="rg-display">显示名</label>
            <input class="input" id="rg-display" name="display_name" placeholder="🐾Seal Blue" required>
            <div class="hint">可含 emoji，最多 24 个字符 · <span id="dnCount">0/24</span></div>
          </div>
          <button class="btn btn-primary btn-block" type="submit" id="verifyBtn" style="margin-top:6px">验证并继续</button>
        </form>

        <!-- 第二步 -->
        <form id="pwForm" style="display:none">
          <div class="field">
            <label for="rg-password">设置密码</label>
            <input class="input" id="rg-password" name="password" type="password" placeholder="至少 9 位，含大小写与数字" autocomplete="new-password" required>
            <div class="pw-meter"><i id="pwBar"></i></div>
            <div class="pw-rules">
              <span data-rule="len">9-63 位</span>
              <span data-rule="upper">大写字母</span>
              <span data-rule="lower">小写字母</span>
              <span data-rule="digit">数字</span>
            </div>
          </div>
          <div class="field">
            <label for="rg-password2">确认密码</label>
            <input class="input" id="rg-password2" type="password" placeholder="再次输入密码" autocomplete="new-password" required>
          </div>
          <div style="display:flex;gap:10px;margin-top:6px">
            <button class="btn btn-ghost" type="button" id="backBtn">返回</button>
            <button class="btn btn-primary" type="submit" id="createBtn" style="flex:1">创建账号</button>
          </div>
        </form>

        <div class="foot-note">注册即表示你同意本站的使用条款与隐私政策</div>
      </div>
    </div>

    <div style="text-align:center;margin-top:20px">
      <a href="/" style="font-size:12.5px;color:var(--muted-2)">← 返回首页</a>
    </div>
  </div>
</div>

<script>
(() => {
  const msg = $('#msg');
  let ticket = '';
  const next = new URLSearchParams(location.search).get('next') || '';

  // ---------- 切换 tab ----------
  const setTab = (t) => {
    $$('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
    $('#step-login').classList.toggle('on', t === 'login');
    $('#step-code').classList.toggle('on', t === 'code');
    $('#step-register').classList.toggle('on', t === 'register');
    $('.auth-head h1').textContent = t === 'register' ? '创建你的账号' : '欢迎回来';
    $('.auth-head p').textContent = t === 'register' ? '一个账号，通行所有项目' : '一个账号，通行所有项目';
    hideMsg(msg);
    const q = t === 'login' ? '' : '?tab=' + t;
    history.replaceState(null, '', '/login' + q + (next ? (q ? '&' : '?') + 'next=' + encodeURIComponent(next) : ''));
  };
  $$('.tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $$('[data-goto]').forEach(a => a.addEventListener('click', (e) => { e.preventDefault(); setTab(a.dataset.goto); }));

  // ---------- 登录 ----------
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMsg(msg);
    const btn = $('#loginBtn');
    const account = $('#li-account').value.trim();
    const password = $('#li-password').value;
    if (!account || !password) return showMsg(msg, '请填写账号与密码');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> 登录中';
    const { data } = await api('/api/login', { method: 'POST', body: JSON.stringify({ account, password, next }) });
    btn.disabled = false; btn.textContent = '登录';
    if (data.ok) {
      showMsg(msg, '登录成功，正在进入…', 'ok');
      go(data.redirect || '/dashboard');
    } else {
      showMsg(msg, data.error || '登录失败');
    }
  });

  // ---------- 验证码登录 ----------
  let clCd = 0, clTimer = null;
  const clSend = $('#clSendBtn');
  const clStartCd = (sec) => {
    clCd = sec;
    clSend.disabled = true;
    clSend.textContent = clCd + 's 后重发';
    clearInterval(clTimer);
    clTimer = setInterval(() => {
      clCd--;
      if (clCd <= 0) { clearInterval(clTimer); clSend.disabled = false; clSend.textContent = '重新发送'; }
      else clSend.textContent = clCd + 's 后重发';
    }, 1000);
  };

  clSend.addEventListener('click', async () => {
    hideMsg(msg);
    const email = $('#cl-email').value.trim();
    if (!email) return showMsg(msg, '请先填写邮箱');
    clSend.disabled = true;
    clSend.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span>';
    const { data } = await api('/api/login/send-code', { method: 'POST', body: JSON.stringify({ email }) });
    if (data.ok) {
      showMsg(msg, '验证码已发送至 ' + email + '，请查收（含垃圾箱）', 'ok');
      clStartCd(data.cooldown || 60);
    } else {
      clSend.disabled = false;
      clSend.textContent = '发送验证码';
      showMsg(msg, data.error || '发送失败');
      if (data.cooldown) clStartCd(data.cooldown);
    }
  });

  $('#codeLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMsg(msg);
    const email = $('#cl-email').value.trim();
    const code = $('#cl-code').value.trim();
    if (!email || !code) return showMsg(msg, '请填写邮箱与验证码');
    const btn = $('#codeLoginBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> 登录中';
    const { data } = await api('/api/login/code', { method: 'POST', body: JSON.stringify({ email, code, next }) });
    btn.disabled = false; btn.textContent = '登录';
    if (data.ok) {
      showMsg(msg, '登录成功，正在进入…', 'ok');
      go(data.redirect || '/dashboard');
    } else {
      showMsg(msg, data.error || '登录失败');
    }
  });

  // ---------- 发送验证码 ----------
  let cooldown = 0, timer = null;
  const sendBtn = $('#sendCodeBtn');
  const startCooldown = (sec) => {
    cooldown = sec;
    sendBtn.disabled = true;
    sendBtn.textContent = cooldown + 's 后重发';
    clearInterval(timer);
    timer = setInterval(() => {
      cooldown--;
      if (cooldown <= 0) { clearInterval(timer); sendBtn.disabled = false; sendBtn.textContent = '重新发送'; }
      else sendBtn.textContent = cooldown + 's 后重发';
    }, 1000);
  };

  sendBtn.addEventListener('click', async () => {
    hideMsg(msg);
    const email = $('#rg-email').value.trim();
    if (!email) return showMsg(msg, '请先填写邮箱');
    sendBtn.disabled = true;
    sendBtn.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.3);border-top-color:#fff"></span>';
    const { data } = await api('/api/register/send-code', { method: 'POST', body: JSON.stringify({ email }) });
    if (data.ok) {
      showMsg(msg, '验证码已发送至 ' + email + '，请查收（含垃圾箱）', 'ok');
      startCooldown(data.cooldown || 60);
    } else {
      sendBtn.disabled = false;
      sendBtn.textContent = '发送验证码';
      showMsg(msg, data.error || '发送失败');
      if (data.cooldown) startCooldown(data.cooldown);
    }
  });

  // ---------- 显示名计数 ----------
  const dn = $('#rg-display'), dnCount = $('#dnCount');
  const countChars = (s) => Array.from(s).length;
  const syncCount = () => {
    const n = countChars(dn.value);
    dnCount.textContent = n + '/24';
    dnCount.style.color = n > 24 ? 'var(--red)' : 'inherit';
  };
  dn.addEventListener('input', syncCount);
  syncCount();

  // ---------- 第一步：验证 ----------
  $('#regForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMsg(msg);
    const payload = {
      email: $('#rg-email').value.trim(),
      code: $('#rg-code').value.trim(),
      username: $('#rg-username').value.trim(),
      display_name: dn.value.trim(),
    };
    if (countChars(payload.display_name) > 24) return showMsg(msg, '显示名不能超过 24 个字符');
    const btn = $('#verifyBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> 验证中';
    const { data } = await api('/api/register/verify', { method: 'POST', body: JSON.stringify(payload) });
    btn.disabled = false; btn.textContent = '验证并继续';
    if (data.ok) {
      ticket = data.ticket;
      $('#regForm').style.display = 'none';
      $('#pwForm').style.display = 'block';
      $('#sd1').classList.remove('on');
      $('#sd2').classList.add('on');
      $('#stepLabel').textContent = '设置密码';
      setTimeout(() => $('#rg-password').focus(), 120);
      showMsg(msg, '邮箱验证成功，请设置你的密码', 'ok');
    } else {
      showMsg(msg, data.error || '验证失败');
    }
  });

  $('#backBtn').addEventListener('click', () => {
    ticket = '';
    $('#pwForm').style.display = 'none';
    $('#regForm').style.display = 'block';
    $('#sd1').classList.add('on');
    $('#sd2').classList.remove('on');
    $('#stepLabel').textContent = '验证邮箱';
    hideMsg(msg);
  });

  // ---------- 密码强度 ----------
  const pw = $('#rg-password'), pw2 = $('#rg-password2'), pwBar = $('#pwBar');
  const rules = {
    len: (v) => v.length > 8 && v.length < 64,
    upper: (v) => /[A-Z]/.test(v),
    lower: (v) => /[a-z]/.test(v),
    digit: (v) => /[0-9]/.test(v),
  };
  pw.addEventListener('input', () => {
    const v = pw.value;
    let ok = 0;
    Object.entries(rules).forEach(([k, fn]) => {
      const good = fn(v);
      if (good) ok++;
      $('[data-rule="' + k + '"]').classList.toggle('ok', good);
    });
    const pct = (ok / 4) * 100;
    pwBar.style.width = pct + '%';
    pwBar.style.background = ok <= 2 ? 'var(--red)' : ok === 3 ? 'var(--amber)' : 'linear-gradient(90deg,#34d399,#22d3ee)';
  });

  // ---------- 第二步：创建账号 ----------
  $('#pwForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMsg(msg);
    if (!ticket) return showMsg(msg, '验证已失效，请返回重新验证');
    const p1 = pw.value, p2 = pw2.value;
    if (p1 !== p2) return showMsg(msg, '两次输入的密码不一致');
    if (!rules.len(p1)) return showMsg(msg, '密码长度必须大于 8 位且小于 64 位');
    if (!rules.upper(p1) || !rules.lower(p1) || !rules.digit(p1))
      return showMsg(msg, '密码需包含大写字母、小写字母和数字');
    const btn = $('#createBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> 创建中';
    const { data } = await api('/api/register/create', { method: 'POST', body: JSON.stringify({ ticket, password: p1, redirect: next }) });
    btn.disabled = false; btn.textContent = '创建账号';
    if (data.ok) {
      showMsg(msg, '注册成功，正在进入仪表板…', 'ok');
      setTimeout(() => go(data.redirect || '/dashboard', 60), 400);
    } else {
      showMsg(msg, data.error || '注册失败');
    }
  });
})();
</script>
${footer(site)}`;

  return page({
    title: tab === 'register' ? '注册' : '登录',
    site,
    body: header(user, site, { current: 'login' }) + body,
  });
}