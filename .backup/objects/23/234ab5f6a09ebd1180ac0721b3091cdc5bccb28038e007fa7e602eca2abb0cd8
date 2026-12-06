#!/bin/bash
# ============================================================================
#  auth.php 的端到端测试
#
#  用法：  bash test.sh
#  依赖：  php（7.4+）、curl、python3
#
#  它会自动：起一个假认证中心（mock-auth-server.py）+ 一个 PHP 内置服务器，
#  然后用 curl 跑完 44 个断言。不会碰你的真实 config.php。
# ============================================================================

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORK=/tmp/al-php-test
PHP_PORT=8901
MOCK_PORT=8900
B="http://127.0.0.1:${PHP_PORT}/auth.php"
M="http://127.0.0.1:${MOCK_PORT}"

cleanup() {
  pkill -f "127.0.0.1:${PHP_PORT}" >/dev/null 2>&1
  pkill -f "mock-auth-server.py" >/dev/null 2>&1
  sleep 0.5
}
trap cleanup EXIT

if ! command -v php >/dev/null 2>&1; then
  echo "需要 php，请先安装"; exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "需要 python3（用来跑假认证中心）"; exit 1
fi

echo "== 准备测试环境 =="
cleanup
rm -rf "$WORK"; mkdir -p "$WORK"
cp "$DIR/auth.php" "$WORK/auth.php"
cat > "$WORK/config.php" <<'PHPEOF'
<?php
return [
  'origin'        => 'http://127.0.0.1:8900',
  'client_id'     => 'al_testclient',
  'client_secret' => 'sk_testsecret',
  'redirect_uri'  => 'http://127.0.0.1:8901/auth.php?action=callback',
  'scope'         => 'profile email user',
  'app_name'      => 'PHP 接入测试',
  'debug'         => true,
];
PHPEOF

(cd "$WORK" && php -d opcache.enable=0 -d opcache.enable_cli=0 -d opcache.revalidate_freq=0 \
  -S "127.0.0.1:${PHP_PORT}" >/tmp/al-php-test/php.log 2>&1 &)
(cd "$DIR" && python3 mock-auth-server.py >/tmp/al-php-test/mock.log 2>&1 &)
sleep 2

if ! curl -s -o /dev/null "$B"; then
  echo "PHP 服务没起来，看 /tmp/al-php-test/php.log"; exit 1
fi
if ! curl -s -o /dev/null "$M/_restore"; then
  echo "mock 服务没起来，看 /tmp/al-php-test/mock.log"; exit 1
fi

pass=0; fail=0
ck(){ if [ "$2" = "$3" ]; then echo "  PASS $1"; pass=$((pass+1)); else echo "  FAIL $1 (want=$3 got=$2)"; fail=$((fail+1)); fi; }
has(){ if grep -q -- "$1" <<<"$2"; then echo 1; else echo 0; fi; }
hasnt(){ if grep -q -- "$1" <<<"$2"; then echo 0; else echo 1; fi; }
getstate(){ sed -E 's/.*state=([a-f0-9]+).*/\1/' <<<"$1"; }

echo "== 1. 未登录首页 =="
J=/tmp/t1.txt; rm -f $J
P=$(curl -s -c $J -b $J "$B")
ck "显示未登录卡片"       "$(has '还没有登录' "$P")" 1
ck "展示回调地址"         "$(has 'action=callback' "$P")" 1
ck "展示 origin"          "$(has '127.0.0.1:8900' "$P")" 1
ck "有登录按钮"           "$(has 'action=login' "$P")" 1
ck "凭证已配置(无警告)"   "$(hasnt '还没配置好应用凭证' "$P")" 1
ck "无 PHP 报错"          "$(grep -ciE 'Warning:|Notice:|Fatal error|Deprecated:' <<<"$P")" 0
ck "无未替换占位符"       "$(grep -c '{\$' <<<"$P")" 0

echo "== 2. 发起登录跳转 =="
L=$(curl -s -c $J -b $J -o /dev/null -D - "$B?action=login" | grep -i '^location' | tr -d '\r')
S=$(getstate "$L")
ck "跳转 /oauth/authorize" "$(has '/oauth/authorize' "$L")" 1
ck "state 32 位 hex"       "${#S}" 32
ck "client_id 正确"        "$(has 'client_id=al_testclient' "$L")" 1
ck "scope 正确"            "$(has 'scope=profile+email+user' "$L")" 1
ck "redirect_uri 已编码"   "$(has 'redirect_uri=http%3A%2F%2F127.0.0.1%3A8901' "$L")" 1

echo "== 3. 回调换 token =="
curl -s -c $J -b $J -o /dev/null "$B?action=callback&code=CODE_abc123&state=$S"
P=$(curl -s -c $J -b $J "$B")
ck "登录成功提示"        "$(has '登录成功' "$P")" 1
ck "显示用户名"          "$(has '🐾Seal' "$P")" 1
ck "显示邮箱"            "$(has 'seal@example.com' "$P")" 1
ck "显示用户 ID 42"      "$(has '>42<' "$P")" 1
ck "token 已脱敏"        "$(has 'al_mocktoken0' "$P")" 1
ck "scope 回显"          "$(has 'profile email user' "$P")" 1
ck "已登录徽标"          "$(has '已登录' "$P")" 1
ck "日志保留换 token"    "$(has 'oauth/token' "$P")" 1
ck "日志保留 userinfo"   "$(has 'oauth/userinfo' "$P")" 1
ck "日志显示 200"        "$(has 'pill ok' "$P")" 1
ck "原始数据区存在"      "$(has '会话里的原始数据' "$P")" 1
ck "无 PHP 报错"         "$(grep -ciE 'Warning:|Notice:|Fatal error|Deprecated:' <<<"$P")" 0

