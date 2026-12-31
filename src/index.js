import 'dotenv/config';
import WebSocket from 'ws';
import { readFile, unlink } from 'node:fs/promises';
import { createGroupSync } from './group-sync.js';
import { isKnownCommandNamespace } from './commands.js';
import { closePlannerRenderer, CommandParameterError, getRendererStatus, hasPanelCommand, isDynamicPanelCommand, renderPanelCommand, warmPlannerRenderer } from './renderer.js';

const wsUrl = process.env.ONEBOT_WS_URL ?? 'ws://127.0.0.1:3001';
const accessToken = process.env.ONEBOT_ACCESS_TOKEN;
const groupSyncUrl = process.env.BOT_GROUPS_URL?.trim() || '';
const groupSyncSecondsRaw = Number.parseInt(process.env.BOT_GROUPS_SYNC_SECONDS ?? '10', 10);
const groupSyncMs = (Number.isFinite(groupSyncSecondsRaw) && groupSyncSecondsRaw > 0 ? groupSyncSecondsRaw : 10) * 1000;
const groupSync = createGroupSync({ url: groupSyncUrl });
const accessPolicy = groupSync.accessPolicy;
if (groupSyncUrl) {
  void groupSync.refresh();
  setInterval(() => void groupSync.refresh(), groupSyncMs).unref?.();
}

const imageSendMode = String(process.env.BOT_IMAGE_SEND_MODE ?? 'file').trim().toLowerCase() === 'base64' ? 'base64' : 'file';
const ignoredCommands = new Set(String(process.env.BOT_IGNORE_COMMANDS || '')
  .split(/[\s,]+/)
  .map((item) => item.trim().toLowerCase())
  .filter(Boolean));
const maxConcurrentRaw = Number.parseInt(process.env.BOT_MAX_CONCURRENT_COMMANDS ?? '8', 10);
const maxConcurrentCommands = Number.isFinite(maxConcurrentRaw) && maxConcurrentRaw > 0 ? maxConcurrentRaw : 8;
const exitOnDisconnect = process.env.BOT_EXIT_ON_DISCONNECT === '1';
let inFlightCommands = 0;

const isIgnoredCommand = (event) => typeof event?.raw_message === 'string'
  && ignoredCommands.has(event.raw_message.trim().split(/\s+/, 1)[0].toLowerCase());

if (!accessToken) {
  console.error('Missing ONEBOT_ACCESS_TOKEN in .env.');
  process.exit(1);
}
if (accessPolicy.debugMode && !accessPolicy.debugGroupId) {
  console.error('BOT_DEBUG_MODE=1 requires BOT_DEBUG_GROUP_ID in .env.');
  process.exit(1);
}
console.log(`Message access: groups=${accessPolicy.groupMode}, private=${accessPolicy.privateMode}, debug=${accessPolicy.debugMode ? 'exclusive' : accessPolicy.debugGroupId ? 'configured' : 'off'}, admins=${accessPolicy.adminUserIds.size}.`);

const socket = new WebSocket(wsUrl, {
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
});

let sequence = 0;
let botAccountId = null;
const pendingRequests = new Map();

const callApi = (action, params = {}, timeoutMs = 10_000) => {
  const echo = `request-${++sequence}`;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      pendingRequests.delete(echo);
      reject(new Error(`OneBot request timed out: ${action}`));
    }, timeoutMs);

    pendingRequests.set(echo, { resolve, reject, timeout });
    try {
      socket.send(JSON.stringify({ action, params, echo }));
    } catch (error) {
      clearTimeout(timeout);
      pendingRequests.delete(echo);
      reject(error);
    }
  });
};

const sendGroupMessage = (groupId, message) => callApi('send_group_msg', {
  group_id: groupId,
  message,
}, Array.isArray(message) ? 60_000 : 10_000);

const sendPrivateMessage = (userId, message) => callApi('send_private_msg', {
  user_id: userId,
  message,
}, Array.isArray(message) ? 60_000 : 10_000);

const sendMessage = (event, message) => event.message_type === 'private'
  ? sendPrivateMessage(event.user_id, message)
  : sendGroupMessage(event.group_id, message);

