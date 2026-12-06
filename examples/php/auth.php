<?php
/**
 * ============================================================================
 *  Auth Login · PHP 接入测试（单文件版，虚拟主机直接丢上去就能跑）
 * ----------------------------------------------------------------------------
 *  用法：
 *    1. 把本文件和 config.php 一起上传到虚拟主机任意目录（例如 /auth/）
 *    2. 在 config.php 里填 origin / client_id / client_secret
 *    3. 浏览器打开本文件，页面顶部会显示「回调地址」
 *    4. 把这个回调地址一字不差地填进后台应用的「回调地址白名单」
 *    5. 点「用 Auth Login 登录」即可跑通完整流程
 *
 *  依赖：PHP 7.4+，建议开 curl（没开会自动降级用 stream）
 *  不需要 composer / 数据库 / 伪静态 / 任何第三方库
 * ============================================================================
 */

declare(strict_types=1);

/* ==========================================================================
   一、默认配置（可被同目录 config.php 覆盖，推荐用 config.php 存密钥）
   ========================================================================== */

$CONFIG = [
    'origin'        => 'https://auth.example.com',  // 认证中心地址，末尾不要带 /
    'client_id'     => '',                          // 在 config.php 里填，形如 al_xxxxxxxx
    'client_secret' => '',                          // 在 config.php 里填，形如 als_xxxxxxxx
    'redirect_uri'  => '',                          // 留空 = 自动探测本文件地址
    'scope'         => 'profile email user',
    'app_name'      => 'PHP 接入测试',
    'debug'         => true,                        // 上线可改 false，隐藏调试区
];

$__configFile = __DIR__ . '/config.php';
if (is_file($__configFile)) {
    $__override = require $__configFile;
    if (is_array($__override)) {
        foreach ($__override as $__k => $__v) {
            if (array_key_exists($__k, $CONFIG) && $__v !== null && $__v !== '') {
                $CONFIG[$__k] = $__v;
            }
        }
    }
}

/* ==========================================================================
   二、基础工具函数
   ========================================================================== */

/** 当前请求是否 HTTPS（兼容 Nginx/CDN 反代） */
function is_https(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_PROTO']) === 'https') {
        return true;
    }
    if (isset($_SERVER['HTTP_X_FORWARDED_SSL']) && strtolower((string) $_SERVER['HTTP_X_FORWARDED_SSL']) === 'on') {
        return true;
    }
    return isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443;
}

/** 当前脚本的完整地址（不含查询串），例如 https://demo.com/auth/auth.php */
function base_url(): string
{
    $scheme = is_https() ? 'https' : 'http';
    $host   = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $uri    = $_SERVER['REQUEST_URI'] ?? '/';
    $path   = strtok($uri, '?');
    if ($path === false || $path === '') {
        $path = '/';
    }
    return $scheme . '://' . $host . $path;
}

/** 回调地址：必须与后台白名单完全一致，所以这里统一生成一次 */
function redirect_uri(array $cfg): string
{
    if (!empty($cfg['redirect_uri'])) {
        return (string) $cfg['redirect_uri'];
    }
    return base_url() . '?action=callback';
}

/** 凭证是否已填写（空值或 example.com 占位都算没填） */
function is_configured(array $cfg): bool
{
    $cid = trim((string) $cfg['client_id']);
    $sec = trim((string) $cfg['client_secret']);
    if ($cid === '' || $sec === '') {
        return false;
    }
    if (stripos($cid, 'xxxx') !== false || stripos($sec, 'yyyy') !== false) {
        return false;
    }
    return true;
}

