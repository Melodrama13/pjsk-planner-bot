const createPanel = (id, title, tab = 'stats') => ({ id, title, tab });

// 这里仅放规范命令：有上级分类的命令一律带分类前缀。
// 所有短命令、旧写法和兼容形式均在下方 addAliases() 中维护。
export const commandPanels = new Map([
  ['阶梯 总览', createPanel('panel-dist', '阶梯分布')],
  ['阶梯 四星', createPanel('panel-four', '阶梯分布_4星总数')],
  ['阶梯 限定', createPanel('panel-limited', '阶梯分布_限定总数')],
  ['阶梯 分卡', createPanel('panel-pure-score', '阶梯分布_4星分卡数')],
  ['阶梯 报酬', createPanel('panel-reward', '阶梯分布_报酬总数')],
  ['阶梯 P分', createPanel('panel-p-score', '阶梯分布_4星P分数')],
  ['阶梯 普分', createPanel('panel-score-up', '阶梯分布_4星普分数')],
  ['阶梯 奶卡', createPanel('panel-recovery', '阶梯分布_4星奶卡数')],
  ['阶梯 判卡', createPanel('panel-accuracy', '阶梯分布_4星判卡数')],
  ['阶梯 三星', createPanel('panel-three', '阶梯分布_3星总数')],
  ['阶梯 二星', createPanel('panel-two', '阶梯分布_2星总数')],
  ['阶梯 Banner', createPanel('panel-banner', '阶梯分布_Banner数')],
  ['阶梯 限Ban', createPanel('panel-limited-ban', '阶梯分布_限Ban数')],
  ['阶梯 百六限定', createPanel('panel-fes-limited', '阶梯分布_百六限定次数')],
  ['阶梯 百六限Ban', createPanel('panel-fes-limited-ban', '阶梯分布_百六限Ban次数')],
  ['记录 总览', createPanel('panel-related', '间隔记录')],
  ['记录 上次四星', createPanel('rel-last-four', '间隔记录_上一次四星')],
  ['记录 上次限定', createPanel('rel-last-limited', '间隔记录_上一次限定')],
  ['记录 四星最长', createPanel('rel-four-long', '间隔记录_四星最长间隔')],
  ['记录 四星最短', createPanel('rel-four-short', '间隔记录_四星最短间隔')],
  ['记录 限定最长', createPanel('rel-limited-long', '间隔记录_限定最长间隔')],
  ['记录 限定最短', createPanel('rel-limited-short', '间隔记录_限定最短间隔')],
  ['记录 Ban最长', createPanel('rel-ban-long', '间隔记录_Ban最长间隔')],
  ['记录 Ban最短', createPanel('rel-ban-short', '间隔记录_Ban最短间隔')],
  ['双人 总览', createPanel('panel-duo', '双人统计')],
  ['双人 各团同池', createPanel('duo-unit-pool', '双人统计_各团同池统计')],
  ['双人 同池', createPanel('duo-pool', '双人统计_同池统计')],
  ['双人 同活', createPanel('duo-event', '双人统计_同活统计')],
  ['特殊 总览', createPanel('panel-special', '特殊统计')],
  ['特殊 VS上次四星', createPanel('rel-vs-unit-last-four', '特殊统计_各团虚拟歌手上次四星')],
  ['特殊 VS四星数', createPanel('rel-vs-unit-four-count', '特殊统计_各团VS四星数')],
  ['特殊 团分', createPanel('rel-vs-unit-score', '特殊统计_团分统计')],
  ['特殊 原V', createPanel('rel-vs-original-stat', '特殊统计_原V统计')],
  ['特殊 CFES', createPanel('rel-cfes-stat', '特殊统计_CFES统计')],
  ['特殊 BFES', createPanel('rel-bfes-stat', '特殊统计_BFES统计')],
  ['特殊 特殊限定', createPanel('rel-special-limited-stat', '特殊统计_特殊限定统计')],
  ['节日', createPanel('panel-festival', '节日人选')],
  ['配队 日挑', createPanel('panel-lineup', '日挑配队')],
  ['配队 支援', createPanel('panel-support', '支援配队')],
  ['花色技能', createPanel('panel-attr-summary', '花色技能统计')],
  ['年份', createPanel('panel-year', '年份统计')],
  ['角色矩阵', createPanel('panel-matrix', '角色矩阵')],
  ['虚拟歌手矩阵', createPanel('panel-vs-matrix', '虚拟歌手矩阵')],
  ['烤森娃娃', createPanel('panel-nuigurumi', '烤森娃娃')],
  ['歌曲 各团', createPanel('panel-oc-stats', '各团歌曲统计', 'songs')],
  ['歌曲 书下 VS', createPanel('panel-vs-song-stats', 'VS书下统计', 'songs')],
  ['歌曲 书下 OC', createPanel('panel-oc-book-stats', 'OC书下统计', 'songs')],
  ['歌曲 书下 轮次', createPanel('panel-book-round-stats', '书下轮次统计', 'songs')],
  ['歌曲 Anvo', createPanel('panel-another-vocal', 'Anvo统计', 'songs')],
  ['歌曲 双人曲', createPanel('panel-duo-stats', '双人歌曲统计', 'songs')],
  ['歌曲 3DMV', createPanel('panel-3dmv-stats', '3DMV统计', 'songs')],
  ['歌曲 2DMV', createPanel('panel-2dmv-stats', '2DMV统计', 'songs')],
  ['歌曲 翻唱专辑', createPanel('panel-cover-album-stats', '翻唱专辑统计', 'songs')],
  ['歌曲 愚人节曲', createPanel('panel-april-fool-stats', '愚人节歌曲统计', 'songs')],
  ['活动 详情', createPanel('history-event-details', '活动详情', 'history')],
  ['活动 纪录', createPanel('history-event-records', '本期纪录', 'history')],
  ['活动 先例', createPanel('history-precedent-search', '查先例', 'history')],
]);

