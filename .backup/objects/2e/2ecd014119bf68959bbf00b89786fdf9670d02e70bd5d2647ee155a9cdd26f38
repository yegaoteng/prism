import { json, readJson, clientIp, getCookie } from '../lib/http.js';
import { one, all, run, getSetting, logEvent } from '../lib/db.js';
import { sha256Hex, hashPassword, verifyPassword, numericCode, randomHex, timingSafeEqual } from '../lib/crypto.js';
import { checkEmailAllowed, validateUsername, validateDisplayName, validatePassword, normalizeEmail, avatarFallback } from '../lib/validate.js';
import { sendCodeMail } from '../lib/mail.js';
import { createSession, sessionCookie, destroySessionCookie, isSecureRequest, currentUser, revokeAllSessions, touchLogin, SESSION_COOKIE } from '../lib/session.js';

const CODE_TTL = 10 * 60 * 1000;     // 验证码 10 分钟
const CODE_COOLDOWN = 60 * 1000;     // 重发冷却 60 秒
const CODE_MAX_PER_HOUR = 8;
const TICKET_TTL = 20 * 60 * 1000;   // 验证票据 20 分钟

const ERR = (msg, code = 400, extra = {}) => json({ ok: false, error: msg, ...extra }, code);

/* ---------------- 发送验证码 ---------------- */
export async function apiSendCode(request, env, { purpose = 'register', email: emailOverride = null } = {}) {
  const db = env.DB;
  const body = await readJson(request);
  const email = normalizeEmail(emailOverride != null ? emailOverride : body.email);
  if (!email) return ERR('请填写邮箱');

  const allow = checkEmailAllowed(email, env);
  if (!allow.ok) return ERR(allow.reason);

  const allowRegister = await getSetting(db, 'allow_register', '1');
  if (purpose === 'register' && allowRegister !== '1') {
    return ERR('站点已关闭注册，请联系管理员');
  }

  // 已注册检查
  const existing = await one(db, 'SELECT * FROM users WHERE email = ?', email);
  if (purpose === 'register' && existing) return ERR('该邮箱已注册，请直接登录');
  if (purpose === 'login' && !existing) return ERR('该邮箱尚未注册');
  if (purpose === 'login' && Number(existing.is_banned) === 1) {
    return ERR(`该账号已被封禁${existing.ban_reason ? '：' + existing.ban_reason : ''}`, 403);
  }
  if (purpose === 'change_email' && existing) return ERR('该邮箱已被其他账号使用');

  const now = Date.now();

  // 冷却检查
  const last = await one(
    db,
    'SELECT created_at FROM email_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    email,
    purpose
  );
  if (last && now - Number(last.created_at) < CODE_COOLDOWN) {
    const wait = Math.ceil((CODE_COOLDOWN - (now - Number(last.created_at))) / 1000);
    return ERR(`请求过于频繁，请 ${wait} 秒后再试`, 429, { cooldown: wait });
  }

  // 每小时上限
  const cnt = await one(
    db,
    'SELECT COUNT(*) AS n FROM email_codes WHERE email = ? AND created_at > ?',
    email,
    now - 60 * 60 * 1000
  );
  if (cnt && Number(cnt.n) >= CODE_MAX_PER_HOUR) {
    return ERR('该邮箱今日请求次数过多，请稍后再试', 429);
  }

  const code = numericCode(6);
  const codeHash = await sha256Hex(code + '|' + email + '|al');

  const siteName = await getSetting(db, 'site_name', env.APP_NAME || 'Auth Login');
  const sent = await sendCodeMail(env, { to: email, code, purpose, siteName });
  if (!sent.ok) return ERR(sent.reason || '邮件发送失败', 500);

  // 清理旧验证码 + 写入新验证码
  await run(db, 'DELETE FROM email_codes WHERE email = ? AND purpose = ?', email, purpose);
  await run(
    db,
    'INSERT INTO email_codes(email, code_hash, purpose, attempts, created_at, expires_at) VALUES(?,?,?,0,?,?)',
    email,
    codeHash,
    purpose,
    now,
    now + CODE_TTL
  );

  return json({ ok: true, cooldown: CODE_COOLDOWN / 1000 });
}

