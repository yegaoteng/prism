/**
 * ============================================================================
 *  Auth Login · 与框架无关的核心封装
 * ----------------------------------------------------------------------------
 *  只有三个函数需要你关心：
 *    authorizeUrl(state)      攒授权地址
 *    exchangeToken(code)      code 换 token（必须服务端调用）
 *    fetchUserInfo(token)     取用户信息
 *  外加一个 revoke(token) 用于解绑。
 *
 *  环境变量：
 *    AUTH_ORIGIN         https://auth.example.com
 *    AUTH_CLIENT_ID      al_xxx
 *    AUTH_CLIENT_SECRET  als_xxx        ← 只在服务端，绝不下发到浏览器
 *    AUTH_REDIRECT_URI   https://app.example.com/auth/callback
 *    AUTH_SCOPE          可选，默认 profile email user
 *
 *  Node 18+ 自带全局 fetch，无需任何依赖。
 * ============================================================================
 */

import { randomBytes } from 'node:crypto';

const AUTH   = (process.env.AUTH_ORIGIN || '').replace(/\/+$/, '');
const CID    = process.env.AUTH_CLIENT_ID || '';
const SECRET = process.env.AUTH_CLIENT_SECRET || '';
const RU     = process.env.AUTH_REDIRECT_URI || '';
const SCOPE  = process.env.AUTH_SCOPE || 'profile email user';

/** 启动前自检，配置缺失时早点报错，别等回调才 500 */
export function assertConfig() {
  const miss = [];
  if (!AUTH)   miss.push('AUTH_ORIGIN');
  if (!CID)    miss.push('AUTH_CLIENT_ID');
  if (!SECRET) miss.push('AUTH_CLIENT_SECRET');
  if (!RU)     miss.push('AUTH_REDIRECT_URI');
  if (miss.length) {
    throw new Error('缺少环境变量：' + miss.join(', '));
  }
}

/** 1. 授权地址 */
export function authorizeUrl(state) {
  const p = new URLSearchParams({
    client_id: CID,
    redirect_uri: RU,
    scope: SCOPE,
    state,
  });
  return `${AUTH}/oauth/authorize?${p}`;
}

/** 2. code → token */
export async function exchangeToken(code) {
  const res = await fetch(`${AUTH}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: CID,
      client_secret: SECRET,
      redirect_uri: RU,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error_description || data.error || `HTTP ${res.status}`);
    err.oauthError = data.error;
    err.status = res.status;
    throw err;
  }
  return data;   // { access_token, token_type, expires_in, scope }
}

/** 3. 取用户；token 失效返回 null（让调用方跳登录，而不是抛错） */
export async function fetchUserInfo(accessToken) {
  const res = await fetch(`${AUTH}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401) return null;
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error_description || `取用户信息失败 HTTP ${res.status}`);
  }
  return res.json();   // { id, username, name, email, avatar, ... }
}

/** 4. 撤销 token（解绑时调用） */
export async function revoke(accessToken) {
  await fetch(`${AUTH}/oauth/revoke`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: accessToken }),
  });
}

/** 生成 state：密码学随机 16 字节 */
export function makeState() {
  return randomBytes(16).toString('hex');
}