/** HTML 转义 */
function e($v): string
{
    return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** 跳转并结束 */
function go(string $url): void
{
    header('Location: ' . $url, true, 302);
    exit;
}

/** 写入一次性提示 */
function flash(string $type, string $text, ?string $detail = null): void
{
    $_SESSION['flash'] = ['type' => $type, 'text' => $text, 'detail' => $detail];
}

/** 读取并清除一次性提示 */
function take_flash(): ?array
{
    if (empty($_SESSION['flash'])) {
        return null;
    }
    $f = $_SESSION['flash'];
    unset($_SESSION['flash']);
    return $f;
}

/**
 * 统一的 HTTP 请求封装（curl 优先，失败降级 stream）
 * 返回 ['status'=>int, 'body'=>string, 'json'=>array|null, 'error'=>string|null]
 */
function http_request(string $method, string $url, array $opt = []): array
{
    $body    = $opt['body'] ?? null;
    $headers = $opt['headers'] ?? [];
    $timeout = isset($opt['timeout']) ? (int) $opt['timeout'] : 15;

    $status    = 0;
    $raw       = '';
    $err       = null;
    $transport = 'curl';
    $started   = microtime(true);

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT        => $timeout,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_USERAGENT      => 'AuthLogin-PHP-Demo/1.0',
        ]);
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }
        $raw = curl_exec($ch);
        if ($raw === false) {
            $err = curl_error($ch) ?: 'cURL 执行失败';
            $raw = '';
        }
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
    } else {
        $transport = 'stream';
        $hdr       = '';
        foreach ($headers as $line) {
            $hdr .= $line . "\r\n";
        }
        $ctx = stream_context_create([
            'http' => [
                'method'        => $method,
                'header'        => $hdr,
                'timeout'       => $timeout,
                'content'       => $body ?? '',
                'ignore_errors' => true,
            ],
            'ssl' => [
                'verify_peer'      => true,
                'verify_peer_name' => true,
            ],
        ]);
        $raw = @file_get_contents($url, false, $ctx);
        if ($raw === false) {
            $err = 'file_get_contents 请求失败（allow_url_fopen 未开启或网络不通）';
            $raw = '';
        }
        $lines = $http_response_header ?? [];
        if (!empty($lines[0]) && preg_match('#\s(\d{3})\s#', (string) $lines[0], $m)) {
            $status = (int) $m[1];
        }
    }

    $log = $GLOBALS['__req_log'] ?? [];
    $log[] = [
        'method'    => $method,
        'url'       => $url,
        'status'    => $status,
        'ms'        => (int) round((microtime(true) - $started) * 1000),
        'transport' => $transport,
        'error'     => $err,
    ];
    $GLOBALS['__req_log'] = $log;
    // 同时写进会话：这样 302 跳转之后，页面上还能看到刚才这次换 token 的过程
    $sessLog   = $_SESSION['req_log'] ?? [];
    $sessLog[] = end($log);
    $_SESSION['req_log'] = array_slice($sessLog, -12);

    $json = null;
    if ($raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            $json = $decoded;
        }
    }

    return ['status' => $status, 'body' => $raw, 'json' => $json, 'error' => $err];
}

/* ---- OAuth 三个动作 ---- */

function oauth_authorize_url(array $cfg, string $redirectUri, string $state): string
{
    $q = http_build_query([
        'client_id'    => $cfg['client_id'],
        'redirect_uri' => $redirectUri,
        'scope'        => $cfg['scope'],
        'state'        => $state,
    ]);
    return rtrim((string) $cfg['origin'], '/') . '/oauth/authorize?' . $q;
}

function oauth_exchange_token(array $cfg, string $code, string $redirectUri): array
{
    return http_request('POST', rtrim((string) $cfg['origin'], '/') . '/oauth/token', [
        'headers' => [
            'Content-Type: application/x-www-form-urlencoded',
            'Accept: application/json',
        ],
        'body' => http_build_query([
            'grant_type'    => 'authorization_code',
            'code'          => $code,
            'client_id'     => $cfg['client_id'],
            'client_secret' => $cfg['client_secret'],
            'redirect_uri'  => $redirectUri,
        ]),
    ]);
}

function oauth_userinfo(array $cfg, string $token): array
{
    return http_request('GET', rtrim((string) $cfg['origin'], '/') . '/oauth/userinfo', [
        'headers' => [
            'Authorization: Bearer ' . $token,
            'Accept: application/json',
        ],
    ]);
}

function oauth_revoke(array $cfg, string $token): array
{
    return http_request('POST', rtrim((string) $cfg['origin'], '/') . '/oauth/revoke', [
        'headers' => [
            'Content-Type: application/json',
            'Accept: application/json',
        ],
        'body' => json_encode([
            'token'         => $token,
            'client_id'     => $cfg['client_id'],
            'client_secret' => $cfg['client_secret'],
        ]),
    ]);
}

/* ==========================================================================
   三、会话初始化
   ========================================================================== */

if (PHP_VERSION_ID >= 70300) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => is_https(),
    ]);
} else {
    session_set_cookie_params(0, '/; samesite=Lax', '', is_https(), true);
}
@session_name('ALPHP');
@session_start();