/* ---------------- 注册第一步：校验验证码 ---------------- */
export async function apiRegisterVerify(request, env) {
  const db = env.DB;
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code || '').trim();
  const username = String(body.username || '').trim();
  const displayName = String(body.display_name || '').trim();

  if (!email || !code) return ERR('请填写邮箱与验证码');

  const reg = await checkEmailAllowed(email, env);
  if (!reg.ok) return ERR(reg.reason);

  const uCheck = validateUsername(username);
  if (!uCheck.ok) return ERR(uCheck.reason);
  const dCheck = validateDisplayName(displayName);
  if (!dCheck.ok) return ERR(dCheck.reason);

  // 注：用户名唯一性在创建时再校验一次（防止占位）

  const row = await one(
    db,
    'SELECT * FROM email_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    email,
    'register'
  );
  if (!row) return ERR('请先获取验证码');
  if (Number(row.expires_at) < Date.now()) return ERR('验证码已过期，请重新获取');
  if (Number(row.attempts) >= 6) return ERR('尝试次数过多，请重新获取验证码');

  const expect = await sha256Hex(code + '|' + email + '|al');
  if (!timingSafeEqual(expect, row.code_hash)) {
    await run(db, 'UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?', row.id);
    return ERR('验证码不正确');
  }

  // 消费验证码并签发票据
  await run(db, 'DELETE FROM email_codes WHERE id = ?', row.id);
  const ticket = randomHex(24);
  await run(
    db,
    'INSERT INTO verify_tickets(id, email, purpose, meta, created_at, expires_at, used) VALUES(?,?,?,?,?,?,0)',
    ticket,
    email,
    'register',
    JSON.stringify({ username, displayName }),
    Date.now(),
    Date.now() + TICKET_TTL
  );

  return json({ ok: true, ticket });
}

/* ---------------- 注册第二步：设置密码并创建 ---------------- */
export async function apiRegisterCreate(request, env) {
  const db = env.DB;
  const body = await readJson(request);
  const ticket = String(body.ticket || '').trim();
  const password = String(body.password || '');

  if (!ticket) return ERR('验证已失效，请重新验证');

  const pwCheck = validatePassword(password);
  if (!pwCheck.ok) return ERR(pwCheck.reason);

  const t = await one(db, 'SELECT * FROM verify_tickets WHERE id = ?', ticket);
  if (!t) return ERR('验证已失效，请重新验证');
  if (Number(t.used) === 1) return ERR('该验证已使用，请重新获取验证码');
  if (Number(t.expires_at) < Date.now()) return ERR('验证已过期，请重新获取验证码');

  let meta = {};
  try {
    meta = JSON.parse(String(t.meta || '{}'));
  } catch {
    return ERR('验证数据异常，请重新注册');
  }

  const email = t.email;
  const username = String(meta.username || '').trim();
  const displayName = String(meta.displayName || '').trim();

  if (!username || !displayName) return ERR('用户信息缺失，请重新注册');

  const dupEmail = await one(db, 'SELECT id FROM users WHERE email = ?', email);
  if (dupEmail) return ERR('该邮箱已注册');
  const dupName = await one(db, 'SELECT id FROM users WHERE LOWER(username) = LOWER(?)', username);
  if (dupName) return ERR('用户名已被占用，请换一个');

  const iterations = parseInt(env.PASSWORD_ITERATIONS || '100000', 10) || 100000;
  const pwHash = await hashPassword(password, iterations);
  const now = Date.now();
  const ip = clientIp(request);

  // 管理员自动判定
  const adminEmails = String(env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const isFirst = !(await one(db, 'SELECT id FROM users LIMIT 1'));
  const isAdmin = adminEmails.includes(email) || isFirst ? 1 : 0;

  let userId;
  try {
    const res = await run(
      db,
      `INSERT INTO users(username, display_name, email, password_hash, avatar, is_admin, is_banned, created_at, updated_at, last_login_at, last_ip)
       VALUES(?,?,?,?,?,?,0,?,?,?,?)`,
      username,
      displayName,
      email,
      pwHash,
      '',
      isAdmin,
      now,
      now,
      now,
      ip
    );
    userId = res.meta && res.meta.last_row_id;
  } catch (e) {
    return ERR('创建失败，用户名或邮箱可能已被占用');
  }
  if (!userId) {
    const u = await one(db, 'SELECT id FROM users WHERE email = ?', email);
    userId = u && u.id;
  }

  await run(db, 'UPDATE verify_tickets SET used = 1 WHERE id = ?', ticket);
  await logEvent(db, 'register', { userId, ip });

  // 自动登录
  const token = await createSession(db, request, userId);
  const redirect = body.redirect && String(body.redirect).startsWith('/') ? String(body.redirect) : '/dashboard';

  return json({ ok: true, redirect }, 200, { 'Set-Cookie': sessionCookie(token, isSecureRequest(request)) });
}

/* ---------------- 登录 ---------------- */
export async function apiLogin(request, env) {
  const db = env.DB;
  const body = await readJson(request);
  const account = String(body.account || '').trim();
  const password = String(body.password || '');
  if (!account || !password) return ERR('请填写账号与密码');

  const isEmail = account.includes('@');
  const user = await one(
    db,
    isEmail
      ? 'SELECT * FROM users WHERE email = ?'
      : 'SELECT * FROM users WHERE LOWER(username) = LOWER(?)',
    isEmail ? account.toLowerCase() : account
  );
  if (!user) return ERR('账号或密码错误');

  if (Number(user.is_banned) === 1) {
    return ERR(`该账号已被封禁${user.ban_reason ? '：' + user.ban_reason : ''}`, 403);
  }

  const okPw = await verifyPassword(password, user.password_hash);
  if (!okPw) return ERR('账号或密码错误');

  const token = await createSession(db, request, user.id);
  await touchLogin(db, request, user.id);

  const next = String(body.next || '').trim();
  const redirect = next && next.startsWith('/') ? next : '/dashboard';

  return json(
    { ok: true, redirect },
    200,
    { 'Set-Cookie': sessionCookie(token, isSecureRequest(request)) }
  );
}

/* ---------------- 验证码登录：发码 ---------------- */
export async function apiLoginSendCode(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  if (!email) return ERR('请填写邮箱');
  return apiSendCode(request, env, { purpose: 'login', email });
}

/* ---------------- 验证码登录：校验并登录 ---------------- */
export async function apiLoginByCode(request, env) {
  const db = env.DB;
  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code || '').trim();
  if (!email || !code) return ERR('请填写邮箱与验证码');

  const row = await one(
    db,
    'SELECT * FROM email_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    email,
    'login'
  );
  if (!row) return ERR('请先获取验证码');
  if (Number(row.expires_at) < Date.now()) return ERR('验证码已过期，请重新获取');
  if (Number(row.attempts) >= 6) return ERR('尝试次数过多，请重新获取验证码');

  const expect = await sha256Hex(code + '|' + email + '|al');
  if (!timingSafeEqual(expect, row.code_hash)) {
    await run(db, 'UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?', row.id);
    return ERR('验证码不正确');
  }

  const user = await one(db, 'SELECT * FROM users WHERE email = ?', email);
  if (!user) return ERR('该邮箱尚未注册');
  if (Number(user.is_banned) === 1) {
    return ERR(`该账号已被封禁${user.ban_reason ? '：' + user.ban_reason : ''}`, 403);
  }

  await run(db, 'DELETE FROM email_codes WHERE id = ?', row.id);

  const token = await createSession(db, request, user.id);
  await touchLogin(db, request, user.id);

  const next = String(body.next || '').trim();
  const redirect = next && next.startsWith('/') ? next : '/dashboard';
  return json(
    { ok: true, redirect },
    200,
    { 'Set-Cookie': sessionCookie(token, isSecureRequest(request)) }
  );
}

