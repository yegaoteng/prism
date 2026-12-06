# PHP 接入（含虚拟主机实战）

> 前置阅读：[index.md](./index.md)（流程与接口）
> 示例代码：[`examples/php/`](../examples/php/) —— `auth.php` 单文件，上传即跑

PHP 有自己的优势：**换 token 是在服务端做的**，`client_secret` 天然不会进浏览器。所以 PHP 可以走完整的授权码流程，不需要额外后端。

本文分两条路：

| 你的情况 | 跳到 |
| --- | --- |
| 想先跑通、验证配置对不对 | [一、上传 `auth.php` 直接测](#一上传-authphp-直接测推荐先做) |
| 要接进自己的项目（Laravel / ThinkPHP / 原生） | [三、接入自己的项目](#三接入自己的项目) |

---

## 一、上传 `auth.php` 直接测（推荐先做）

`examples/php/` 里的 `auth.php` 是一个**单文件、零依赖**的测试页。它会自动探测回调地址、显示环境自检、把每一步请求打到页面上。

### 1.1 需要什么

| 项目 | 要求 |
| --- | --- |
| PHP | 7.4 及以上（7.4 / 8.x 都测过） |
| 扩展 | `curl` 建议开；没开也能跑（自动降级到 `file_get_contents`） |
| 其他 | **不需要** Composer、数据库、伪静态、Node、SSH |

### 1.2 三步跑通

**第 1 步：上传两个文件**

用宝塔 / FTP / 主机面板的文件管理器，把这两个文件传到同一个目录，比如 `/www/wwwroot/你的站/auth/`：

```
auth/                       ← 目录名随意
├── auth.php                ← examples/php/auth.php
└── config.php              ← 由 config.example.php 复制改名
```

> `config.php` 第一次可以先不传。没有它，`auth.php` 也能打开，只是会提示「还没配置」，正好看看页面长什么样。

**第 2 步：填 `config.php`**

把 `examples/php/config.example.php` 复制成 `config.php`，改这三行：

```php
return [
    'origin'        => 'https://auth.example.com',   // 你的认证中心地址，末尾不要带 /
    'client_id'     => 'al_你的ClientID',
    'client_secret' => 'als_你的ClientSecret',
    'redirect_uri'  => '',   // 留空 = 自动探测，先别填
    'scope'         => 'profile email user',
    'app_name'      => '我的项目',
    'debug'         => true,
];
```

**第 3 步：打开页面，复制回调地址**

浏览器访问 `https://你的域名/auth/auth.php`。

页面顶部有一块「回调地址」，长这样：

```
https://你的域名/auth/auth.php?action=callback
```

点右边的「复制」，去认证中心后台 →「应用管理」→ 编辑你的应用 → 把它**一字不差**粘进「回调地址白名单」保存。

然后回到页面点「用 Auth Login 登录」，走完授权就能看到用户信息了。

### 1.3 页面上的三个区块

| 区块 | 作用 |
| --- | --- |
| **环境自检** | 绿灯/红灯告诉你：PHP 版本、cURL 是否可用、当前是否 HTTPS、`config.php` 是否读到 |
| **回调地址** | 自动生成 + 一键复制，省得自己拼 |
| **请求日志** | 每次 `/oauth/token`、`/oauth/userinfo` 的请求与响应原文，`debug=false` 时隐藏 |

### 1.4 常见红灯

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| `cURL 不可用` | 主机没装 curl 扩展 | 不用管，会自动用 `file_get_contents` |
| `不是 HTTPS` | 站点没上证书 | 回调地址会是 `http://`，部分认证中心会拒；建议上证书 |
| `config.php 未生效` | OPcache 缓存了旧文件 | 见 [1.5](#15-opcache改了-configphp-不生效) |
| `还没配置客户端凭证` | `client_id` / `client_secret` 是空的或还是占位符 | 填真值 |

### 1.5 OPcache：改了 config.php 不生效

共享主机常开 OPcache，`config.php` 改了但页面还是旧值。三个办法，任选：

1. 主机面板里点「清除缓存 / 重启 PHP」
2. 在 `auth.php` 顶部临时加一行（测完删掉）：
   ```php
   if (function_exists('opcache_reset')) { opcache_reset(); }
   ```
3. 改 `config.php` 文件名后缀绕过缓存（不推荐，容易忘）

> `auth.php` 内部已经用 `require`（不是 `require_once`）+ `is_file` 判断读取配置，
> 但 OPcache 是**字节码层**缓存，改文件时间戳太近时仍可能命中旧缓存。

---

## 二、`auth.php` 的实现要点

看懂这几点，自己写别的语言版本也快。

### 2.1 状态怎么在 302 之间活下来

OAuth 回调是一次全新的 HTTP 请求，`$state` 变量早没了。所以用 `session`：

```php
// 发起登录
$state = bin2hex(random_bytes(16));
$_SESSION['oauth_state']   = $state;
$_SESSION['oauth_started'] = time();
header('Location: ' . $authorizeUrl);
exit;

// 回调时
$saved = $_SESSION['oauth_state'] ?? '';
if (!hash_equals($saved, $_GET['state'] ?? '')) {
    // 校验失败，拒绝
}
unset($_SESSION['oauth_state']);   // 用掉就删
```

三个细节：

- `random_bytes(16)` 是密码学安全随机，别用 `rand()`
- `hash_equals()` 做常量时间比较，防时序侧信道
- 校验通过**立刻** `unset`，同一个 state 不能重放

### 2.2 回调地址为什么必须自动探测

虚拟主机的目录名、域名、是否带 `www`、是否走 CDN，你都不一定记得清。手写 `redirect_uri` 十有八九和白名单对不上（差一个 `/` 就报 `invalid_grant`）。

所以 `auth.php` 这样算：

```php
function base_url(): string {
    $scheme = is_https() ? 'https' : 'http';
    $host   = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $path   = strtok($_SERVER['REQUEST_URI'] ?? '/', '?');
    return $scheme . '://' . $host . $path;
}
// 回调地址 = base_url() . '?action=callback'
```

`is_https()` 同时看 `HTTPS`、`X-Forwarded-Proto`、`X-Forwarded-Ssl`、`SERVER_PORT`，反代/CDN 后面也能判对。

> **固定下来也行**：如果你确定地址不会变（比如绑了独立域名），在 `config.php` 里写死 `redirect_uri` 更稳，少一次探测。

### 2.3 换 token 的请求

```php
$res = http_request('POST', $cfg['origin'] . '/oauth/token', [
    'form' => [
        'grant_type'    => 'authorization_code',
        'code'          => $code,
        'client_id'     => $cfg['client_id'],
        'client_secret' => $cfg['client_secret'],
        'redirect_uri'  => $ru,
    ],
]);
```

`http_request()` 优先用 cURL，没装扩展就降级：

```php
if (function_exists('curl_init')) {
    // curl_setopt_array(...)
} else {
    // stream_context_create + file_get_contents
}
```

所以「cURL 不可用」只是黄灯，不影响功能。

### 2.4 完整流程伪代码

```php
switch ($_GET['action'] ?? 'home') {
    case 'login':
        $state = bin2hex(random_bytes(16));
        $_SESSION['oauth_state'] = $state;
        header('Location: ' . origin . '/oauth/authorize?' . http_build_query([
            'client_id'    => $clientId,
            'redirect_uri' => $ru,
            'scope'        => $cfg['scope'],
            'state'        => $state,
        ]));
        exit;

    case 'callback':
        // 1. 用户拒绝
        if (!empty($_GET['error'])) { /* 显示错误 */ break; }
        // 2. state 校验
        if (!hash_equals($_SESSION['oauth_state'] ?? '', $_GET['state'] ?? '')) { /* 拒绝 */ break; }
        unset($_SESSION['oauth_state']);
        // 3. code 换 token
        $tok = post(origin . '/oauth/token', [...]);
        // 4. 取用户
        $me  = get(origin . '/oauth/userinfo', ['Authorization: Bearer ' . $tok['access_token']]);
        // 5. 落会话
        $_SESSION['user'] = $me;
        $_SESSION['token'] = $tok['access_token'];
        header('Location: ' . $self);   // 回首页
        exit;

    case 'refresh':  // 验证 token 还有效
    case 'revoke':   // 解绑
    case 'logout':   // 只清本地会话
}
```

---

## 三、接入自己的项目

`auth.php` 是「测试页」，真接进项目时把它拆成路由。下面给 Laravel 和原生 PHP 两种。

### 3.1 原生 PHP：两个文件，一个表

**表结构**

```sql
CREATE TABLE users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  auth_login_id BIGINT NOT NULL UNIQUE,   -- 认证中心返回的 id，强关联键
  username      VARCHAR(64),
  email         VARCHAR(190),
  avatar        VARCHAR(255),
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**`callback.php`**

```php
<?php
session_start();
$cfg = require __DIR__ . '/config.php';

if (!hash_equals($_SESSION['oauth_state'] ?? '', $_GET['state'] ?? '')) {
    exit('state 校验失败');
}
unset($_SESSION['oauth_state']);

$ru = $cfg['redirect_uri'];   // 必须与发起时一致

// 换 token
$ch = curl_init($cfg['origin'] . '/oauth/token');
curl_setopt_array($ch, [
    CURLOPT_POST           => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POSTFIELDS     => http_build_query([
        'grant_type'    => 'authorization_code',
        'code'          => $_GET['code'],
        'client_id'     => $cfg['client_id'],
        'client_secret' => $cfg['client_secret'],
        'redirect_uri'  => $ru,
    ]),
]);
$tok = json_decode(curl_exec($ch), true);
curl_close($ch);

if (empty($tok['access_token'])) {
    exit('换 token 失败：' . ($tok['error_description'] ?? 'unknown'));
}

// 取用户
$ch = curl_init($cfg['origin'] . '/oauth/userinfo');
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_HTTPHEADER     => ['Authorization: Bearer ' . $tok['access_token']],
]);
$me = json_decode(curl_exec($ch), true);
curl_close($ch);

// 建号 / 更新
$pdo = new PDO('mysql:host=localhost;dbname=app;charset=utf8mb4', 'user', 'pass');
$row = $pdo->prepare('SELECT id FROM users WHERE auth_login_id = ?');
$row->execute([$me['id']]);

if ($row->fetch()) {
    $pdo->prepare('UPDATE users SET username=?, email=?, avatar=? WHERE auth_login_id=?')
        ->execute([$me['username'], $me['email'] ?? null, $me['avatar'] ?? null, $me['id']]);
} else {
    $pdo->prepare('INSERT INTO users (auth_login_id, username, email, avatar) VALUES (?,?,?,?)')
        ->execute([$me['id'], $me['username'], $me['email'] ?? null, $me['avatar'] ?? null]);
}

$_SESSION['uid']     = $me['id'];
$_SESSION['token']   = $tok['access_token'];
header('Location: /dashboard.php');
```

> ⚠️ `$_GET['code']` 必须马上用掉，别存库、别写日志。它 60 秒过期且一次性。

### 3.2 Laravel

```php
// routes/web.php
Route::get('/auth/redirect', function () {
    $state = Str::random(32);
    session(['oauth_state' => $state]);
    return redirect(config('services.authlogin.origin') . '/oauth/authorize?' . http_build_query([
        'client_id'    => config('services.authlogin.client_id'),
        'redirect_uri' => config('services.authlogin.redirect'),
        'scope'        => 'profile email user',
        'state'        => $state,
    ]));
});

Route::get('/auth/callback', function (Request $request) {
    abort_unless(hash_equals(session('oauth_state', ''), $request->state), 403, 'state 校验失败');
    session()->forget('oauth_state');

    $tok = Http::asForm()->post(config('services.authlogin.origin') . '/oauth/token', [
        'grant_type'    => 'authorization_code',
        'code'          => $request->code,
        'client_id'     => config('services.authlogin.client_id'),
        'client_secret' => config('services.authlogin.client_secret'),
        'redirect_uri'  => config('services.authlogin.redirect'),
    ])->throw()->json();

    $me = Http::withToken($tok['access_token'])
        ->get(config('services.authlogin.origin') . '/oauth/userinfo')
        ->throw()->json();

    $user = User::updateOrCreate(
        ['auth_login_id' => $me['id']],
        [
            'name'   => $me['name'] ?? $me['username'],
            'email'  => $me['email'] ?? null,
            'avatar' => $me['avatar'] ?? null,
        ]
    );
    Auth::login($user);

    return redirect('/dashboard');
});
```

`config/services.php`：

```php
'authlogin' => [
    'origin'        => env('AUTH_ORIGIN'),
    'client_id'     => env('AUTH_CLIENT_ID'),
    'client_secret' => env('AUTH_CLIENT_SECRET'),
    'redirect'      => env('AUTH_REDIRECT_URI'),
],
```

### 3.3 绑定 / 解绑

已经登录的用户想再绑一个认证中心账号时，把 `auth_login_id` 写到他当前记录上；解绑则调撤销接口并清空字段：

```php
Http::post($origin . '/oauth/revoke', ['token' => $user->auth_token]);
$user->update(['auth_login_id' => null, 'auth_token' => null]);
```

---

## 四、虚拟主机常见坑

| 坑 | 表现 | 解决 |
| --- | --- | --- |
| 回调地址差一个 `/` | `invalid_grant：redirect_uri 不一致` | 用页面上自动生成的那个，原样复制 |
| 站点强制 HTTPS，但 PHP 以为是 HTTP | 回调变 `http://`，被认证中心拒 | 检查 `is_https()` 是否命中 `X-Forwarded-Proto`；必要时 `config.php` 写死 `redirect_uri` |
| `session` 存不住 | 回调时 state 校验总失败 | 看 `session.save_path` 是否有写权限；`session_start()` 前不能有任何输出 |
| `file_get_contents` 报 `https://` 失败 | `SSL operation failed` | 装 `php-curl` 或 `php-openssl`，或让主机开 `allow_url_fopen` |
| 打开是源码 / 直接下载 | PHP 没被解析 | 放错目录了，或文件后缀不是 `.php` |
| 404 | 路径写错 | 确认 `https://域名/auth/auth.php` 能直接打开 |
| 白屏 500 | 语法错或 `strict_types` 冲突 | 开 `display_errors` 看报错；本项目要求 7.4+ |
| 改了配置没反应 | OPcache | 见 [1.5](#15-opcache改了-configphp-不生效) |

---

## 五、上线前检查

- [ ] `config.php` 已加入 `.gitignore`，没提交进仓库
- [ ] `debug` 改成 `false`（否则完整 token 会显示在页面上）
- [ ] 站点是 HTTPS，回调地址也是 `https://`
- [ ] 目录没开 `autoindex`（不能让 `config.php` 被列出来，虽然 PHP 不会被下载）
- [ ] `session.cookie_httponly = 1`、`session.cookie_secure = 1`
- [ ] 后台白名单里的回调地址和代码里算出来的**逐字符一致**

---

## 六、跑一下自带测试

`examples/php/test.sh` 会自己起一个假认证中心（`mock-auth-server.py`）+ PHP 内置服务器，跑完整流程，**44 个断言**，跑完自动清理进程：

```bash
cd examples/php
bash test.sh
```

需要 `php`、`curl`、`python3` 三个命令。它不读你的 `config.php`，用的是临时配置，所以随便跑不会污染真实环境。

---

## 七、下一步

| 想做的事 | 去看 |
| --- | --- |
| 前端页面怎么写（按钮、回调页、状态保持） | [html.md](./html.md) |
| Node.js / Express / Next.js 版本 | [nodejs.md](./nodejs.md) |
| 报错了 | [faq.md](./faq.md) |