$GLOBALS['__req_log'] = $GLOBALS['__req_log'] ?? [];

/* ==========================================================================
   四、路由
   ========================================================================== */

$action = isset($_GET['action']) ? (string) $_GET['action'] : 'home';
$self   = base_url();
$ru     = redirect_uri($CONFIG);

switch ($action) {

    /* ---------------------------------------------------------------
       发起登录：生成 state，跳转到认证中心授权页
       --------------------------------------------------------------- */
    case 'login':
        if (!is_configured($CONFIG)) {
            flash('err', '还没配置 client_id / client_secret', '请在同目录新建 config.php 填入应用凭证，格式见下方示例。');
            go($self);
        }
        $state = bin2hex(random_bytes(16));
        $_SESSION['oauth_state']   = $state;
        $_SESSION['oauth_started'] = time();
        go(oauth_authorize_url($CONFIG, $ru, $state));
        break;

    /* ---------------------------------------------------------------
       回调：校验 state → 换 token → 取用户信息
       --------------------------------------------------------------- */
    case 'callback':
        // ① 用户点了「拒绝」
        if (!empty($_GET['error'])) {
            $errCode = (string) $_GET['error'];
            flash('err', '授权被拒绝或失败', $errCode . (!empty($_GET['error_description']) ? '：' . $_GET['error_description'] : ''));
            go($self);
        }

        // ② state 校验（防 CSRF）
        $state     = isset($_GET['state']) ? (string) $_GET['state'] : '';
        $saved     = isset($_SESSION['oauth_state']) ? (string) $_SESSION['oauth_state'] : '';
        $startedAt = isset($_SESSION['oauth_started']) ? (int) $_SESSION['oauth_started'] : 0;

        if ($saved === '' || $state === '' || !hash_equals($saved, $state)) {
            flash('err', 'state 校验失败', '可能是回调链接被重复打开，或你在另一个标签页重新发起了登录。请回到首页重新点登录。');
            go($self);
        }
        if ($startedAt > 0 && time() - $startedAt > 600) {
            unset($_SESSION['oauth_state'], $_SESSION['oauth_started']);
            flash('err', '登录超时', '发起登录到回调超过 10 分钟，已被丢弃。请重新登录。');
            go($self);
        }
        unset($_SESSION['oauth_state'], $_SESSION['oauth_started']);

        // ③ 参数检查
        $code = isset($_GET['code']) ? trim((string) $_GET['code']) : '';
        if ($code === '') {
            flash('err', '回调缺少 code 参数', '请直接从首页点「登录」发起，不要手动拼回调地址。');
            go($self);
        }

        // ④ code 换 access_token（服务端请求，带 secret）
        $res = oauth_exchange_token($CONFIG, $code, $ru);
        if ($res['error'] !== null) {
            flash('err', '请求认证中心失败', $res['error']);
            go($self);
        }
        if ($res['status'] !== 200 || empty($res['json']['access_token'])) {
            $d = $res['json']['error_description'] ?? $res['json']['error'] ?? $res['body'];
            flash('err', '换取 token 失败（HTTP ' . $res['status'] . '）', (string) $d);
            go($self);
        }
        $token = (string) $res['json']['access_token'];

        // ⑤ 用 token 取用户信息
        $me = oauth_userinfo($CONFIG, $token);
        if ($me['status'] !== 200 || empty($me['json']['id'])) {
            flash('err', '获取用户信息失败（HTTP ' . $me['status'] . '）', (string) ($me['body'] ?: '无响应'));
            go($self);
        }

        // ⑥ 落会话（演示用：真实项目请在自己的 users 表里按 id 建立关联）
        $_SESSION['al'] = [
            'user'       => $me['json'],
            'token'      => $token,
            'scope'      => $res['json']['scope'] ?? '',
            'expires_at' => time() + (int) ($res['json']['expires_in'] ?? 0),
            'login_at'   => time(),
            'raw_token'  => $res['json'],
        ];

        flash('ok', '登录成功', '已用授权码换到 access_token，并成功取到用户信息。');
        go($self);
        break;

    /* ---------------------------------------------------------------
       刷新资料：验证 token 是否还有效
       --------------------------------------------------------------- */
    case 'refresh':
        if (empty($_SESSION['al']['token'])) {
            go($self);
        }
        $token = (string) $_SESSION['al']['token'];
        $me    = oauth_userinfo($CONFIG, $token);
        if ($me['status'] === 200 && !empty($me['json']['id'])) {
            $_SESSION['al']['user'] = $me['json'];
            flash('ok', '资料已刷新', 'token 有效，用户信息已更新为最新。');
        } else {
            unset($_SESSION['al']);
            flash('err', 'token 已失效（HTTP ' . $me['status'] . '）', '可能已过期、被撤销，或账号被封禁。请重新登录。');
        }
        go($self);
        break;

    /* ---------------------------------------------------------------
       解除授权：调用 /oauth/revoke 并清掉本地会话
       --------------------------------------------------------------- */
    case 'revoke':
        if (!empty($_SESSION['al']['token'])) {
            $r = oauth_revoke($CONFIG, (string) $_SESSION['al']['token']);
            unset($_SESSION['al']);
            if ($r['status'] === 200) {
                flash('ok', '已解除授权', 'access_token 已在认证中心作废，现在 /oauth/userinfo 会返回 401。');
            } else {
                flash('warn', '本地会话已清除，但撤销请求失败（HTTP ' . $r['status'] . '）', (string) ($r['body'] ?: $r['error']));
            }
        }
        go($self);
        break;

    /* ---------------------------------------------------------------
       退出（只清本地会话，不影响认证中心的登录态）
       --------------------------------------------------------------- */
    case 'logout':
        unset($_SESSION['al']);
        flash('ok', '已退出本地会话', '认证中心那边的登录态还在，再点登录会直接回到授权页。');
        go($self);
        break;

    /* ---------------------------------------------------------------
       首页
       --------------------------------------------------------------- */
    default:
        break;
}