const helpSections = [
  'PJSK Bot 基础\n/状态：查看连接、单面板模式与缓存状态\n/help：查看本帮助\n/预热：部署者白名单重试预热\n/阶梯、/记录、/双人、/特殊、/配队、/歌曲、/活动：查看分类帮助',
  '卡牌统计示例\n/四星数\n/限定数 WL3 歌限\n/节日 半周年 团体 仅最新\n/节日 角色 仅最新\n/各团同池 LN\n/日挑 ick\n/支援 LN 总集篇\n/花色技能 ick（默认卡面矩阵；加 花色/技能/仅最新，加 文字 切文字表）\n/角色矩阵\n/虚拟歌手矩阵\n/烤森娃娃\n复选框参数顺序不限；花色技能、团分、节日与原有卡面模块默认开启卡面。',
  '年份统计\n/年份：全部年份，默认文字、四星、常驻+限定\n/年份 2025 卡面 日期\n/年份 第6年 三星 二星\n/年份 2025 文字 限定 新年当年\n可用：运营年、四星/三星/二星、常驻/限定、团统计VS、角色名。第N年自动按运营年统计。',
  '记录与特殊示例\n/上次四星\n/Ban最长\n/VS四星数 详细\n/团分 角色 花色（也支持 花色 团体 / 角色 团体 / 文字）\n/BFES\n/特殊限定 花色',
  '歌曲统计示例\n/歌曲 各团\n/书下 VS\n/书下 OC\n/书下 轮次 LN 歌名（支持团体/OC/VS/3D/2D 高亮）\n/Anvo 仅3D\n/双人曲\n/3DMV\n/2DMV\n/愚人节曲\n/翻唱专辑 图文 仅预测\n翻唱专辑支持文字、曲绘、图文（默认）及仅预测。Anvo 支持翻唱、仅3D、仅2D。',
  '活动与先例（纯规则，无需 AI）\n/活动详情 [编号或简称，如 231、桃3混、mfy6、志步3箱]\n/本期纪录 [编号或简称] [分类]\n/查先例 未出男装 [月份|自然年|运营年|动态年|连续N期] [时段]\n/查先例 间隔纪录 [四星|限定|Ban] [最长|最短] [天|期]\n/查先例 五色补齐 [范围或角色]\n/查先例 花色四星 [绿草|蓝星|粉花|橙心|紫月] [范围或角色]\n/查先例 技能首张 [P分|普分|判卡|奶卡|团分]\n/查先例 连续 <四星|未出四星|报酬|同色|同技能|花色缺席>',
  '输入不存在的子项或参数时，Bot 会返回当前模块实际支持的选项。完整指令与部署说明见项目 COMMANDS.md。',
];

const sendHelp = async (event) => {
  if (event.message_type === 'group' && botAccountId) {
    try {
      await callApi('send_group_forward_msg', {
        group_id: event.group_id,
        messages: helpSections.map((text) => ({
          type: 'node',
          data: {
            user_id: botAccountId,
            nickname: 'PJSK Bot 帮助',
            content: [{ type: 'text', data: { text } }],
          },
        })),
      }, 60_000);
      return;
    } catch (error) {
      console.warn(`Merged-forward help is unavailable; using normal messages: ${error.message}`);
    }
  }
  for (const section of helpSections) {
    await sendMessage(event, section);
  }
};

const categoryHelp = new Map([
  ['阶梯', '阶梯：四星、限定、分卡、报酬、P分、普分、奶卡、判卡、三星、二星、Banner、限Ban、百六限定、百六限Ban；带“数”的形式可省略“阶梯”，例如 /四星数。'],
  ['记录', '记录：上次四星、上次限定、四星最长、四星最短、限定最长、限定最短、Ban最长、Ban最短；以上可省略“记录”前缀。'],
  ['双人', '双人：各团同池、同池、同活'],
  ['特殊', '特殊：VS上次四星、VS四星数、团分（支持 角色 团体 / 角色 花色 / 花色 团体 与 文字）、原V、CFES、BFES、特殊限定'],
  ['配队', '配队：日挑、支援；例如 /日挑 ick、/支援 LN 总集篇 WL、/支援 VS 原V队。'],
  ['歌曲', '歌曲：各团歌曲总览、书下 VS、书下 OC、书下 轮次（支持 歌名/团体/OC/VS/3D/2D 高亮）、Anvo、双人曲、3DMV、2DMV、翻唱专辑、愚人节曲。'],
  ['活动', '活动：/活动详情 [编号或简称]、/本期纪录 [编号或简称] [分类]（如 231、桃3混、mfy6、志步3箱）、/查先例 <快捷项>；发送 /查先例 查看完整用法。'],
]);
const commandHelp = '使用 /阶梯、/记录、/双人、/特殊、/配队、/歌曲、/活动 查看子项；常见子项可直接输入，例如 /各团同池、/BFES、/上次四星、/活动详情、/本期纪录、/查先例。';

