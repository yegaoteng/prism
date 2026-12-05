import { escapeHtml } from './http.js';

/**
 * 通过 Brevo 发送验证码邮件
 * env.BREVO_API_KEY / MAIL_FROM / MAIL_FROM_NAME
 */
export async function sendCodeMail(env, { to, code, purpose = 'register', siteName = 'Auth Login' }) {
  const apiKey = env.BREVO_API_KEY;
  const from = env.MAIL_FROM;
  const fromName = env.MAIL_FROM_NAME || siteName || 'Auth Login';
  if (!apiKey || !from) {
    return { ok: false, reason: '邮件服务未配置（缺少 BREVO_API_KEY / MAIL_FROM）' };
  }

  const isChange = purpose === 'change_email';
  const isLogin = purpose === 'login';
  const title = isChange ? '邮箱变更验证码' : isLogin ? '登录验证码' : '注册验证码';
  const action = isChange ? '更换邮箱' : isLogin ? '登录账号' : '注册账号';

  const htmlBody = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"></head>
<body style="margin:0;padding:0;background:#f4f5fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'PingFang SC','Microsoft YaHei',sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5fa;padding:36px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden;box-shadow:0 12px 32px rgba(18,18,40,.08);">
        <tr><td style="height:6px;background:linear-gradient(90deg,#818cf8,#c084fc,#22d3ee,#fb7185,#fbbf24);"></td></tr>
        <tr><td style="padding:32px 32px 8px;">
          <div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#818cf8;font-weight:700;">${escapeHtml(siteName)}</div>
          <h1 style="margin:14px 0 6px;font-size:21px;color:#141428;">${title}</h1>
          <p style="margin:0;color:#5b5f77;font-size:14px;line-height:1.7;">
            你正在${action}，请在页面中输入下面的验证码完成验证。验证码 <strong>10 分钟</strong>内有效。
          </p>
        </td></tr>
        <tr><td style="padding:22px 32px;">
          <div style="background:linear-gradient(135deg,#eef0ff,#f7f0ff);border:1px solid #e6e6f8;border-radius:14px;padding:20px;text-align:center;">
            <div style="font-family:'SF Mono',Menlo,Consolas,monospace;font-size:34px;letter-spacing:12px;font-weight:700;color:#4f46e5;">${code}</div>
          </div>
        </td></tr>
        <tr><td style="padding:0 32px 30px;">
          <p style="margin:0;color:#8b8fa6;font-size:12.5px;line-height:1.8;">
            如果这不是你本人的操作，请忽略本邮件，你的账号不会受到影响。<br>
            请勿将验证码转发给任何人，工作人员不会向你索要验证码。
          </p>
        </td></tr>
        <tr><td style="padding:16px 32px;background:#fafaff;border-top:1px solid #eeeef8;">
          <p style="margin:0;color:#9b9fb5;font-size:12px;">此邮件由 ${escapeHtml(siteName)} 系统自动发送，请勿直接回复。</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  const payload = {
    sender: { name: fromName, email: from },
    to: [{ email: to }],
    subject: `${code} 是你的${title} · ${siteName}`,
    htmlContent: htmlBody,
    textContent: `${title}：${code}\n10 分钟内有效。如非本人操作请忽略本邮件。`,
  };

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const j = await res.json();
        msg = j.message || j.error || msg;
      } catch {
        /* ignore */
      }
      return { ok: false, reason: `邮件发送失败：${msg}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: `邮件发送异常：${e && e.message ? e.message : e}` };
  }
}