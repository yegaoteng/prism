// 本地冒烟测试：用 node:sqlite 模拟 D1，跑通注册 → 登录 → 授权 → token → userinfo
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(path.join(root, 'schema.sql'), 'utf8'));

function toDb() {
  const prep = (sql) => {
    const stmt = sqlite.prepare(sql);
    const api = {
      bind: (...params) => ({
        first: async () => stmt.get(...params) ?? null,
        all: async () => ({ results: stmt.all(...params) }),
        run: async () => {
          const r = stmt.run(...params);
          return { success: true, meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } };
        },
      }),
      first: async () => stmt.get() ?? null,
      all: async () => ({ results: stmt.all() }),
      run: async () => {
        const r = stmt.run();
        return { success: true, meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } };
      },
    };
    return api;
  };
  return {
    prepare: prep,
    batch: async (stmts) => Promise.all(stmts.map((s) => s.run())),
  };
}

const env = {
  DB: toDb(),
  APP_NAME: 'Auth Login',
  MAIL_FROM: 'sealblue@yenb.cc.cd',
  MAIL_FROM_NAME: 'Auth Login',
  BREVO_API_KEY: 'test',
  PASSWORD_ITERATIONS: '1000', // 测试加速
  ALLOW_ANY_EMAIL: 'false',
  EXTRA_EMAIL_DOMAINS: '',
  ADMIN_EMAILS: 'admin@qq.com',
  SITE_URL: '',
};