const handleMessageCommand = async (event) => {
  const message = typeof event.raw_message === 'string' ? event.raw_message.trim().replace(/\s+/g, ' ') : '';
  if (!accessPolicy.canHandleMessage(event)) return;
  const category = message.startsWith('/') ? message.slice(1).trim() : '';
  const categoryRoot = category.split(/\s+/, 1)[0];
  let imageSendStarted = false;
  let exportResult = null;

  try {
    // Debug commands are deliberately silent for non-whitelisted users, so
    // they do not disclose or advertise deployment controls in public groups.
    if (['预热', '重试预热'].includes(categoryRoot) && !accessPolicy.isAdmin(event)) return;

    if (message === '/预热' || message === '/重试预热') {
      if (!accessPolicy.canRunDebugCommand(event)) {
        await sendMessage(event, accessPolicy.debugGroupId
          ? '该调试命令只能在配置的专用调试群中使用。'
          : '该调试命令只能在群聊中使用。');
        return;
      }
      const before = getRendererStatus();
      if (before.warmup === 'running') {
        await sendMessage(event, '预热已经在进行中，请稍后使用 /状态 查看结果。');
        return;
      }
      await sendMessage(event, '已开始后台预热；期间截图指令会排队，完成后会在本群回复结果。');
      const details = await warmPlannerRenderer().catch(() => null);
      const status = getRendererStatus();
      const media = details?.fullMedia;
      const mediaText = media?.manifest ? `全量媒体 ${media.loaded}/${media.manifest}` : '未执行全量媒体预热';
      const anvoText = details?.anvo?.enabled
        ? `Anvo ${details.anvo.ok ? '成功' : '未完成'}`
        : 'Anvo 预热已关闭';
      const resultText = status.warmup === 'ready' ? '预热完成'
        : status.warmup === 'partial' ? '基础预热完成，但存在专项警告'
          : '预热失败';
      await sendMessage(event, `${resultText}：${mediaText}；${anvoText}；耗时 ${status.warmupMs}ms。`);
      console.log(`Admin warmup retry finished with status ${status.warmup}.`);
      return;
    }

    if (message.toLowerCase() === '/help' || message === '/帮助') {
      await sendHelp(event);
      console.log('Replied to /help.');
      return;
    }

    if (message === '/状态') {
      const status = getRendererStatus();
      const media = status.warmupDetails?.fullMedia;
      const mediaText = media?.manifest
        ? `；全量媒体 ${media.loaded}/${media.manifest}`
        : '';
      const localMediaText = status.localMedia?.enabled
        ? `；本地媒体 ${status.localMedia.hits} 次命中、${status.localMedia.misses} 次回退${status.localMedia.autoSave ? `（回填 ${status.localMedia.saved || 0} 张）` : ''}`
        : '';
      const scaleText = status.scale ? `；倍率 ${status.scale}x` : '';
      const warmupText = status.warmup === 'ready'
        ? `预热完成（单面板模式，${status.warmupMs}ms）${mediaText}`
        : status.warmup === 'partial'
          ? `基础页面预热可用，部分专项预热未完成${mediaText}；相关指令会按需补载`
        : status.warmup === 'stale' ? '检测到网站新版本，将在下一条截图指令自动换页'
        : status.warmup === 'running' ? '正在后台预热'
          : status.warmup === 'failed' ? '预热失败，指令仍会按需加载'
            : '尚未开始预热';
      await sendMessage(event, `PJSK Bot 已连接。浏览器${status.browserConnected ? '已复用' : '待启动'}${scaleText}；${warmupText}${localMediaText}。`);
      console.log('Replied to /状态.');
      return;
    }

    if (!message.startsWith('/') || !isKnownCommandNamespace(category)) return;

    if (categoryHelp.has(category)) {
      await sendMessage(event, categoryHelp.get(category));
      return;
    }

    const isStaticPanelCommand = hasPanelCommand(category);
    if (!isStaticPanelCommand && !isDynamicPanelCommand(category)) {
      if (categoryHelp.has(categoryRoot)) {
        await sendMessage(event, `指令或参数错误。${categoryHelp.get(categoryRoot)}`);
        return;
      }
      await sendMessage(event, `指令或参数错误。${commandHelp}`);
      return;
    }

    exportResult = await renderPanelCommand(category);
    imageSendStarted = true;
    const imageFile = imageSendMode === 'base64'
      ? `base64://${(await readFile(exportResult.outputPath)).toString('base64')}`
      : `file:///${exportResult.outputPath.replace(/\\/g, '/')}`;
    await sendMessage(event, [{
      type: 'image',
      data: { file: imageFile },
    }]);
    console.log(`Sent ${category} image.`);
  } catch (error) {
    console.error(`Failed to handle message command: ${error.message}`);
    if (error instanceof CommandParameterError) {
      await sendMessage(event, error.message).catch(() => {});
      return;
    }
    if (imageSendStarted) {
      console.warn('Image delivery acknowledgement failed after the send request; no failure reply will be sent.');
      return;
    }
    await sendMessage(event, '生成失败，请稍后重试。').catch(() => {});
  } finally {
    if (exportResult?.outputPath) {
      await unlink(exportResult.outputPath).catch(() => {});
    }
  }
};