/* ==========================================================================
   五、渲染
   ========================================================================== */

$flash  = take_flash();
$al     = $_SESSION['al'] ?? null;
$user   = $al['user'] ?? null;
$logs   = $GLOBALS['__req_log'] ?: ($_SESSION['req_log'] ?? []);
$origin = rtrim((string) $CONFIG['origin'], '/');

$curlOk    = function_exists('curl_init');
$fopenOk   = (bool) ini_get('allow_url_fopen');
$configured = is_configured($CONFIG);

/* ---- 组装页面 ---- */

$badge = $user ? '<span class="badge ok">已登录</span>' : '<span class="badge">未登录</span>';

$flashHtml = '';
if ($flash) {
    $cls = $flash['type'] === 'ok' ? 'ok' : ($flash['type'] === 'warn' ? 'warn' : 'err');
    $flashHtml = '<div class="alert ' . $cls . '"><strong>' . e($flash['text']) . '</strong>'
        . ($flash['detail'] ? '<div class="detail">' . e($flash['detail']) . '</div>' : '')
        . '</div>';
}

$configWarn = '';
if (!$configured) {
    $configWarn = '<div class="alert warn"><strong>还没配置好应用凭证</strong>'
        . '<div class="detail">在同目录新建 <code>config.php</code>，内容如下（把两个值换成后台「应用管理」里给你的）：</div>'
        . '<pre class="dump" style="margin-top:10px">&lt;?php'
        . "\n" . 'return ['
        . "\n" . '  &#039;client_id&#039;     =&gt; &#039;al_你的ClientID&#039;,'
        . "\n" . '  &#039;client_secret&#039; =&gt; &#039;als_你的ClientSecret&#039;,'
        . "\n" . '];</pre>'
        . '<div class="detail">建好后刷新本页，再把上面的回调地址填进后台白名单。</div></div>';
}