let capturedCode = '';
globalThis.fetch = async (url, opts = {}) => {
  if (String(url).includes('api.brevo.com')) {
    const body = JSON.parse(opts.body || '{}');
    const m = String(body.htmlContent || '').match(/letter-spacing:12px;font-weight:700;color:#4f46e5;">(\d{6})</);
    if (m) capturedCode = m[1];
    return new Response(JSON.stringify({ messageId: 'ok' }), { status: 201 });
  }
  throw new Error('unexpected fetch: ' + url);
};

const worker = (await import(path.join(root, 'src/index.js'))).default;

const ORIGIN = 'https://auth.example.com';
let cookieJar = '';

async function call(pathname, { method = 'GET', body, headers = {} } = {}) {
  const req = new Request(ORIGIN + pathname, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      Origin: 'https://my.app',
      'CF-Connecting-IP': '1.2.3.4',
      ...(cookieJar ? { Cookie: cookieJar } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });
  const res = await worker.fetch(req, env, {});
  const sc = res.headers.get('Set-Cookie');
  if (sc) {
    const kv = sc.split(';')[0];
    if (kv.endsWith('=')) cookieJar = '';
    else cookieJar = kv;
  }
  return res;
}

const log = (...a) => console.log(...a);
const assert = (cond, name, extra = '') => {
  if (cond) log(`  ✓ ${name}`);
  else {
    log(`  ✗ ${name} ${extra}`);
    process.exitCode = 1;
  }
};

/* ---------- 1. 首页 ---------- */
log('\n[1] 页面渲染');
let res = await call('/');
assert(res.status === 302 || res.status === 200, 'GET / 返回 200/302', `got ${res.status}`);
res = await call('/login');
let html = await res.text();
assert(res.status === 200 && html.includes('欢迎回来'), 'GET /login 渲染登录页');
assert(res.headers.get('Access-Control-Allow-Origin') === null, '页面无 CORS 头');

/* ---------- 2. 邮箱白名单 ---------- */
log('\n[2] 邮箱校验');
res = await call('/api/register/send-code', { method: 'POST', body: { email: 'a@mailinator.com' } });
let j = await res.json();
assert(!j.ok && j.error.includes('临时邮箱'), '临时邮箱被拒绝', JSON.stringify(j));

res = await call('/api/register/send-code', { method: 'POST', body: { email: 'a@randomdomain.xyz' } });
j = await res.json();
assert(!j.ok, '非白名单域名被拒绝', JSON.stringify(j));

res = await call('/api/register/send-code', { method: 'POST', body: { email: 'admin@qq.com' } });
j = await res.json();
assert(j.ok, '主流邮箱允许', JSON.stringify(j));
assert(capturedCode.length === 6, '成功捕获验证码邮件', capturedCode);

/* ---------- 3. 冷却 ---------- */
log('\n[3] 验证码冷却');
res = await call('/api/register/send-code', { method: 'POST', body: { email: 'admin@qq.com' } });
j = await res.json();
assert(!j.ok && res.status === 429, '60 秒内重发被限流', JSON.stringify(j));
assert(j.cooldown > 0, '返回剩余秒数');

/* ---------- 4. 注册 ---------- */
log('\n[4] 注册流程');
const code = capturedCode;
res = await call('/api/register/verify', { method: 'POST', body: { email: 'admin@qq.com', code: '000000', username: 'seal', display_name: '🐾Seal' } });
j = await res.json();
assert(!j.ok, '错误验证码被拒绝');

res = await call('/api/register/verify', { method: 'POST', body: { email: 'admin@qq.com', code, username: 'seal!', display_name: 'Seal' } });
j = await res.json();
assert(!j.ok && j.error.includes('用户名'), '非法用户名被拒绝', JSON.stringify(j));

res = await call('/api/register/verify', { method: 'POST', body: { email: 'admin@qq.com', code, username: 'seal', display_name: '🐾'.repeat(25) } });
j = await res.json();
assert(!j.ok && j.error.includes('24'), '超长显示名被拒绝', JSON.stringify(j));

res = await call('/api/register/verify', { method: 'POST', body: { email: 'admin@qq.com', code, username: 'seal', display_name: '🐾Seal Blue' } });
j = await res.json();
assert(j.ok && j.ticket, '验证通过并返回 ticket', JSON.stringify(j));
const ticket = j.ticket;

res = await call('/api/register/create', { method: 'POST', body: { ticket, password: 'abc12345' } });
j = await res.json();
assert(!j.ok, '弱密码被拒绝（无大写）', JSON.stringify(j));

res = await call('/api/register/create', { method: 'POST', body: { ticket, password: 'Abc123456' } });
j = await res.json();
assert(j.ok, '注册成功并自动登录', JSON.stringify(j));
assert(cookieJar.startsWith('al_session='), '下发会话 Cookie');
const firstCookie = cookieJar;

res = await call('/api/register/create', { method: 'POST', body: { ticket, password: 'Abc123456' } });
j = await res.json();
assert(!j.ok, 'ticket 不可重复使用', JSON.stringify(j));

/* ---------- 5. 登录状态 ---------- */
log('\n[5] 会话与仪表板');
res = await call('/api/me');
j = await res.json();
assert(j.ok && j.user.email === 'admin@qq.com', '/api/me 返回当前用户', JSON.stringify(j));
assert(j.user.is_admin === 1, '首个用户自动成为管理员');

res = await call('/');
assert(res.status === 302 && res.headers.get('Location') === '/dashboard', '已登录访问 / 跳转仪表板');

res = await call('/dashboard');
html = await res.text();
assert(res.status === 200 && html.includes('🐾Seal Blue'), '仪表板渲染显示名（emoji 正常）');
assert(html.includes('最近 14 天活动'), '仪表板含折线图');
assert(html.includes('linechart'), '折线图 SVG 已渲染');

res = await call('/admin');
html = await res.text();
assert(res.status === 200 && html.includes('管理后台'), '管理员可访问后台');

/* ---------- 6. 登出 / 登录 ---------- */
log('\n[6] 登出与重新登录');
res = await call('/logout');
assert(res.status === 302, '/logout 跳转');
assert(cookieJar === '', 'Cookie 已清除');

res = await call('/api/me');
assert(res.status === 401, '登出后 /api/me 返回 401');

res = await call('/api/login', { method: 'POST', body: { account: 'admin@qq.com', password: 'WrongPass1' } });
j = await res.json();
assert(!j.ok, '错误密码被拒绝');

res = await call('/api/login', { method: 'POST', body: { account: 'SEAL', password: 'Abc123456' } });
j = await res.json();
assert(j.ok, '用户名（大小写不敏感）可登录', JSON.stringify(j));

/* ---------- 7. 管理：创建应用 ---------- */
log('\n[7] 管理后台 API');
res = await call('/api/admin/apps', { method: 'POST', body: { name: '测试应用', redirect_uris: 'https://my.app/callback', scopes: 'profile email', icon: 'https://my.app/icon.png', description: 'demo' } });
j = await res.json();
assert(j.ok && j.client_id && j.client_secret, '创建应用成功', JSON.stringify(j));
const CLIENT_ID = j.client_id;
const CLIENT_SECRET = j.client_secret;
assert(res.headers.get('Access-Control-Allow-Origin') === 'https://my.app', 'API 返回 CORS 头');

res = await call('/api/admin/apps', { method: 'POST', body: { name: 'bad', redirect_uris: 'ftp://x/y' } });
j = await res.json();
assert(!j.ok, '非法回调地址被拒绝');
res = await call('/api/admin/users');
j = await res.json();
assert(j.ok && j.total === 1, '用户列表可用');
assert(j.items[0].last_ip === '1.2.3.4', '记录用户 IP');

/* ---------- 7.1 管理：随时查看密钥 ---------- */
const appList = await (await call('/api/admin/apps')).json();
const APP_ID = appList.items[0].id;

res = await call(`/api/admin/apps/${APP_ID}/secret`);
j = await res.json();
assert(j.ok && j.client_id === CLIENT_ID, '可随时读取 client_id');
assert(j.client_secret === CLIENT_SECRET, '不重置也能看到完整 client_secret');

res = await call('/api/admin/apps/999999/secret');
assert(res.status === 404, '不存在的应用读取密钥返回 404');

/* 后台页面不再直接下发密钥明文 */
res = await call('/admin');
html = await res.text();
assert(res.status === 200 && html.includes('data-app-cred'), '后台提供「凭据」入口');
assert(!html.includes(CLIENT_SECRET), '后台页面 HTML 不含密钥明文');
assert(html.includes('重置密钥'), '保留重置密钥按钮');


/* ---------- 8. OAuth 授权页 ---------- */
log('\n[8] OAuth 授权流程');
res = await call('/oauth/authorize?client_id=nope&redirect_uri=https://my.app/callback');
assert(res.status === 400, '无效 client_id 返回 400');

res = await call(`/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=https://evil.com/cb`);
html = await res.text();
assert(res.status === 400 && html.includes('回调地址未授权'), '白名单外回调被拒绝');

res = await call(`/oauth/authorize?client_id=${CLIENT_ID}&redirect_uri=https://my.app/callback&scope=profile%20email&state=xyz`);
html = await res.text();
assert(res.status === 200 && html.includes('测试应用'), '授权页展示应用名');
assert(html.includes('🐾Seal Blue'), '授权页展示当前账号');
assert(html.includes('确认授权') && html.includes('取消'), '授权页含确认/取消按钮');
assert(html.includes('https://my.app/callback'), '授权页展示回调地址');
assert(!html.includes('你可以随时在仪表板中撤销该授权'), '授权页不含按钮下方那行说明小字');
assert(!html.includes('将可以读取上述信息'), '授权页不含多余提示文案');

res = await call('/oauth/authorize/confirm', { method: 'POST', body: { client_id: CLIENT_ID, redirect_uri: 'https://evil.com/cb', action: 'allow' } });
j = await res.json();
assert(!j.ok, '确认接口同样校验回调白名单');

res = await call('/oauth/authorize/confirm', { method: 'POST', body: { client_id: CLIENT_ID, redirect_uri: 'https://my.app/callback', scope: 'profile email', state: 'xyz', action: 'allow' } });
j = await res.json();
assert(j.ok && j.redirect.includes('code=') && j.redirect.includes('state=xyz'), '授权成功返回 code + state', JSON.stringify(j));
const authCode = new URL(j.redirect).searchParams.get('code');

/* ---------- 9. 拒绝授权 ---------- */
res = await call('/oauth/authorize/confirm', { method: 'POST', body: { client_id: CLIENT_ID, redirect_uri: 'https://my.app/callback', action: 'deny' } });
j = await res.json();
assert(j.ok && j.redirect.includes('error=access_denied'), '取消授权返回 access_denied', JSON.stringify(j));

/* ---------- 10. 换 token ---------- */
log('\n[9] token 与 userinfo');
res = await call('/oauth/token', { method: 'POST', body: { grant_type: 'authorization_code', code: authCode, client_secret: 'wrong', client_id: CLIENT_ID } });
j = await res.json();
assert(res.status === 401 && j.error === 'invalid_client', '错误 secret 被拒绝');

const form = new URLSearchParams({ grant_type: 'authorization_code', code: authCode, client_id: CLIENT_ID, client_secret: CLIENT_SECRET });
const tokenReq = new Request(ORIGIN + '/oauth/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form.toString() });
res = await worker.fetch(tokenReq, env, {});
j = await res.json();
assert(j.access_token && j.token_type === 'Bearer', '表单提交换到 access_token', JSON.stringify(j));
const ACCESS = j.access_token;

res = await call('/oauth/token', { method: 'POST', body: { grant_type: 'authorization_code', code: authCode, client_id: CLIENT_ID, client_secret: CLIENT_SECRET } });
j = await res.json();
assert(j.error === 'invalid_grant', '授权码不可重复使用');

res = await call('/oauth/userinfo', { headers: { Authorization: 'Bearer ' + ACCESS } });
j = await res.json();
assert(j.email === 'admin@qq.com' && j.name === '🐾Seal Blue', 'userinfo 返回邮箱与显示名', JSON.stringify(j));
assert(j.username === 'seal', 'userinfo 返回用户名');

res = await call('/oauth/userinfo', { headers: { Authorization: 'Bearer wrong' } });
assert(res.status === 401, '无效 token 返回 401');

/* ---------- 11. 仪表板授权列表 ---------- */
log('\n[10] 授权管理');
res = await call('/dashboard');
html = await res.text();
assert(html.includes('测试应用'), '仪表板显示已授权应用');
assert(html.includes('撤销'), '仪表板有撤销按钮');

res = await call('/api/authorizations');
j = await res.json();
assert(j.ok && j.items.length === 1, '授权列表接口可用');
const authId = j.items[0].id;

res = await call(`/api/authorizations/${authId}/revoke`, { method: 'POST' });
j = await res.json();
assert(j.ok, '撤销授权成功');

res = await call('/oauth/userinfo', { headers: { Authorization: 'Bearer ' + ACCESS } });
assert(res.status === 401, '撤销后 token 立即失效');

/* ---------- 12. 封禁 ---------- */
log('\n[11] 管理员操作');
res = await call('/api/admin/users/1/ban', { method: 'POST', body: { ban: true, reason: '测试' } });
j = await res.json();
assert(!j.ok && j.error.includes('自己'), '不能封禁自己');

// 新建第二个用户用于测试封禁
capturedCode = '';
res = await call('/api/register/send-code', { method: 'POST', body: { email: 'bob@163.com' } });
j = await res.json();
assert(j.ok, '第二个用户发码成功', JSON.stringify(j));
res = await call('/api/register/verify', { method: 'POST', body: { email: 'bob@163.com', code: capturedCode, username: 'bob', display_name: 'Bob' } });
j = await res.json();
const bobTicket = j.ticket;
const adminCookie = cookieJar;
res = await call('/api/register/create', { method: 'POST', body: { ticket: bobTicket, password: 'Bob123456' } });
j = await res.json();
assert(j.ok, '第二个用户注册成功');
assert(cookieJar !== adminCookie, 'bob 拥有独立会话');

res = await call('/api/login', { method: 'POST', body: { account: 'admin@qq.com', password: 'Abc123456' } });
await res.json();

res = await call('/api/admin/users/2/ban', { method: 'POST', body: { ban: true, reason: '违规' } });
j = await res.json();
assert(j.ok && j.is_banned === 1, '封禁用户成功', JSON.stringify(j));

res = await call('/api/login', { method: 'POST', body: { account: 'bob@163.com', password: 'Bob123456' } });
j = await res.json();
assert(!j.ok && j.error.includes('封禁'), '被封禁用户无法登录', JSON.stringify(j));

res = await call('/api/admin/users/2/admin', { method: 'POST', body: { is_admin: true } });
j = await res.json();
assert(j.ok && j.is_admin === 1, '设为管理员成功');

res = await call('/api/admin/users/2/delete', { method: 'POST' });
j = await res.json();
assert(j.ok, '删除用户成功');

res = await call('/api/admin/users');
j = await res.json();
assert(j.total === 1, '删除后仅剩 1 个用户');

/* ---------- 13. 站点设置 ---------- */
log('\n[12] 站点设置');
res = await call('/api/admin/settings', { method: 'POST', body: { site_name: '彩虹账号', site_desc: '演示' } });
j = await res.json();
assert(j.ok && j.settings.site_name === '彩虹账号', '更新站点设置成功');

res = await call('/dashboard');
html = await res.text();
assert(html.includes('彩虹账号'), '站点名称同步到页面');

res = await call('/api/admin/settings', { method: 'POST', body: { allow_register: false } });
await res.json();
res = await call('/api/register/send-code', { method: 'POST', body: { email: 'carol@outlook.com' } });
j = await res.json();
assert(!j.ok && j.error.includes('关闭注册'), '关闭注册后拒绝新注册', JSON.stringify(j));

/* ---------- 14. 统计 ---------- */
log('\n[13] 统计接口');
res = await call('/api/admin/stats');
j = await res.json();
assert(j.ok && j.days.length === 14, '返回 14 天统计');
assert(j.totals.users >= 1 && j.totals.logins >= 1, '统计总数包含事件', JSON.stringify(j.totals));

/* ---------- 15. CORS 预检 ---------- */
log('\n[14] 跨域预检');
const pre = await worker.fetch(new Request(ORIGIN + '/oauth/token', { method: 'OPTIONS', headers: { Origin: 'https://my.app' } }), env, {});
assert(pre.status === 204 && pre.headers.get('Access-Control-Allow-Origin') === 'https://my.app', 'OPTIONS 预检通过');

/* ---------- 16. 改密码 ---------- */
log('\n[15] 修改密码 / 修改资料');
res = await call('/api/password', { method: 'POST', body: { current: 'Abc123456', password: 'NewPass987' } });
j = await res.json();
assert(j.ok, '修改密码成功', JSON.stringify(j));

res = await call('/api/login', { method: 'POST', body: { account: 'admin@qq.com', password: 'Abc123456' } });
j = await res.json();
assert(!j.ok, '旧密码失效');

res = await call('/api/login', { method: 'POST', body: { account: 'admin@qq.com', password: 'NewPass987' } });
j = await res.json();
assert(j.ok, '新密码可登录');

res = await call('/api/profile', { method: 'POST', body: { display_name: '🐾彩虹', avatar: 'https://cdn.example.com/a.png' } });
j = await res.json();
assert(j.ok, '修改资料成功');

res = await call('/api/profile', { method: 'POST', body: { display_name: 'x', avatar: 'javascript:alert(1)' } });
j = await res.json();
assert(!j.ok, '非法头像地址被拒绝');

/* ---------- 17. 修改邮箱 ---------- */
log('\n[16] 修改邮箱');
capturedCode = '';
res = await call('/api/email/send-code', { method: 'POST', body: { email: 'newbox@gmail.com' } });
j = await res.json();
assert(j.ok, '新邮箱发码成功', JSON.stringify(j));
res = await call('/api/email/change', { method: 'POST', body: { email: 'newbox@gmail.com', code: capturedCode } });
j = await res.json();
assert(j.ok && j.email === 'newbox@gmail.com', '邮箱更换成功', JSON.stringify(j));

res = await call('/api/me');
j = await res.json();
assert(j.user.email === 'newbox@gmail.com', '/api/me 反映新邮箱');

/* ---------- 18. 验证码登录 ---------- */
log('\n[17] 验证码登录');
await call('/api/logout', { method: 'POST' });
res = await call('/api/me');
assert(res.status === 401, '登出后会话失效');

capturedCode = '';
res = await call('/api/login/send-code', { method: 'POST', body: { email: 'newbox@gmail.com' } });
j = await res.json();
assert(j.ok, '登录验证码发送成功', JSON.stringify(j));
assert(capturedCode.length === 6, '捕获登录验证码邮件', capturedCode);

res = await call('/api/login/code', { method: 'POST', body: { email: 'newbox@gmail.com', code: '000000' } });
j = await res.json();
assert(!j.ok, '错误验证码无法登录', JSON.stringify(j));

res = await call('/api/login/send-code', { method: 'POST', body: { email: 'nobody@gmail.com' } });
j = await res.json();
assert(!j.ok && j.error.includes('未注册'), '未注册邮箱拒绝发码', JSON.stringify(j));

res = await call('/api/login/code', { method: 'POST', body: { email: 'newbox@gmail.com', code: capturedCode } });
j = await res.json();
assert(j.ok, '正确验证码登录成功', JSON.stringify(j));
assert((res.headers.get('Set-Cookie') || '').includes('al_session'), '验证码登录下发会话');

res = await call('/api/me');
j = await res.json();
assert(j.ok && j.user.email === 'newbox@gmail.com', '验证码登录后会话有效');

res = await call('/api/login/code', { method: 'POST', body: { email: 'newbox@gmail.com', code: capturedCode } });
j = await res.json();
assert(!j.ok, '验证码不可重复使用', JSON.stringify(j));

/* ---------- 19. 页面文案检查 ---------- */
log('\n[18] 页面文案');
await call('/api/logout', { method: 'POST' });
res = await call('/');
html = await res.text();
assert(!html.includes('Cloudflare'), '首页不含 Cloudflare 字样');
assert(!html.includes('Powered by'), '页脚不含 Powered by');
assert(!html.includes('四条命令'), '首页不含接入教程介绍');
assert(html.includes('pbarStart') && html.includes('#__pbar'), '页面注入彩色进度条');

res = await call('/login');
html = await res.text();
assert(html.includes('验证码登录'), '登录页有验证码登录入口');
assert(!html.includes('还没有账号'), '登录页移除「还没有账号」提示');

res = await call('/login?tab=code');
html = await res.text();
assert(/class="step on" id="step-code"/.test(html), 'tab=code 默认展开验证码登录');
assert(!html.includes('Cloudflare'), '登录页不含 Cloudflare');

res = await call('/dashboard');
html = await res.text();
assert(!html.includes('Cloudflare'), '仪表板不含 Cloudflare 字样');

log('\n完成。');
if (process.exitCode) log('\n有测试失败 ❌');
else log('\n全部通过 ✅');