socket.on('open', async () => {
  console.log(`Connected to OneBot at ${wsUrl}.`);

  try {
    const response = await callApi('get_login_info');
    botAccountId = response?.data?.user_id ?? null;
    console.log(`OneBot account connected: ${botAccountId ? 'yes' : 'unknown'}.`);
  } catch (error) {
    console.error(`Connected, but get_login_info failed: ${error.message}`);
  }

  void warmPlannerRenderer()
    .then((details) => {
      const tabs = Array.isArray(details?.tabs)
        ? details.tabs.map((item) => item.error
          ? `${item.tab} failed`
          : `${item.tab} ${item.ms}ms${Number.isFinite(item.responses) ? ` cache ${item.cacheHits}/${item.responses}` : ''}`).join(', ')
        : 'no page details';
      const media = details?.fullMedia?.manifest
        ? `; media ${details.fullMedia.loaded}/${details.fullMedia.manifest} in ${details.fullMedia.elapsedMs}ms`
        : '';
      const anvo = details?.anvo?.enabled
        ? `; Anvo ${details.anvo.ok ? 'ready' : 'not ready'} in ${details.anvo.ms}ms`
        : '';
      console.log(`Planner cache warmup finished: ${tabs}${media}${anvo}.`);
      for (const warning of details?.warnings || []) console.warn(`Planner warmup warning: ${warning}`);
    })
    .catch((error) => console.warn(`Planner warmup failed: ${error.message}`));
});

socket.on('message', (payload) => {
  let event;
  try {
    event = JSON.parse(payload.toString());
  } catch {
    console.warn('Ignored a non-JSON OneBot payload.');
    return;
  }

  if (event.echo && pendingRequests.has(event.echo)) {
    const request = pendingRequests.get(event.echo);
    clearTimeout(request.timeout);
    pendingRequests.delete(event.echo);

    if (event.status === 'ok') request.resolve(event);
    else request.reject(new Error(event.wording ?? event.msg ?? 'OneBot request failed'));
    return;
  }

  if (isIgnoredCommand(event)) return;
  if (inFlightCommands >= maxConcurrentCommands) {
    if (typeof event.raw_message === 'string' && event.raw_message.trim().startsWith('/')) {
      console.warn(`Busy (${inFlightCommands}/${maxConcurrentCommands}): dropped a command.`);
    }
    return;
  }
  inFlightCommands += 1;
  void handleMessageCommand(event).finally(() => { inFlightCommands -= 1; });
});

socket.on('close', (code, reason) => {
  console.error(`OneBot connection closed (${code}): ${reason.toString() || 'no reason'}`);
  if (!shutdownStarted) process.exitCode = 1;
  if (exitOnDisconnect) void closePlannerRenderer().finally(() => process.exit());
  else void closePlannerRenderer();
});

socket.on('error', (error) => {
  console.error(`OneBot connection error: ${error.message}`);
});

let shutdownStarted = false;
const shutdown = async (signal) => {
  if (shutdownStarted) return;
  shutdownStarted = true;
  console.log(`Shutting down after ${signal}.`);
  socket.close();
  await closePlannerRenderer();
};

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