if ($user) {
    $expireText = !empty($al['expires_at'])
        ? date('Y-m-d H:i:s', (int) $al['expires_at']) . '（约 ' . max(0, (int) round(((int) $al['expires_at'] - time()) / 86400)) . ' 天后）'
        : '未知';
    $loginText = !empty($al['login_at']) ? date('Y-m-d H:i:s', (int) $al['login_at']) : '-';
    $avatar = (string) ($user['avatar'] ?? '');

    $displayName = (string) ($user['name'] ?? $user['display_name'] ?? $user['username'] ?? '?');
    // mbstring 不是所有虚拟主机都装了，缺失时退回正则
    if (function_exists('mb_substr')) {
        $initial = mb_substr($displayName, 0, 1, 'UTF-8');
    } elseif (preg_match('/^./us', $displayName, $m)) {
        $initial = $m[0];
    } else {
        $initial = substr($displayName, 0, 1);
    }

    $nameEsc  = e($displayName);
    $emailEsc = e((string) ($user['email'] ?? '（未授权 email scope）'));

    $avatarHtml = $avatar !== ''
        ? '<img class="avatar" src="' . e($avatar) . '" alt="avatar" referrerpolicy="no-referrer">'
        : '<div class="avatar fallback">' . e($initial) . '</div>';

    $rows = [
        '用户 ID'        => (string) ($user['id'] ?? '-'),
        '用户名'         => (string) ($user['username'] ?? '-'),
        '显示名'         => (string) ($user['name'] ?? $user['display_name'] ?? '-'),
        '邮箱'           => (string) ($user['email'] ?? '（未授权 email scope）'),
        '邮箱已验证'     => !empty($user['email_verified']) ? '是' : '否',
        '注册时间'       => !empty($user['created_at']) ? (string) $user['created_at'] : '-',
        '授予的 scope'   => (string) ($al['scope'] ?? '-'),
        'access_token'   => substr((string) $al['token'], 0, 14) . '…' . substr((string) $al['token'], -6),
        'token 过期时间' => $expireText,
        '本次登录时间'   => $loginText,
    ];
    $rowHtml = '';
    foreach ($rows as $k => $v) {
        $rowHtml .= '<tr><th>' . e($k) . '</th><td>' . e($v) . '</td></tr>';
    }

    $mainHtml = <<<HTML
<div class="card">
  <div class="user-head">
    {$avatarHtml}
    <div class="user-meta">
      <h2>{$nameEsc}</h2>
      <p>{$emailEsc}</p>
      <p class="muted">用 OAuth 2.0 授权码模式接入成功，以下数据全部来自 <code>/oauth/userinfo</code></p>
    </div>
  </div>
  <table class="kv">{$rowHtml}</table>
  <div class="actions">
    <a class="btn" href="{$self}?action=refresh">刷新资料（验证 token）</a>
    <a class="btn ghost" href="{$self}?action=revoke" onclick="return confirm('确定解除授权？撤销后该 token 立即失效。');">解除授权</a>
    <a class="btn ghost" href="{$self}?action=logout">退出本地会话</a>
  </div>
</div>
HTML;
} else {
    $mainHtml = <<<HTML
<div class="card center">
  <div class="hero-icon">🔐</div>
  <h2>还没有登录</h2>
  <p class="muted">点击下面的按钮，会跳转到认证中心完成授权，然后带着 <code>code</code> 回到本页换取用户信息。</p>
  <a class="btn primary big" href="{$self}?action=login">用 Auth Login 登录</a>
  <p class="tiny">没有后端也能跑——本页就是后端，全部在 PHP 里完成换 token。</p>
</div>
HTML;
}

$originEsc = e($origin);
$ruEsc     = e($ru);
$cidShort  = $configured ? e(substr(trim((string) $CONFIG['client_id']), 0, 12)) . '…' : '（未配置）';
$scopeEsc  = e((string) $CONFIG['scope']);

$envHtml = '<span class="' . ($configured ? 'dot ok' : 'dot err') . '"></span>凭证'
    . ' · <span class="' . ($curlOk ? 'dot ok' : 'dot warn') . '"></span>' . ($curlOk ? 'cURL' : '无 cURL（降级 stream）')
    . ' · <span class="' . ($fopenOk || $curlOk ? 'dot ok' : 'dot err') . '"></span>网络请求'
    . ' · <span class="' . (is_https() ? 'dot ok' : 'dot warn') . '"></span>' . (is_https() ? 'HTTPS' : 'HTTP（生产环境必须 HTTPS）')
    . ' · PHP ' . e(PHP_VERSION);