export const commandAliases = new Map();

const addAliases = (source, aliases) => {
  if (!commandPanels.has(source)) throw new Error(`Unknown command alias source: ${source}`);
  aliases.forEach((alias) => commandAliases.set(alias, source));
};

addAliases('阶梯 四星', ['阶梯 四星数', '四星数']);
addAliases('阶梯 限定', ['阶梯 限定数', '限定数']);
addAliases('阶梯 分卡', ['阶梯 分卡数', '阶梯 四星分卡', '阶梯 四星分卡数', '分卡数', '四星分卡数']);
addAliases('阶梯 报酬', ['阶梯 报酬数', '报酬数']);
addAliases('阶梯 P分', ['阶梯 P分数', 'P分数']);
addAliases('阶梯 普分', ['阶梯 普分数', '普分数']);
addAliases('阶梯 奶卡', ['阶梯 奶卡数', '奶卡数']);
addAliases('阶梯 判卡', ['阶梯 判卡数', '判卡数']);
addAliases('阶梯 三星', ['阶梯 三星数', '三星数']);
addAliases('阶梯 二星', ['阶梯 二星数', '二星数']);
addAliases('阶梯 Banner', ['阶梯 Banner数', 'Banner数']);
addAliases('阶梯 限Ban', ['阶梯 限Ban数', '限Ban数']);
addAliases('阶梯 百六限定', ['阶梯 百六限定数', '百六限定数']);
addAliases('阶梯 百六限Ban', ['阶梯 百六限Ban数', '百六限Ban数']);

addAliases('记录 上次四星', ['上次四星']);
addAliases('记录 上次限定', ['上次限定']);
addAliases('记录 四星最长', ['四星最长']);
addAliases('记录 四星最短', ['四星最短']);
addAliases('记录 限定最长', ['限定最长']);
addAliases('记录 限定最短', ['限定最短']);
addAliases('记录 Ban最长', ['Ban最长']);
addAliases('记录 Ban最短', ['Ban最短']);

addAliases('双人 各团同池', ['各团同池']);
addAliases('双人 同池', ['同池']);
addAliases('双人 同活', ['同活']);

addAliases('特殊 VS上次四星', ['VS上次四星']);
addAliases('特殊 VS四星数', ['VS四星数']);
addAliases('特殊 团分', ['团分']);
addAliases('特殊 原V', ['原V']);
addAliases('特殊 CFES', ['CFES']);
addAliases('特殊 BFES', ['BFES']);
addAliases('特殊 特殊限定', ['特殊限定']);

addAliases('节日', ['节日 总览']);

addAliases('配队 日挑', ['日挑']);
addAliases('配队 支援', ['支援']);
addAliases('花色技能', ['花色', '花色技能 总览', '花色 总览']);
addAliases('年份', ['年份统计', '年份 总览', '年份统计 总览']);

