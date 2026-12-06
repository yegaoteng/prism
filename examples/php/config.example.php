<?php
/**
 * 把这个文件复制成 config.php，然后填上你自己的值。
 * config.php 不要提交到 Git，也不要放在能被公网直接访问的地方（虽然它是 PHP，不会被下载）。
 */

return [
    // 认证中心地址，末尾不要带 /
    // 如果你在 wrangler.toml 里配了 SITE_URL，就填那个；否则填你 Worker 的域名
    'origin' => 'https://auth.example.com',

    // 后台「应用管理」→ 新建应用 后拿到的两个值
    'client_id'     => 'al_你的ClientID',
    'client_secret' => 'als_你的ClientSecret',

    // 回调地址。留空会自动取「当前访问的本文件地址 + ?action=callback」
    // 想固定下来就在这里写死，注意必须和后台白名单一模一样
    'redirect_uri' => '',

    // 申请的权限，空格分隔：profile / email / user
    'scope' => 'profile email user',

    // 页面左上角显示的名字
    'app_name' => '我的项目',

    // 生产环境建议设为 false，隐藏「请求日志」和「原始数据」两块调试区
    'debug' => true,
];