echo "== 4. 刷新资料 =="
curl -s -c $J -b $J -o /dev/null "$B?action=refresh"
P=$(curl -s -c $J -b $J "$B")
ck "刷新成功提示"  "$(has '资料已刷新' "$P")" 1
ck "仍处登录态"    "$(has '已登录' "$P")" 1

echo "== 5. state 校验失败 =="
K=/tmp/t2.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=callback&code=x&state=deadbeef"
P=$(curl -s -c $K -b $K "$B")
ck "拒绝错误 state" "$(has 'state 校验失败' "$P")" 1

echo "== 6. 缺 code =="
K=/tmp/t3.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=login"
S2=$(getstate "$(curl -s -c $K -b $K -o /dev/null -D - "$B?action=login" | grep -i '^location' | tr -d '\r')")
curl -s -c $K -b $K -o /dev/null "$B?action=callback&state=$S2"
P=$(curl -s -c $K -b $K "$B")
ck "提示缺少 code" "$(has '回调缺少 code' "$P")" 1

echo "== 7. 用户拒绝授权 =="
K=/tmp/t4.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=callback&error=access_denied"
P=$(curl -s -c $K -b $K "$B")
ck "提示授权被拒" "$(has '授权被拒绝或失败' "$P")" 1

echo "== 8. 撤销授权 =="
curl -s -c $J -b $J -o /dev/null "$B?action=revoke"
P=$(curl -s -c $J -b $J "$B")
ck "撤销成功提示" "$(has '已解除授权' "$P")" 1
ck "回到未登录"   "$(has '还没有登录' "$P")" 1

echo "== 9. token 被动失效 401 =="
K=/tmp/t5.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=login"
S3=$(getstate "$(curl -s -c $K -b $K -o /dev/null -D - "$B?action=login" | grep -i '^location' | tr -d '\r')")
curl -s -c $K -b $K -o /dev/null "$B?action=callback&code=CODE_abc123&state=$S3"
curl -s -o /dev/null "$M/_revoke"
curl -s -c $K -b $K -o /dev/null "$B?action=refresh"
P=$(curl -s -c $K -b $K "$B")
ck "检测到 401 失效" "$(has 'token 已失效（HTTP 401）' "$P")" 1
ck "失效后未登录"    "$(has '还没有登录' "$P")" 1
curl -s -o /dev/null "$M/_restore"

echo "== 10. 退出本地会话 =="
curl -s -c $J -b $J -o /dev/null "$B?action=logout"
P=$(curl -s -c $J -b $J "$B")
ck "退出提示" "$(has '已退出本地会话' "$P")" 1

echo "== 11. client_secret 错误 =="
cp /tmp/al-php-test/config.php /tmp/al-php-test/config.bak
sed -i 's/sk_testsecret/sk_wrongsecret/' /tmp/al-php-test/config.php
K=/tmp/t6.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=login"
S4=$(getstate "$(curl -s -c $K -b $K -o /dev/null -D - "$B?action=login" | grep -i '^location' | tr -d '\r')")
curl -s -c $K -b $K -o /dev/null "$B?action=callback&code=CODE_abc123&state=$S4"
P=$(curl -s -c $K -b $K "$B")
ck "未建立登录态"   "$(grep -c '还没有登录' <<<"$P")" 1
ck "错误详情可见"   "$(grep -c 'client_secret 不正确' <<<"$P")" 1
ck "失败后无 token" "$(grep -c 'al_mocktoken' <<<"$P")" 0
cp /tmp/al-php-test/config.bak /tmp/al-php-test/config.php
rm -f /tmp/al-php-test/config.bak

echo "== 12. 无效 code =="
K=/tmp/t7.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=login"
S5=$(getstate "$(curl -s -c $K -b $K -o /dev/null -D - "$B?action=login" | grep -i '^location' | tr -d '\r')")
curl -s -c $K -b $K -o /dev/null "$B?action=callback&code=BADCODE&state=$S5"
P=$(curl -s -c $K -b $K "$B")
ck "无效 code 被拒绝" "$(has '授权码无效' "$P")" 1

echo "== 13. 未配置凭证 =="
mv /tmp/al-php-test/config.php /tmp/al-php-test/config.off
K=/tmp/t8.txt; rm -f $K
P=$(curl -s -c $K -b $K "$B")
ck "提示未配置"       "$(has '还没配置好应用凭证' "$P")" 1
ck "凭证指示灯为红"   "$(has 'dot err' "$P")" 1
ck "给出 config 示例" "$(has 'al_你的ClientID' "$P")" 1
LOC=$(curl -s -c $K -b $K -o /dev/null -D - "$B?action=login" | grep -i '^location' | tr -d '\r')
ck "未配置时不跳转认证中心" "$(hasnt 'oauth/authorize' "$LOC")" 1
P=$(curl -s -c $K -b $K "$B")
ck "登录被拦截并提示" "$(has '还没配置 client_id / client_secret' "$P")" 1
mv /tmp/al-php-test/config.off /tmp/al-php-test/config.php

echo "== 14. 未登录直接访问 callback =="
K=/tmp/t9.txt; rm -f $K
curl -s -c $K -b $K -o /dev/null "$B?action=callback&code=CODE_abc123"
P=$(curl -s -c $K -b $K "$B")
ck "无 state 时拒绝" "$(has 'state 校验失败' "$P")" 1

echo
echo "RESULT pass=$pass fail=$fail"