/* ---------------- 登出 ---------------- */
export async function apiLogout(request, env) {
  const db = env.DB;
  const token = getCookie(request, 'al_session');
  if (token) {
    const id = await sha256Hex(token);
    await run(db, 'DELETE FROM sessions WHERE id = ?', id);
  }
  return json({ ok: true }, 200, {
    'Set-Cookie': destroySessionCookie(isSecureRequest(request)),
  });
}

/* ---------------- 当前用户 ---------------- */
export async function apiMe(request, env) {
  const user = await currentUser(request, env.DB);
  if (!user) return ERR('未登录', 401);
  return json({
    ok: true,
    user: {
      id: user.id,
      username: user.username,
      name: user.display_name,
      email: user.email,
      avatar: user.avatar || '',
      is_admin: Number(user.is_admin),
      created_at: user.created_at,
      last_login_at: user.last_login_at,
    },
  });
}

/* ---------------- 修改资料（显示名 / 头像） ---------------- */
export async function apiUpdateProfile(request, env) {
  const db = env.DB;
  const user = await currentUser(request, db);
  if (!user) return ERR('未登录', 401);

  const body = await readJson(request);
  const displayName = body.display_name != null ? String(body.display_name).trim() : user.display_name;
  const avatar = body.avatar != null ? String(body.avatar).trim() : (user.avatar || '');

  const dCheck = validateDisplayName(displayName);
  if (!dCheck.ok) return ERR(dCheck.reason);

  if (avatar && !/^https?:\/\//i.test(avatar) && !avatar.startsWith('data:image/')) {
    return ERR('头像需要是 http(s) 直链');
  }
  if (avatar.length > 2000) return ERR('头像地址过长');

  await run(
    db,
    'UPDATE users SET display_name = ?, avatar = ?, updated_at = ? WHERE id = ?',
    displayName,
    avatar,
    Date.now(),
    user.id
  );
  return json({ ok: true, avatar: avatar || avatarFallback(displayName) });
}