/* 请求日志 */
$logHtml = '';
if ($CONFIG['debug']) {
    $items = '';
    foreach ($logs as $l) {
        $st = (int) $l['status'];
        $stCls = $st >= 200 && $st < 300 ? 'ok' : ($st === 0 ? 'err' : 'warn');
        $items .= '<li><span class="pill ' . $stCls . '">' . ($st ?: 'ERR') . '</span>'
            . '<code>' . e($l['method'] . ' ' . $l['url']) . '</code>'
            . '<span class="ms">' . (int) $l['ms'] . 'ms · ' . e($l['transport']) . '</span>'
            . ($l['error'] ? '<div class="err-line">' . e($l['error']) . '</div>' : '')
            . '</li>';
    }
    if ($items === '') {
        $items = '<li class="muted">本次页面没有发出网络请求（只有点登录、回调、刷新、撤销时才会有）</li>';
    }
    $logHtml = '<div class="card"><h3>请求日志</h3><ul class="logs">' . $items . '</ul></div>';

    if ($user) {
        $logHtml .= '<div class="card"><h3>会话里的原始数据</h3><pre class="dump">'
            . e(json_encode($al, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES))
            . '</pre></div>';
    }
}

$appName = e((string) $CONFIG['app_name']);

$page = <<<HTML
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{$appName} · Auth Login 接入测试</title>
<style>
:root{
  --bg:#0b1020; --bg2:#121a33; --card:rgba(255,255,255,.045);
  --line:rgba(255,255,255,.09); --txt:#e9edf7; --muted:#94a3b8; --muted2:#64748b;
  --acc:#6366f1; --acc2:#22d3ee; --ok:#34d399; --err:#fb7185; --warn:#fbbf24;
}
*{box-sizing:border-box}
body{
  margin:0;padding:0;min-height:100vh;color:var(--txt);
  font:15px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;
  background:
    radial-gradient(900px 500px at 12% -8%,rgba(99,102,241,.30),transparent 60%),
    radial-gradient(800px 500px at 88% 0%,rgba(34,211,238,.20),transparent 55%),
    linear-gradient(180deg,var(--bg),var(--bg2));
  background-attachment:fixed;
  padding:0 16px 64px;
}
.wrap{max-width:880px;margin:0 auto}
header.top{display:flex;align-items:center;gap:12px;padding:22px 0 18px;flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:16px;letter-spacing:.2px}
.logo .mk{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;
  background:linear-gradient(135deg,var(--acc),var(--acc2));font-size:16px;box-shadow:0 8px 24px rgba(99,102,241,.35)}
