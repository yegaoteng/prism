-- ============================================================
--  Auth Login · D1 Schema
--  执行: npx wrangler d1 execute authlogin --remote --file=./schema.sql
-- ============================================================

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE,           -- 唯一，仅英文字母/数字/下划线
  display_name  TEXT    NOT NULL,                  -- 显示名，可含 emoji，<= 24 字符
  email         TEXT    NOT NULL UNIQUE,           -- 小写存储
  password_hash TEXT    NOT NULL,                  -- pbkdf2$iter$salt$hash
  avatar        TEXT,                              -- 头像直链
  is_admin      INTEGER NOT NULL DEFAULT 0,
  is_banned     INTEGER NOT NULL DEFAULT 0,
  ban_reason    TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL,
  last_login_at INTEGER,
  last_ip       TEXT
);

CREATE INDEX IF NOT EXISTS idx_users_email    ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- 会话（cookie 登录态）
CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,        -- 随机 token（hash 后存库）
  user_id    INTEGER NOT NULL,
  ip         TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

-- 注册 / 改邮箱 验证码
CREATE TABLE IF NOT EXISTS email_codes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT NOT NULL,
  code_hash  TEXT NOT NULL,
  purpose    TEXT NOT NULL DEFAULT 'register',  -- register | change_email
  attempts   INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

-- 验证码通过后签发的一次性票据（用于注册 / 改邮箱）
CREATE TABLE IF NOT EXISTS verify_tickets (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  purpose    TEXT NOT NULL,
  meta       TEXT,                                     -- JSON：暂存用户名/显示名
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_codes_email ON email_codes(email, purpose);

-- 接入的项目（OAuth 客户端）
CREATE TABLE IF NOT EXISTS apps (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id     TEXT NOT NULL UNIQUE,
  client_secret TEXT NOT NULL,
  name          TEXT NOT NULL,
  description   TEXT,
  homepage      TEXT,
  icon          TEXT,                            -- 头像/图标直链
  redirect_uris TEXT NOT NULL,                   -- 换行分隔的白名单回调地址
  scopes        TEXT NOT NULL DEFAULT 'profile email', -- 允许申请的 scope（空格分隔）
  owner_id      INTEGER,                         -- 创建者（管理员）
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

-- 用户授权（已授权的项目）
CREATE TABLE IF NOT EXISTS authorizations (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL,
  app_id       INTEGER NOT NULL,
  scope        TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  last_used_at INTEGER,
  revoked      INTEGER NOT NULL DEFAULT 0,
  UNIQUE (user_id, app_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (app_id)  REFERENCES apps(id)  ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_auth_user ON authorizations(user_id);

-- 授权码（一次性，60 秒）
CREATE TABLE IF NOT EXISTS auth_codes (
  code         TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL,
  app_id       INTEGER NOT NULL,
  redirect_uri TEXT NOT NULL,
  scope        TEXT NOT NULL,
  created_at   INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  used         INTEGER NOT NULL DEFAULT 0
);

-- 访问令牌
CREATE TABLE IF NOT EXISTS access_tokens (
  token       TEXT PRIMARY KEY,     -- 明文 token（作为 Bearer 使用）
  user_id     INTEGER NOT NULL,
  app_id      INTEGER NOT NULL,
  scope       TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER,
  last_used_at INTEGER,
  revoked     INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_tokens_user ON access_tokens(user_id);

-- 站点设置（键值对）
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

-- 注册 / 登录 事件日志（用于后台统计折线图）
CREATE TABLE IF NOT EXISTS events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  type       TEXT NOT NULL,   -- register | login | authorize
  user_id    INTEGER,
  app_id     INTEGER,
  ip         TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_created ON events(created_at);

INSERT OR IGNORE INTO settings(key, value) VALUES
  ('site_name', 'Auth Login'),
  ('site_desc',  '一个账号，通行所有项目'),
  ('site_icon',  ''),
  ('allow_register', '1');
