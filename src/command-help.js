import { getCommandPanel, getKnownCommandKeys } from './commands.js';
import { PRECEDENT_FAMILY_HELP, PRECEDENT_HELP_TEXT } from './precedent-controls.js';

export const categoryHelp = new Map([
  ['阶梯', '阶梯：四星、限定、分卡、报酬、P分、普分、奶卡、判卡、三星、二星、Banner、限Ban、百六限定、百六限Ban；带“数”的形式可省略“阶梯”，例如 /四星数。任意指令后加 help 可看该项详细参数。'],
  ['记录', '记录：上次四星、上次限定、四星最长、四星最短、限定最长、限定最短、Ban最长、Ban最短；以上可省略“记录”前缀。'],
  ['双人', '双人：各团同池、同池、同活。'],
  ['特殊', '特殊：VS上次四星、VS四星数、团分（支持 角色 团体 / 角色 花色 / 花色 团体 与 文字）、原V、CFES、BFES、特殊限定。'],
  ['配队', '配队：日挑、支援；例如 /日挑 ick、/支援 LN 总集篇 WL、/支援 VS 原V队。'],
  ['歌曲', '歌曲：各团歌曲总览、书下 VS、书下 OC、书下 轮次（支持 歌名/团体/OC/VS/3D/2D 高亮）、Anvo、双人曲、3DMV、2DMV、翻唱专辑、愚人节曲。'],
  ['活动', '活动：/活动详情 [编号或简称]、/本期纪录 [编号或简称] [分类]（如 231、桃3混、mfy6、志步3箱）、/查先例 <快捷项>；发送 /查先例 查看完整用法。'],
]);

const noParamHelp = (cmd, desc) => `${cmd}：${desc}\n无额外可配置参数。`;
const imgSwitchHelp = (cmd, desc, extra = '') => `${cmd}：${desc}\n默认：卡面模式；可选参数：卡面 / 文字${extra ? `、${extra}` : ''}。`;
const songSwitchHelp = (cmd, desc, extra = '') => `${cmd}：${desc}\n默认：曲绘模式；可选参数：曲绘 / 文字${extra ? `、${extra}` : ''}。`;