.spacer{flex:1}
.env{font-size:12px;color:var(--muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.dot{width:7px;height:7px;border-radius:50%;display:inline-block;margin-left:6px}
.dot.ok{background:var(--ok);box-shadow:0 0 8px var(--ok)}
.dot.err{background:var(--err);box-shadow:0 0 8px var(--err)}
.dot.warn{background:var(--warn)}
.badge{font-size:11.5px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
.badge.ok{color:#a7f3d0;border-color:rgba(52,211,153,.45);background:rgba(52,211,153,.10)}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px 20px;margin-bottom:16px;
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
.card h2{margin:0 0 6px;font-size:19px}
.card h3{margin:0 0 12px;font-size:14px;color:var(--muted);font-weight:600;letter-spacing:.4px;text-transform:uppercase}
.card.center{text-align:center;padding:38px 20px}
.hero-icon{font-size:40px;margin-bottom:6px}
.muted{color:var(--muted)}
.tiny{font-size:12.5px;color:var(--muted2);margin-top:14px}
code{font-family:"SF Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12.8px;
  background:rgba(255,255,255,.07);padding:2px 6px;border-radius:6px;word-break:break-all}
.btn{display:inline-block;padding:10px 16px;border-radius:11px;border:1px solid rgba(255,255,255,.14);
  background:rgba(255,255,255,.07);color:var(--txt);text-decoration:none;font-size:13.5px;font-weight:600;
  transition:.18s;cursor:pointer;margin:4px 8px 4px 0}
.btn:hover{background:rgba(255,255,255,.13);transform:translateY(-1px)}
.btn.primary{background:linear-gradient(135deg,var(--acc),#818cf8);border-color:transparent;
  box-shadow:0 10px 28px rgba(99,102,241,.35)}
.btn.primary:hover{box-shadow:0 14px 34px rgba(99,102,241,.45)}
.btn.big{padding:13px 30px;font-size:15px;margin-top:16px}
.btn.ghost{background:transparent}
.actions{margin-top:16px;padding-top:16px;border-top:1px solid var(--line)}
.user-head{display:flex;gap:14px;align-items:center;margin-bottom:18px}
.avatar{width:54px;height:54px;border-radius:16px;object-fit:cover;border:1px solid var(--line);flex:none}
.avatar.fallback{display:grid;place-items:center;font-size:22px;font-weight:800;
  background:linear-gradient(135deg,var(--acc),var(--acc2));color:#fff}
.user-meta h2{margin:0 0 2px;font-size:19px}
.user-meta p{margin:0;font-size:13px;color:var(--muted)}
.user-meta p.muted{font-size:12.5px;color:var(--muted2);margin-top:6px}
table.kv{width:100%;border-collapse:collapse;font-size:13.5px}
table.kv th,table.kv td{padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06);text-align:left;vertical-align:top}
table.kv th{width:132px;color:var(--muted);font-weight:500;white-space:nowrap}
table.kv td{word-break:break-all}
table.kv tr:last-child th,table.kv tr:last-child td{border-bottom:none}
.alert{border-radius:14px;padding:13px 16px;margin-bottom:14px;font-size:13.5px;border:1px solid}
.alert.ok{background:rgba(52,211,153,.10);border-color:rgba(52,211,153,.35);color:#bbf7d0}
.alert.err{background:rgba(251,113,133,.10);border-color:rgba(251,113,133,.35);color:#fecdd3}
.alert.warn{background:rgba(251,191,36,.09);border-color:rgba(251,191,36,.32);color:#fde68a}
.alert .detail{margin-top:5px;font-size:12.5px;opacity:.9;word-break:break-word}
ul.logs{list-style:none;margin:0;padding:0;font-size:12.8px}
ul.logs li{padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06);display:flex;gap:9px;align-items:baseline;flex-wrap:wrap}
ul.logs li:last-child{border-bottom:none}
.pill{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;flex:none}
.pill.ok{background:rgba(52,211,153,.16);color:#6ee7b7}
.pill.warn{background:rgba(251,191,36,.16);color:#fcd34d}
.pill.err{background:rgba(251,113,133,.16);color:#fda4af}
.ms{margin-left:auto;color:var(--muted2);font-size:12px}
.err-line{width:100%;color:#fda4af;font-size:12px}
pre.dump{background:rgba(0,0,0,.35);border:1px solid var(--line);border-radius:12px;padding:14px;
  overflow:auto;font-size:12.3px;line-height:1.6;max-height:340px;color:#c7d2fe;margin:0}
.copy-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}
.copy-row code{flex:1;min-width:220px;padding:9px 11px;background:rgba(0,0,0,.30)}
footer.ft{text-align:center;color:var(--muted2);font-size:12px;padding:20px 0 0}
@media(max-width:600px){
  .card{padding:16px;border-radius:15px}
  .user-head{flex-direction:row}
  .avatar{width:46px;height:46px;border-radius:13px}
  table.kv th{width:104px;font-size:12.5px}
  .btn{font-size:13px;padding:9px 13px}
  .btn.big{width:100%;text-align:center}
}
</style>
</head>
<body>
<div class="wrap">

  <header class="top">
    <div class="logo"><span class="mk">🔐</span><span>{$appName}</span></div>
    <div class="spacer"></div>
    {$badge}
  </header>

  <div class="env">{$envHtml}</div>
  <div style="height:14px"></div>

  {$configWarn}
  {$flashHtml}

  <div class="card">
    <h3>回调地址（填进后台「回调地址白名单」，必须一模一样）</h3>
    <div class="copy-row">
      <code id="cb">{$ruEsc}</code>
      <button class="btn" type="button" onclick="copyCb()">复制</button>
    </div>
    <p class="tiny">认证中心：<code>{$originEsc}</code> · Client ID：<code>{$cidShort}</code> · scope：<code>{$scopeEsc}</code></p>
  </div>

  {$mainHtml}
  {$logHtml}

  <footer class="ft">这只是接入测试页，用来验证你与应用配置是否正确。跑通后把逻辑搬进你自己的项目即可。</footer>
</div>
<script>
function copyCb(){
  var t = document.getElementById('cb').textContent;
  var done = function(){ var b = event.target; var o = b.textContent; b.textContent = '已复制'; setTimeout(function(){ b.textContent = o; }, 1200); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(done, function(){ prompt('手动复制：', t); });
  } else {
    var ta = document.createElement('textarea');
    ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch(e) { prompt('手动复制：', t); }
    document.body.removeChild(ta);
  }
}
</script>
</body>
</html>
HTML;

header('Content-Type: text/html; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
echo $page;