/* ---------------- 修改密码 ---------------- */
export async function apiChangePassword(request, env) {
  const db = env.DB;
  const user = await currentUser(request, db);
  if (!user) return ERR('未登录', 401);

  const body = await readJson(request);
  const current = String(body.current || '');
  const next = String(body.password || '');

  if (!current) return ERR('请输入当前密码');
  const okPw = await verifyPassword(current, user.password_hash);
  if (!okPw) return ERR('当前密码不正确');

  const pwCheck = validatePassword(next);
  if (!pwCheck.ok) return ERR(pwCheck.reason);
  if (current === next) return ERR('新密码不能与旧密码相同');

  const iterations = parseInt(env.PASSWORD_ITERATIONS || '100000', 10) || 100000;
  const hash = await hashPassword(next, iterations);
  await run(db, 'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', hash, Date.now(), user.id);

  return json({ ok: true });
}

/* ---------------- 修改邮箱：发码 ---------------- */
export async function apiChangeEmailSendCode(request, env) {
  const db = env.DB;
  const user = await currentUser(request, db);
  if (!user) return ERR('未登录', 401);

  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  if (!email) return ERR('请填写新邮箱');
  if (email === user.email) return ERR('新邮箱与当前邮箱相同');

  return apiSendCode(request, env, { purpose: 'change_email', email });
}

/* ---------------- 修改邮箱：确认 ---------------- */
export async function apiChangeEmailConfirm(request, env) {
  const db = env.DB;
  const user = await currentUser(request, db);
  if (!user) return ERR('未登录', 401);

  const body = await readJson(request);
  const email = normalizeEmail(body.email);
  const code = String(body.code || '').trim();
  if (!email || !code) return ERR('请填写邮箱与验证码');

  const row = await one(
    db,
    'SELECT * FROM email_codes WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1',
    email,
    'change_email'
  );
  if (!row) return ERR('请先获取验证码');
  if (Number(row.expires_at) < Date.now()) return ERR('验证码已过期');
  if (Number(row.attempts) >= 6) return ERR('尝试次数过多，请重新获取');

  const expect = await sha256Hex(code + '|' + email + '|al');
  if (!timingSafeEqual(expect, row.code_hash)) {
    await run(db, 'UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?', row.id);
    return ERR('验证码不正确');
  }

  const taken = await one(db, 'SELECT id FROM users WHERE email = ? AND id != ?', email, user.id);
  if (taken) return ERR('该邮箱已被其他账号使用');

  await run(db, 'DELETE FROM email_codes WHERE id = ?', row.id);
  await run(db, 'UPDATE users SET email = ?, updated_at = ? WHERE id = ?', email, Date.now(), user.id);

  return json({ ok: true, email });
}

/* ---------------- 撤销单个项目授权 ---------------- */
export async function apiRevokeAuthorization(request, env, id) {
  const db = env.DB;
  const user = await currentUser(request, db);
  if (!user) return ERR('未登录', 401);

  const auth = await one(db, 'SELECT * FROM authorizations WHERE id = ? AND user_id = ?', id, user.id);
  if (!auth) return ERR('授权不存在', 404);

  await run(db, 'UPDATE authorizations SET revoked = 1 WHERE id = ?', id);
  await run(
    db,
    'UPDATE access_tokens SET revoked = 1 WHERE user_id = ? AND app_id = ?',
    user.id,
    auth.app_id
  );

  return json({ ok: true });
}

/* ---------------- 授权详情（仪表板用） ---------------- */
export async function apiMyAuthorizations(request, env) {
  const db = env.DB;
  const user = await currentUser(request, db);
  if (!user) return ERR('未登录', 401);

  const rows = await all(
    db,
    `SELECT a.id, a.scope, a.created_at, a.revoked, p.name, p.icon, p.homepage, p.client_id
       FROM authorizations a JOIN apps p ON p.id = a.app_id
      WHERE a.user_id = ? AND a.revoked = 0
      ORDER BY a.created_at DESC`,
    user.id
  );
  return json({ ok: true, items: rows });
}