export const panelHelpById = new Map([
  // ---- 阶梯分布 ----
  ['panel-dist', '阶梯 总览\n用法：/阶梯 总览 [隐藏角色名] [团统计VS] [WL3/不含WL3] [歌限/不含歌限] [报酬] [联动] [团分] [FES] [箱活/混活]\n导出整个阶梯分布总览。'],
  ['panel-four', '阶梯 四星（别名：/四星数）\n用法：/四星数 [团统计VS]\n导出 4 星总数阶梯分布。'],
  ['panel-limited', '阶梯 限定（别名：/限定数）\n用法：/限定数 [WL3/发限WL/不含WL3] [歌限/不含歌限] [团统计VS]\n默认沿用网站当前开关（发限WL关、歌限开）。示例：/限定数 WL3、/限定数 不含歌限。'],
  ['panel-pure-score', '阶梯 分卡（别名：/分卡数、/四星分卡数）\n用法：/分卡数 [团分] [团统计VS]\n可选“团分”计入团分卡。'],
  ['panel-reward', '阶梯 报酬（别名：/报酬数）\n用法：/报酬数 [联动] [团统计VS]\n可选“联动”计入联动二/三星卡。'],
  ['panel-p-score', noParamHelp('阶梯 P分（别名：/P分数）', '导出 4 星 P 分数阶梯分布；可选参数：团统计VS。')],
  ['panel-score-up', noParamHelp('阶梯 普分（别名：/普分数）', '导出 4 星普分数阶梯分布；可选参数：团统计VS。')],
  ['panel-recovery', noParamHelp('阶梯 奶卡（别名：/奶卡数）', '导出 4 星奶卡数阶梯分布；可选参数：团统计VS。')],
  ['panel-accuracy', noParamHelp('阶梯 判卡（别名：/判卡数）', '导出 4 星判卡数阶梯分布；可选参数：团统计VS。')],
  ['panel-three', '阶梯 三星（别名：/三星数）\n用法：/三星数 [报酬] [联动] [团统计VS]\n“报酬”按活动报酬统计；开启报酬后可追加“联动”。'],
  ['panel-two', '阶梯 二星（别名：/二星数）\n用法：/二星数 [报酬] [联动] [团统计VS]\n“报酬”按活动报酬统计；开启报酬后可追加“联动”。'],
  ['panel-banner', noParamHelp('阶梯 Banner（别名：/Banner数）', '导出 Banner 次数阶梯分布。')],
  ['panel-limited-ban', '阶梯 限Ban（别名：/限Ban数）\n用法：/限Ban数 [箱活|混活] [WL3/不含WL3] [歌限/不含歌限]\n示例：/限Ban数 箱活、/限Ban数 混活。'],
  ['panel-fes-limited', '阶梯 百六限定（别名：/百六限定数）\n用法：/百六限定数 [FES] [团统计VS]\n可选“FES”计入当期 FES 卡。'],
  ['panel-fes-limited-ban', noParamHelp('阶梯 百六限Ban（别名：/百六限Ban数）', '导出百六限 Ban 次数阶梯分布。')],

  // ---- 间隔记录 ----
  ['panel-related', imgSwitchHelp('记录 总览', '导出间隔记录总览。', 'WL3/不含WL3、歌限/不含歌限、箱活/混活')],
  ['rel-last-four', imgSwitchHelp('记录 上次四星（短写：/上次四星）', '导出上一次四星记录。')],
  ['rel-last-limited', imgSwitchHelp('记录 上次限定（短写：/上次限定）', '导出上一次限定记录。', 'WL3/发限WL/不含WL3、歌限/不含歌限')],
  ['rel-four-long', imgSwitchHelp('记录 四星最长（短写：/四星最长）', '导出四星最长间隔记录。')],
  ['rel-four-short', imgSwitchHelp('记录 四星最短（短写：/四星最短）', '导出四星最短间隔记录。')],
  ['rel-limited-long', imgSwitchHelp('记录 限定最长（短写：/限定最长）', '导出限定最长间隔记录。', 'WL3/发限WL/不含WL3、歌限/不含歌限')],
  ['rel-limited-short', imgSwitchHelp('记录 限定最短（短写：/限定最短）', '导出限定最短间隔记录。', 'WL3/发限WL/不含WL3、歌限/不含歌限')],
  ['rel-ban-long', imgSwitchHelp('记录 Ban最长（短写：/Ban最长）', '导出 Ban 最长间隔记录。', '箱活/混活')],
  ['rel-ban-short', imgSwitchHelp('记录 Ban最短（短写：/Ban最短）', '导出 Ban 最短间隔记录。', '箱活/混活')],

  // ---- 双人统计 ----
  ['panel-duo', imgSwitchHelp('双人 总览', '导出双人统计总览。', '本团V')],
  ['duo-unit-pool', imgSwitchHelp('双人 各团同池（短写：/各团同池）', '支持指定单团：/各团同池 [LN|MMJ|VBS|WS|NC]。', '本团V')],
  ['duo-pool', imgSwitchHelp('双人 同池（短写：/同池）', '导出双人同池统计。', '本团V')],
  ['duo-event', imgSwitchHelp('双人 同活（短写：/同活）', '导出双人同活统计。', '本团V')],

  // ---- 特殊统计 ----
  ['panel-special', imgSwitchHelp('特殊 总览', '导出特殊统计总览。', '简略/详细、花色')],
  ['rel-vs-unit-last-four', imgSwitchHelp('特殊 VS上次四星（短写：/VS上次四星）', '导出各团虚拟歌手上次四星记录。')],
  ['rel-vs-unit-four-count', imgSwitchHelp('特殊 VS四星数（短写：/VS四星数）', '导出各团 VS 四星数。', '简略 / 详细')],
  ['rel-vs-unit-score', '特殊 团分（短写：/团分）\n用法：/团分 [角色 团体 | 角色 花色 | 花色 团体] [卡面|文字]\n默认：角色 团体、卡面。两个维度空格隔开，顺序不限。\n示例：/团分、/团分 角色 花色、/团分 花色 团体 文字'],
  ['rel-vs-original-stat', imgSwitchHelp('特殊 原V（短写：/原V）', '导出原 V 统计。')],
  ['rel-cfes-stat', imgSwitchHelp('特殊 CFES（短写：/CFES）', '导出 CFES 统计。')],
  ['rel-bfes-stat', imgSwitchHelp('特殊 BFES（短写：/BFES）', '导出 BFES 统计。')],
  ['rel-special-limited-stat', imgSwitchHelp('特殊 特殊限定（短写：/特殊限定）', '导出特殊限定统计；加“花色”使用花色文字布局。', '花色')],

  // ---- 节日 / 配队 / 花色技能 / 年份 / 矩阵 / 烤森娃娃 ----
  ['panel-festival', [
    '节日人选（/节日）',
    '用法：/节日 [节日名] [年份|团体|角色|文字] [仅最新] [四星 三星 二星] [FES|不含FES] [合并]',
    '四种模式互斥，默认：年份（卡面）：',
    '- 年份：按年份展示卡面（默认）',
    '- 团体：按团体矩阵展示卡面（支持 仅最新、四星/三星/二星）',
    '- 角色：全节日汇总矩阵（不支持指定单个节日；支持 仅最新、四星/三星/二星）',
    '- 文字（等价：星级、稀有度）：纯头像星级表（支持 合并，即高星合并低星）',
    '可选节日：新年、婚活、情人节、白情、半周年、周年（实际以当前网站数据为准）。',
    'FES / 不含FES：控制统计 FES（非年份视图下仅在勾选四星时生效）。',
    '示例：/节日 半周年 团体 仅最新、/节日 角色 仅最新、/节日 白情 文字 合并',
  ].join('\n')],
  ['panel-lineup', '配队 日挑（短写：/日挑）\n用法：/日挑 [角色缩写/单字简称/姓名] [卡面|文字]\n默认：卡面。示例：/日挑 ick、/日挑 冬、/日挑 ick 文字'],
  ['panel-support', '配队 支援（短写：/支援）\n用法：/支援 [LN|MMJ|VBS|WS|NC|VS] [卡面|文字] [WL] [总集篇] [原V/原V队]\n默认：卡面。示例：/支援 LN 总集篇 WL、/支援 VS 原V队'],
  ['panel-attr-summary', [
    '花色技能统计（/花色技能，别名：/花色）',
    '用法：/花色技能 [角色缩写/单字简称/姓名] [花色|技能|花色 技能|文字] [仅最新] [四星 三星 二星 一星 生日]',
    '默认：卡面模式（花色×技能 矩阵、四星）。',
    '- 花色：按花色分组展示卡面',
    '- 技能：按技能分组展示卡面（注：技能 + 仅最新 不含生日卡）',
    '- 花色 技能：花色×技能矩阵（默认）',
    '- 文字：切换为纯文字统计表格',
    '示例：/花色技能 ick、/花色技能 ick 花色 仅最新、/花色技能 ick 技能 三星 四星、/花色技能 ick 文字',
  ].join('\n')],
  ['panel-year', [
    '年份统计（/年份，别名：/年份统计）',
    '用法：/年份 [2025 或 第6年] [卡面 日期 | 文字] [运营年] [四星 三星 二星] [常驻 限定] [新年当年|新年次年] [团统计VS] [角色名|隐藏角色名]',
    '默认：文字、四星、常驻+限定、新年计入下一年、隐藏角色名。',
    '注：“第N年”自动按运营年；“日期”自动开启卡面；“角色名/团统计VS”仅文字模式；“新年当年/次年”仅自然年。',
    '示例：/年份 2025 卡面 日期、/年份 第6年 三星 二星、/年份 2025 文字 限定 新年当年',
  ].join('\n')],
  ['panel-matrix', noParamHelp('角色矩阵', '导出全 OC 角色矩阵。')],
  ['panel-vs-matrix', noParamHelp('虚拟歌手矩阵', '导出虚拟歌手矩阵。')],
  ['panel-nuigurumi', imgSwitchHelp('烤森娃娃', '导出烤森娃娃统计。')],

  // ---- 乐曲统计 ----
  ['panel-oc-stats', noParamHelp('歌曲 各团（别名：/各团歌曲总览）', '导出各团歌曲统计总览。')],
  ['panel-vs-song-stats', songSwitchHelp('歌曲 书下 VS（短写：/书下 VS）', '导出 VS 书下统计。')],
  ['panel-oc-book-stats', songSwitchHelp('歌曲 书下 OC（短写：/书下 OC）', '导出 OC 书下统计。')],
  ['panel-book-round-stats', [
    '歌曲 书下 轮次（短写：/书下 轮次）',
    '用法：/书下 轮次 [歌名] [LN|MMJ|VBS|WS|NC] [OC角色] [VS角色] [3D|2D]',
    '默认不显示歌名、无高亮。四轴可自由组合（OC 与团体不能冲突）。',
    '示例：/书下 轮次 LN 歌名、/书下 轮次 miku 3D、/书下 轮次 ick',
  ].join('\n')],
  ['panel-another-vocal', songSwitchHelp('歌曲 Anvo（短写：/Anvo）', '默认：曲绘 + 铺满。', '铺满、翻唱/仅翻唱、仅3D、仅2D')],
  ['panel-duo-stats', songSwitchHelp('歌曲 双人曲（短写：/双人曲）', '导出双人歌曲统计。')],
  ['panel-3dmv-stats', songSwitchHelp('歌曲 3DMV（短写：/3DMV）', '导出 3DMV 统计。', '翻唱/仅翻唱')],
  ['panel-2dmv-stats', songSwitchHelp('歌曲 2DMV（短写：/2DMV）', '导出 2DMV 统计。', '翻唱/仅翻唱')],
  ['panel-cover-album-stats', '歌曲 翻唱专辑（短写：/翻唱专辑）\n用法：/翻唱专辑 [图文|曲绘|文字] [仅预测]\n默认：图文（曲绘+文字）。示例：/翻唱专辑 图文 仅预测、/翻唱专辑 文字'],
  ['panel-april-fool-stats', noParamHelp('歌曲 愚人节曲（短写：/愚人节曲）', '导出愚人节歌曲统计。')],

  // ---- 活动与先例 ----
  ['history-event-details', '活动详情（/活动详情，别名：/活动 详情、/本期详情）\n用法：/活动详情 [编号或简称]\n不填默认最新已公开活动；支持 #231 / 231、桃3混、mfy6（省略箱/混默认箱活）、志步3箱、LNWL1 等。\n示例：/活动详情、/活动详情 231、/活动详情 桃3混、/活动详情 mfy6'],
  ['history-event-records', '本期纪录（/本期纪录，别名：/活动 纪录、/活动纪录）\n用法：/本期纪录 [编号或简称] [分类]\n不填默认最新已公开活动全部分类；可用分类：全部、首次达成/首次、间隔纪录/间隔、花色达成/花色、首次同池/同池、数量差距/差距、连续纪录/连续。\n示例：/本期纪录、/本期纪录 232 间隔纪录、/本期纪录 志步3箱 花色'],
  ['history-precedent-search', PRECEDENT_HELP_TEXT],
]);

