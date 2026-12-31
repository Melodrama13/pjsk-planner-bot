# pjsk-planner-bot

面向 QQ 群聊与私聊的 PJSK 统计截图机器人。Bot 通过 OneBot WebSocket 接收命令，用 Playwright 打开 `pjsk-planner`，触发网站已有的导出功能，再将结果转换为 JPEG 发送回当前会话。

## 功能

- 基于网站**单面板模式**（`?panel=...` + `window.pjskSetSinglePanel`）：只挂载当前指令所需模块，单页复用、大幅降低内存占用。
- 覆盖卡牌、节日、记录、配队、花色、乐曲以及**活动详情 / 本期纪录 / 查先例**（纯规则结构化快捷查询，无需 AI）。
- 支持网站最新多维视图：**团分统计**（`角色 团体` / `角色 花色` / `花色 团体` 空格二维参数）、**花色技能统计**（`/花色技能`，默认卡面，支持 `花色`/`技能`/`文字`）、**节日人选**（`年份`/`团体`/`角色`/`文字` 四种互斥模式与稀有度）、**书下轮次统计**（歌名与四轴高亮）。
- `/活动详情` 与 `/本期纪录` 同时支持活动编号（`231`）与系列简称（`桃3混`、`mfy6`、`志步3箱`、`LNWL1`）。
- 支持导出倍率覆写（`PJSK_EXPORT_SCALE` 或调用参数 `scale: 0.5 ~ 2`）、失败弹窗快速捕获与缺图告警拦截（`PARTIAL_CAPTURE`）。
- 支持**本地媒体自动落盘缓存**（Read-Through Cache）：命中本地 `cards/` / `songs/` 时直接返回，缺失时拉取远端校验并原子落盘，后续请求零回源。
- `/help` 使用 QQ 合并转发展示主要命令；不支持合并转发的 OneBot 实现会自动改发普通消息。
- 只响应本项目已知的命令或分类前缀；其他 Bot 的陌生 `/命令` 会被静默忽略。
- 后台每 30 秒检查网站部署版本，部署变化后下一条命令自动换页。
- 临时 JPEG 在发送请求结束后删除，不长期保存在 `exports/`。

完整指令与外部 Bot 模块复用示例见 [COMMANDS.md](COMMANDS.md)。

## 快速部署

要求：Node.js 20 或更高版本、已登录 QQ 的 LLBot/LLOneBot，以及能够访问 `pjsk-planner` 的网络环境。

```powershell
git clone https://github.com/Melodrama13/pjsk-planner-bot.git
cd pjsk-planner-bot
npm install
npx playwright install chromium
Copy-Item .env.example .env
```

编辑 `.env`：

```env
ONEBOT_WS_URL=ws://127.0.0.1:3001
ONEBOT_ACCESS_TOKEN=替换为_LLBot_中配置的访问令牌
PJSK_PLANNER_URL=https://pjsk-planner.pages.dev
```

`ONEBOT_ACCESS_TOKEN` 是 LLBot 与 Bot 共同使用的 OneBot 鉴权令牌，不要提交到 Git。仓库已忽略 `.env`、日志、浏览器测试产物和临时截图。

启动：

```powershell
npm run check
npm start
```

看到 OneBot 已连接和两页预热完成后，在允许的群聊或私聊发送 `/状态`、`/help`。启动期间仍可收命令，但首次命令可能与后台预热争用网络和 CPU。

## LLBot / OneBot 配置

1. 在 LLBot 中启用 OneBot 11 WebSocket 服务端。
2. 监听地址通常为 `127.0.0.1:3001`，对应 `ws://127.0.0.1:3001`。
3. 在 LLBot 中设置访问令牌，并把同一值写入 `.env`。
4. 确保机器人 QQ 已加入目标群，且 LLBot 和本项目进程持续运行。

群聊中的 `/help` 优先调用 `send_group_forward_msg`。如果所用 OneBot 实现没有该 API，代码会自动回退为多条 `send_group_msg`；私聊帮助使用 `send_private_msg` 发送普通消息。

如果 WebSocket 已连接、`get_login_info` 能返回账号，但群信息或发送接口报 `Direct client not logged in`，需要在 LLBot WebUI 的登录页完成底层协议登录。普通 QQ 客户端在线或 WebUI 显示缓存账号信息，并不能证明 LLBot 的发送连接已恢复。二维码过期时由部署者刷新并用手机 QQ 扫码，之后再验证调试群的实际收发。

## 消息范围与调试群

