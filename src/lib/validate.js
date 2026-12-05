// 主流邮箱白名单（域名 -> 展示名）
export const MAIN_EMAIL_DOMAINS = {
  // 国际
  'gmail.com': 'Gmail',
  'googlemail.com': 'Gmail',
  'outlook.com': 'Outlook',
  'outlook.jp': 'Outlook',
  'hotmail.com': 'Hotmail',
  'live.com': 'Outlook',
  'live.cn': 'Outlook',
  'msn.com': 'Outlook',
  'yahoo.com': 'Yahoo',
  'yahoo.co.jp': 'Yahoo',
  'yahoo.co.uk': 'Yahoo',
  'icloud.com': 'iCloud',
  'me.com': 'iCloud',
  'mac.com': 'iCloud',
  'aol.com': 'AOL',
  'gmx.com': 'GMX',
  'gmx.de': 'GMX',
  'mail.com': 'Mail.com',
  'zoho.com': 'Zoho',
  'proton.me': 'Proton',
  'protonmail.com': 'Proton',
  'pm.me': 'Proton',
  'yandex.com': 'Yandex',
  'yandex.ru': 'Yandex',
  'tutanota.com': 'Tuta',
  'tuta.com': 'Tuta',

  // 中国大陆
  'qq.com': 'QQ 邮箱',
  'foxmail.com': 'Foxmail',
  'vip.qq.com': 'QQ 邮箱',
  '163.com': '网易 163',
  '126.com': '网易 126',
  'yeah.net': '网易 Yeah',
  '188.com': '网易 188',
  'sina.com': '新浪',
  'sina.cn': '新浪',
  'sohu.com': '搜狐',
  'aliyun.com': '阿里云邮箱',
  '139.com': '中国移动 139',
  '189.cn': '中国电信 189',
  'wo.cn': '中国联通沃邮箱',
  '21cn.com': '21CN',
  'tom.com': 'TOM',

  // 企业 / 常见
  'hey.com': 'HEY',
  'fastmail.com': 'Fastmail',
  'fastmail.fm': 'Fastmail',
};

// 典型临时/一次性邮箱域名（黑名单兜底）
export const BLOCKED_DOMAINS = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
  '10minutemail.com', '10minutemail.net', 'tempmail.com', 'temp-mail.org',
  'throwawaymail.com', 'yopmail.com', 'yopmail.fr', 'yopmail.net', 'getnada.com',
  'sharklasers.com', 'grr.la', 'dispostable.com', 'mintemail.com', 'trashmail.com',
  'mailnesia.com', 'mailcatch.com', 'spam4.me', 'tempail.com', 'fakeinbox.com',
  'maildrop.cc', 'mohmal.com', 'tempr.email', 'discard.email', 'emailondeck.com',
  'moakt.com', 'tmpmail.org', 'tmpmail.net', 'linshiyouxiang.net', '24mail.chacuo.net',
  'mailto.plus', 'inboxes.com', 'burnermail.io', 'anonaddy.me', 'simplelogin.co',
]);

// 允许的临时邮箱域名关键字（命中即拒绝）
const TEMP_KEYWORDS = ['temp', 'tmp', '10min', 'guerrilla', 'trash', 'throwaway', 'fake', 'disposable', 'yopmail'];

const EMAIL_RE = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmailSyntax(email) {
  const e = normalizeEmail(email);
  if (!e || e.length > 254) return false;
  if (!EMAIL_RE.test(e)) return false;
  const [local, domain] = e.split('@');
  if (!local || local.length > 64) return false;
  if (!domain || !domain.includes('.')) return false;
  return true;
}

/**
 * 校验邮箱是否允许注册
 * @returns {{ok:boolean, reason?:string, provider?:string}}
 */
export function checkEmailAllowed(email, env = {}) {
  const e = normalizeEmail(email);
  if (!isValidEmailSyntax(e)) return { ok: false, reason: '邮箱格式不正确' };

  const domain = e.split('@')[1];

  if (BLOCKED_DOMAINS.has(domain)) {
    return { ok: false, reason: '不支持临时邮箱或一次性邮箱，请使用常用邮箱' };
  }
  for (const kw of TEMP_KEYWORDS) {
    if (domain.includes(kw)) {
      return { ok: false, reason: '不支持临时邮箱或一次性邮箱，请使用常用邮箱' };
    }
  }

  const extra = String(env.EXTRA_EMAIL_DOMAINS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (extra.includes(domain)) {
    return { ok: true, provider: domain };
  }

  if (MAIN_EMAIL_DOMAINS[domain]) {
    return { ok: true, provider: MAIN_EMAIL_DOMAINS[domain] };
  }

  // 主域名被列入白名单时（如 mail.qq.com）也放行子域
  for (const known of Object.keys(MAIN_EMAIL_DOMAINS)) {
    if (domain.endsWith('.' + known)) return { ok: true, provider: MAIN_EMAIL_DOMAINS[known] };
  }

  if (String(env.ALLOW_ANY_EMAIL || '').toLowerCase() === 'true') {
    return { ok: true, provider: domain };
  }

  return { ok: false, reason: '该邮箱域名不在支持列表中，请使用 Gmail / Outlook / QQ / 163 等主流邮箱' };
}

/** 用户名：仅英文数字下划线，3-20 位 */
export function validateUsername(username) {
  const u = String(username || '').trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) {
    return { ok: false, reason: '用户名只能包含英文字母、数字、下划线，长度 3-20 位' };
  }
  return { ok: true };
}

/** 显示名：1-24 字符（按 Unicode 字符数，emoji 算 1 个） */
export function validateDisplayName(name) {
  const n = String(name || '').trim();
  const chars = Array.from(n);
  if (chars.length < 1) return { ok: false, reason: '显示名不能为空' };
  if (chars.length > 24) return { ok: false, reason: '显示名不能超过 24 个字符' };
  if (/[\u0000-\u001f\u007f]/.test(n)) return { ok: false, reason: '显示名包含非法字符' };
  return { ok: true };
}

/** 密码：8-64，至少含大小写与数字 */
export function validatePassword(pw) {
  const p = String(pw || '');
  if (p.length <= 8) return { ok: false, reason: '密码长度必须大于 8 位' };
  if (p.length >= 64) return { ok: false, reason: '密码长度必须小于 64 位' };
  if (!/[A-Z]/.test(p)) return { ok: false, reason: '密码需包含至少一个大写字母' };
  if (!/[a-z]/.test(p)) return { ok: false, reason: '密码需包含至少一个小写字母' };
  if (!/[0-9]/.test(p)) return { ok: false, reason: '密码需包含至少一个数字' };
  return { ok: true };
}

export function avatarFallback(name) {
  const ch = Array.from(String(name || '?').trim())[0] || '?';
  const palette = [
    ['#818cf8', '#c084fc'],
    ['#22d3ee', '#3b82f6'],
    ['#fb7185', '#fbbf24'],
    ['#34d399', '#22d3ee'],
    ['#f472b6', '#a855f7'],
    ['#fbbf24', '#fb7185'],
  ];
  let h = 0;
  for (const c of String(name || '?')) h = (h * 31 + c.codePointAt(0)) % 9973;
  const [a, b] = palette[h % palette.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="96" height="96" rx="26" fill="url(#g)"/><text x="48" y="48" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="42" font-weight="700" fill="#0b0b14" text-anchor="middle" dominant-baseline="central">${escapeSvg(ch)}</text></svg>`;
  return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
}

function escapeSvg(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}