let sortedKnownKeys = null;
const getSortedKnownKeys = () => {
  sortedKnownKeys ??= getKnownCommandKeys().sort((a, b) => b.length - a.length);
  return sortedKnownKeys;
};

const normalizeHelpBase = (raw) => {
  const parts = String(raw || '').trim().split(/\s+/).filter(Boolean);
  if (['日挑', '支援'].includes(parts[0])) return ['配队', parts[0], ...parts.slice(1)].join(' ');
  if (parts[0] === '年份统计') return ['年份', ...parts.slice(1)].join(' ');
  if (parts[0] === '花色') return ['花色技能', ...parts.slice(1)].join(' ');
  if (parts[0] === '双人' && parts[1] === '各团同池') return parts.slice(1).join(' ');
  return parts.join(' ');
};

export const getCommandHelp = (command) => {
  const parts = String(command || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return null;
  const tail = parts[parts.length - 1].toLowerCase();
  if (tail !== 'help' && tail !== '帮助') return null;

  const rawBase = parts.slice(0, -1).join(' ');
  if (categoryHelp.has(rawBase)) return categoryHelp.get(rawBase);

  const baseParts = rawBase.split(/\s+/).filter(Boolean);
  if ((baseParts[0] === '查先例' || (baseParts[0] === '活动' && baseParts[1] === '先例'))) {
    const familyToken = baseParts[0] === '查先例' ? baseParts[1] : baseParts[2];
    const extraCount = baseParts[0] === '查先例' ? baseParts.length - 2 : baseParts.length - 3;
    if (extraCount === 0 && PRECEDENT_FAMILY_HELP.has(familyToken)) {
      return PRECEDENT_FAMILY_HELP.get(familyToken);
    }
  }

  const normalized = normalizeHelpBase(rawBase).toLowerCase();
  const matchedKey = getSortedKnownKeys().find((candidate) => {
    const key = candidate.toLowerCase();
    return normalized === key || normalized.startsWith(`${key} `);
  });
  if (!matchedKey) return null;
  const panel = getCommandPanel(matchedKey);
  return panel ? (panelHelpById.get(panel.id) ?? null) : null;
};