LLBot 的 OneBot 消息事件同时包含 `group`（群聊）与 `private`（私聊）类型，私聊也可通过 `send_private_msg` 回复。此前私聊无响应是本项目只接收群事件导致的，并非 LLBot 不支持。现在可在 `.env` 独立配置：

```env
# all：所有群；allowlist：仅白名单群；disabled：关闭普通群
BOT_GROUP_MODE=all
BOT_ALLOWED_GROUP_IDS=

# disabled：关闭；admins：仅部署者；allowlist：部署者和私聊白名单；all：所有私聊
BOT_PRIVATE_MODE=disabled
BOT_ALLOWED_PRIVATE_USER_IDS=
```

默认保持“所有群可用、私聊关闭”。如果只想让指定群使用，可设 `BOT_GROUP_MODE=allowlist` 并用逗号填写 `BOT_ALLOWED_GROUP_IDS`。如果只想让部署者私聊，可设 `BOT_PRIVATE_MODE=admins`。

专用调试群配置：

```env
BOT_DEBUG_GROUP_ID=123456789

# 0：正常服务，但调试命令仍限定在该群；1：全部命令仅响应该调试群
BOT_DEBUG_MODE=0
```

调试群优先级最高：即使普通群模式为 `allowlist` 或 `disabled`，它仍可用。临时设为 `BOT_DEBUG_MODE=1` 后，其他群和所有私聊都会被静默忽略；调试结束改回 `0` 并重启 Bot。若启用独占调试模式却未填写调试群 ID，Bot 会拒绝启动，避免误响应其他会话。

## 预热与性能

默认启动行为：

- 启动一个长驻 Chromium BrowserContext；
- 打开并保留统计页、乐曲页，不为每条命令重新启动浏览器；
- 依据网站 JSON 构建并预载全部已发布卡面和曲绘；
- 自动使用相邻 `pjsk-planner/public/cards`、`public/songs` 的本地资源，缺失文件才回退远端；
- 执行一次不发送的 Anvo 铺满导出，使其曲绘与 Canvas 缓存提前就绪；
- 每 30 秒后台检查 `version.json`，新部署会在下一条命令自动启用。

可选配置：

```env
# 单面板导出倍率覆写（0.5 ~ 2；留空使用网站默认倍率）
PJSK_EXPORT_SCALE=

# auto：检测到本地媒体缓存时跳过远端全量预热；full：强制全量；none：关闭
PJSK_WARMUP_MEDIA_MODE=auto

# 纯远端线路可按需调整；失败资源默认额外重试 2 次
PJSK_WARMUP_ALL_MEDIA_CONCURRENCY=16
PJSK_WARMUP_ALL_MEDIA_TIMEOUT_MS=240000
PJSK_WARMUP_ALL_MEDIA_RETRIES=2

# 1：启动时预热 Anvo 铺满导出；0：关闭（启动更快，但第一次 /Anvo 较慢）
PJSK_WARMUP_ANVO=1
PJSK_WARMUP_ANVO_TIMEOUT_MS=125000

# 可选；默认自动探测与 Bot 同级的 pjsk-planner/public
PJSK_LOCAL_MEDIA_ROOT=C:\Users\你的用户名\pjsk-planner\public
# 1：本地缺失的卡面/曲绘拉取后自动原子写入本地目录，下次直接命中
PJSK_LOCAL_MEDIA_AUTO_SAVE=1

# 可选安全与排查项
# PJSK_IMAGE_DECODE_LIMIT=3
# PJSK_SINGLE_PANEL_WIDTH=1125
# PJSK_RENDER_TIMEOUT_MS=
PJSK_ALLOW_PARTIAL_CAPTURE=0
# CDP 网络统计默认关闭（开启会拖慢书下轮次等大面板导出）
PJSK_NETWORK_DIAGNOSTICS=0
PJSK_DEBUG_CONSOLE=0
# publicDataVersion 变化时自动从 R2 增量补齐缺失素材（分钟；0 关闭）
PJSK_MEDIA_SYNC_MINUTES=5

# 多 Bot 共存与远程/容器 LLBot 适配（均为可选）
# BOT_IMAGE_SEND_MODE=file 或 base64
BOT_IMAGE_SEND_MODE=file
# 由主 Bot 处理、这边忽略的指令（逗号或空格分隔）
BOT_IGNORE_COMMANDS=
# 外部群白名单 HTTP 接口（返回 { "groups": ["..."] }）与轮询秒数
BOT_GROUPS_URL=
BOT_GROUPS_SYNC_SECONDS=10
# 并发上限与断线后是否退出进程交由 systemd/PM2 重启
BOT_MAX_CONCURRENT_COMMANDS=8
BOT_EXIT_ON_DISCONNECT=0

# 仅自动识别自定义媒体域名失败时设置
PJSK_ASSET_BASE_URL=
```