addAliases('歌曲 各团', ['各团歌曲总览', '歌曲 各团歌曲总览']);
addAliases('歌曲 书下 VS', ['书下 VS', '歌曲 VS书下']);
addAliases('歌曲 书下 OC', ['书下 OC', '歌曲 OC书下']);
addAliases('歌曲 书下 轮次', ['书下 轮次', '歌曲 书下轮次']);
addAliases('歌曲 Anvo', ['Anvo']);
addAliases('歌曲 双人曲', ['双人曲', '歌曲 双人']);
addAliases('歌曲 3DMV', ['3DMV']);
addAliases('歌曲 2DMV', ['2DMV']);
addAliases('歌曲 翻唱专辑', ['翻唱专辑', '翻唱专辑统计', '歌曲 翻唱专辑统计']);
addAliases('歌曲 愚人节曲', ['愚人节曲', '歌曲 愚人节']);

addAliases('活动 详情', ['活动详情', '本期详情']);
addAliases('活动 纪录', ['活动纪录', '本期纪录']);
addAliases('活动 先例', ['查先例', '先例']);

export const getCommandPanel = (command) => commandPanels.get(commandAliases.get(command) ?? command) ?? null;
export const getKnownCommandKeys = () => [...commandPanels.keys(), ...commandAliases.keys()];

const commandCategoryRoots = new Set(['阶梯', '记录', '双人', '特殊', '配队', '歌曲', '活动']);
const basicCommandRoots = new Set(['状态', 'help', '帮助', '预热', '重试预热']);

// Only claim a slash command after at least one complete command/category token
// belongs to this Bot. This lets multiple bots coexist without answering every
// unknown slash command in the group.
export const isKnownCommandNamespace = (command) => {
  const normalized = String(command || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) return false;
  const root = normalized.split(' ', 1)[0];
  if ([...commandCategoryRoots, ...basicCommandRoots].some((item) => item.toLowerCase() === root)) return true;
  return getKnownCommandKeys().some((candidate) => {
    const key = candidate.toLowerCase();
    return normalized === key || normalized.startsWith(`${key} `);
  });
};

export const checkboxOptions = [
  ['卡面', ['卡面', '显示卡面', '卡片展示']],
  ['限定', ['限定']],
  ['箱活', ['箱活', '仅箱']],
  ['混活', ['混活', '仅混']],
  ['WL', ['WL']],
  ['WL3', ['WL3', '统计WL3', '发限WL', '统计发限WL']],
  ['歌限', ['歌限', '统计歌限']],
  ['不含WL3', ['WL3', '统计WL3', '发限WL', '统计发限WL'], true],
  ['不含歌限', ['歌限', '统计歌限'], true],
  ['本团V', ['本团V']],
  ['总集篇', ['总集篇']],
  ['原V队', ['原v', '原v队', '原V', '原V队']],
  ['FES', ['FES']],
  ['不含FES', ['FES'], true],
  ['团统计VS', ['团统计VS']],
  ['团分', ['团分']],
  ['报酬', ['报酬']],
  ['联动', ['联动']],
  ['简略', ['简略', '简略版本']],
  ['详细', ['简略', '简略版本'], true],
  ['曲绘', ['曲绘', '曲绘显示']],
  ['删除', ['统计删除曲目', '删除曲目', '删除']],
  ['翻唱', ['仅翻唱', '翻唱']],
  ['仅3D', ['仅3D']],
  ['仅2D', ['仅2D']],
  ['铺满', ['铺满显示', '铺满']],
  ['文字', ['卡面', '显示卡面', '卡片展示', '曲绘', '曲绘显示'], true],
  ['花色', ['卡面', '显示卡面', '卡片展示'], true],
  ['星级', ['卡面', '显示卡面', '卡片展示', '稀有度'], true],
  ['合并', ['高星合并低星']],
];

const specializedOptions = new Set([
  '日期', '运营年', '新年当年', '新年次年', '四星', '三星', '二星', '一星', '生日', '常驻', '角色名', '隐藏角色名',
  '图文', '曲绘+文字', '仅预测',
  '角色×团体', '角色x团体', '角色团体', '团体角色', '角色×花色', '角色x花色', '角色花色', '花色角色', '花色×团体', '花色x团体', '花色团体', '团体花色',
  '角色', '团体', '技能', '矩阵',
  '花色×技能', '花色x技能', '花色技能', '按花色', '按技能', '仅最新',
  '按年份', '按团体', '按角色', '年份', '不含fes',
  '歌名', '显示歌名', '3d', '2d',
]);

export const isCheckboxOption = (value) => {
  const normalized = String(value || '').toLowerCase();
  return specializedOptions.has(normalized) || checkboxOptions.some(([token, terms]) => [token, ...terms]
    .some((candidate) => candidate.toLowerCase() === normalized));
};