媒体清单按当前已发布的卡片与歌曲动态生成，只包含实际存在的花前/花后变体；数量以启动日志和`/状态`为准。本地资源齐全时可直接读取本地文件，缺失文件回退远端；没有本地资源时需要全量下载，时间取决于网络线路。页面、全量媒体、Anvo Canvas 是互相独立的预热阶段：Anvo 超时只会显示“部分专项预热未完成”，不会再把已完成的页面和媒体缓存判为全部失败。

日志中的 `[render]` 会给出 `page reused/new`、各阶段毫秒数、响应数和传输量。启用本地媒体路由后，CDP 的 `transfer` 也会统计本地响应体大小，并不代表这些字节经过公网；以 `/状态` 中“本地媒体命中/回退”判断是否访问了远端。

### 管理员重试预热

`/预热` 和 `/重试预热` 会重新执行页面、全量媒体及 Anvo 预热。它们只允许部署者 QQ 白名单触发，并且配置调试群后只能在该群使用；QQ 群主和群管理员不会自动获得权限。预热期间新的截图指令会排队，完成后 Bot 会在原群回复媒体数量、Anvo 结果和耗时。

配置部署者 QQ 号：

```env
# 多个 QQ 号使用逗号分隔
BOT_ADMIN_USER_IDS=10001,10002
```

未授权成员发送预热命令时会被静默忽略，不会回复权限提示，也不会启动浏览器预热任务。重复发送时若已有预热运行，也不会创建第二套并发任务。

## VPN

LLBot 的 `127.0.0.1` WebSocket 和本地卡面/曲绘不需要 VPN。Bot 仍需访问 `pjsk-planner.pages.dev` 的 HTML、JS、JSON 与 `version.json`；通常可以直连，但部分国内线路访问 Cloudflare Pages 可能较慢或偶发断开，此时 VPN 可能改善稳定性，并非强制要求。若在 Bot 运行期间切换 VPN，Chromium 可能出现 `ERR_NETWORK_CHANGED`；建议等待自动重试，仍未恢复时重启 Bot。GitHub 只在拉取或推送代码时使用，不参与日常截图指令。

## 本地网站开发

只有测试尚未发布的 `pjsk-planner` 改动时，才临时使用：

```env
PJSK_PLANNER_URL=http://127.0.0.1:5173
```

Bot 不会替你启动网站开发服务器。线上部署若使用自定义域名或自建媒体源，所有会进入 Canvas/截图的跨域卡面与曲绘必须返回允许该站点（或 `*`）的 CORS 响应头；否则 Anvo 等 Canvas 导出会被浏览器标记为 tainted。

## 常驻运行

直接关闭终端会停止 Bot。生产环境可使用 PM2、NSSM、Windows 任务计划程序或 systemd 守护 `npm start`。无论选哪一种，都应设置工作目录为仓库根目录，并确保 LLBot 已先启动。

PM2 示例：

```powershell
npm install -g pm2
pm2 start src/index.js --name pjsk-planner-bot
pm2 save
```

## 排障

- `/状态` 无回复：检查 LLBot 是否登录、WebSocket 地址/令牌是否一致，以及 Bot 进程是否仍在运行。
- `生成失败`：查看终端或 `logs/` 中的错误；网络瞬断会自动重试页面导航。
- 第一条命令较慢：先等待 `/状态` 显示“预热完成”；若关闭了 Anvo 预热，第一次 `/Anvo` 较慢是预期行为。
- 预热显示“部分专项未完成”：基础页面仍可用；查看日志中具体是全量媒体还是 Anvo 阶段，不必清空全部缓存。
- 本地媒体没有命中：检查 `PJSK_LOCAL_MEDIA_ROOT` 是否指向包含 `cards/`、`songs/` 的 `public` 目录。
- 静态站缺卡面/曲绘或报 tainted canvas：检查媒体 URL 的 CORS，而不是清空 Bot 本地缓存。
- QQ 图片发送失败：确认 LLBot 能读取本机 `file:///` 路径，并检查图片大小限制与群权限。

命令映射集中在 [src/commands.js](src/commands.js)：`commandPanels` 保存规范写法，`addAliases()` 保存短写/兼容写法。动态目标解析、页面复选框和截图调度位于 [src/renderer.js](src/renderer.js)，OneBot 收发与 `/help` 位于 [src/index.js](src/index.js)。
