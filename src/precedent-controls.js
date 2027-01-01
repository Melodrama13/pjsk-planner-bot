import { CommandParameterError, resolveCharacterByEventPrefix, resolveCharacterName, resolveVsName } from './planner-controls.js';

const settleControls = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

export const EVENT_RECORD_CATEGORIES = new Map([
  ['全部', '全部'],
  ['首次达成', '首次达成'], ['首次', '首次达成'],
  ['间隔纪录', '间隔纪录'], ['间隔记录', '间隔纪录'], ['间隔', '间隔纪录'],
  ['花色达成', '花色达成'], ['花色', '花色达成'],
  ['首次同池', '首次同池'], ['同池', '首次同池'],
  ['数量差距', '数量差距'], ['差距', '数量差距'],
  ['连续纪录', '连续纪录'], ['连续记录', '连续纪录'], ['连续', '连续纪录'],
]);

const SCOPE_LABELS = new Map([
  ['全角色', 'all'], ['全体', 'all'], ['全部角色', 'all'], ['全员', 'all'], ['all', 'all'],
  ['全oc', 'oc'], ['oc', 'oc'],
  ['ln', 'ln'], ['mmj', 'mmj'], ['vbs', 'vbs'], ['ws', 'ws'], ['nc', 'nc'], ['25', 'nc'], ['vs', 'vs'],
]);

const ATTR_LABELS = new Map([
  ['任意', 'any'], ['不限', 'any'], ['any', 'any'],
  ['绿草', 'Pure'], ['绿', 'Pure'], ['草', 'Pure'], ['pure', 'Pure'],
  ['蓝星', 'Cool'], ['蓝', 'Cool'], ['星', 'Cool'], ['cool', 'Cool'],
  ['粉花', 'Cute'], ['粉', 'Cute'], ['花', 'Cute'], ['cute', 'Cute'],
  ['橙心', 'Happy'], ['橙', 'Happy'], ['黄', 'Happy'], ['心', 'Happy'], ['happy', 'Happy'],
  ['紫月', 'Mysterious'], ['紫', 'Mysterious'], ['月', 'Mysterious'], ['mysterious', 'Mysterious'],
]);

const ORDER_LABELS = new Map([
  ['全部', 'all'], ['all', 'all'],
  ['首次', 'first'], ['最早', 'first'], ['first', 'first'],
  ['最近', 'latest'], ['最新', 'latest'], ['latest', 'latest'],
]);

const INTERVAL_METRICS = new Map([
  ['四星', 'interval:four'],
  ['限定', 'interval:limited'],
  ['banner', 'interval:banner'], ['ban', 'interval:banner'],
  ['箱活ban', 'interval:boxBanner'], ['箱ban', 'interval:boxBanner'], ['箱活banner', 'interval:boxBanner'],
  ['混活ban', 'interval:mixedBanner'], ['混ban', 'interval:mixedBanner'], ['混活banner', 'interval:mixedBanner'],
]);

const ACHIEVEMENT_PROJECTS = new Map([
  ['花色四星', 'color'], ['color', 'color'],
  ['五色补齐', 'allColor'], ['五色', 'allColor'], ['全员五色', 'allColor'], ['allcolor', 'allColor'],
  ['技能首张', 'skillFirst'], ['skillfirst', 'skillFirst'],
  ['四星', 'count:four'],
  ['限定', 'count:limited'],
  ['分卡', 'count:pureScore'],
  ['报酬', 'count:reward'],
  ['p分', 'count:pScore'], ['pscore', 'count:pScore'],
  ['普分', 'count:scoreUp'], ['scoreup', 'count:scoreUp'],
  ['奶卡', 'count:recovery'], ['回血', 'count:recovery'],
  ['判卡', 'count:accuracy'], ['判定', 'count:accuracy'],
  ['三星', 'count:three'],
  ['二星', 'count:two'],
  ['百六限定', 'count:fesLimited'], ['百六', 'count:fesLimited'],
  ['banner', 'count:banner'], ['ban', 'count:banner'], ['全活动banner', 'count:banner'], ['全活动ban', 'count:banner'],
  ['限ban', 'count:limitedBanner'], ['限banner', 'count:limitedBanner'], ['全活动限banner', 'count:limitedBanner'], ['全活动限ban', 'count:limitedBanner'],
  ['百六限ban', 'count:fesLimitedBanner'], ['百六限banner', 'count:fesLimitedBanner'], ['全活动百六限banner', 'count:fesLimitedBanner'], ['全活动百六限ban', 'count:fesLimitedBanner'],
  ['箱ban', 'count:boxBanner'], ['箱活ban', 'count:boxBanner'], ['箱活banner', 'count:boxBanner'], ['箱banner', 'count:boxBanner'],
  ['混ban', 'count:mixedBanner'], ['混活ban', 'count:mixedBanner'], ['混活banner', 'count:mixedBanner'], ['混banner', 'count:mixedBanner'],
  ['箱限ban', 'count:boxLimitedBanner'], ['箱活限ban', 'count:boxLimitedBanner'], ['箱活限banner', 'count:boxLimitedBanner'], ['箱限banner', 'count:boxLimitedBanner'],
  ['混限ban', 'count:mixedLimitedBanner'], ['混活限ban', 'count:mixedLimitedBanner'], ['混活限banner', 'count:mixedLimitedBanner'], ['混限banner', 'count:mixedLimitedBanner'],
  ['百六箱限ban', 'count:boxFesLimitedBanner'], ['箱活百六限ban', 'count:boxFesLimitedBanner'], ['箱活百六限banner', 'count:boxFesLimitedBanner'], ['百六箱限banner', 'count:boxFesLimitedBanner'],
  ['百六混限ban', 'count:mixedFesLimitedBanner'], ['混活百六限ban', 'count:mixedFesLimitedBanner'], ['混活百六限banner', 'count:mixedFesLimitedBanner'], ['百六混限banner', 'count:mixedFesLimitedBanner'],
  ['四星间隔纪录', 'interval:four'], ['四星间隔', 'interval:four'], ['四星间隔记录', 'interval:four'],
  ['限定间隔纪录', 'interval:limited'], ['限定间隔', 'interval:limited'], ['限定间隔记录', 'interval:limited'],
  ['banner间隔纪录', 'interval:banner'], ['ban间隔纪录', 'interval:banner'], ['banner间隔', 'interval:banner'], ['ban间隔', 'interval:banner'],
  ['箱活ban间隔纪录', 'interval:boxBanner'], ['箱ban间隔纪录', 'interval:boxBanner'], ['箱活ban间隔', 'interval:boxBanner'], ['箱ban间隔', 'interval:boxBanner'],
  ['混活ban间隔纪录', 'interval:mixedBanner'], ['混ban间隔纪录', 'interval:mixedBanner'], ['混活ban间隔', 'interval:mixedBanner'], ['混ban间隔', 'interval:mixedBanner'],
]);

const SKILL_ALIASES = new Map([
  ['p分', 'p_score'], ['pscore', 'p_score'],
  ['普分', 'score_up'], ['分卡', 'score_up'], ['纯分', 'score_up'], ['scoreup', 'score_up'],
  ['判卡', 'accuracy'], ['判定', 'accuracy'],
  ['奶卡', 'recovery'], ['回血', 'recovery'],
  ['团分', 'unit_score'],
]);

const ACHIEVEMENT_SKILL_ALIASES = new Map([
  ['不限', ''], ['任意', ''], ['any', ''],
  ['p分', 'p_score'], ['pscore', 'p_score'], ['p_score', 'p_score'],
  ['普分', 'score_up'], ['scoreup', 'score_up'], ['score_up', 'score_up'],
  ['判卡', 'accuracy'], ['判定', 'accuracy'], ['accuracy', 'accuracy'],
  ['奶卡', 'recovery'], ['回血', 'recovery'], ['recovery', 'recovery'],
  ['团分', 'unit_score'], ['unit_score', 'unit_score'],
  ['cfes血分', 'cfes_l'], ['血分', 'cfes_l'], ['cfes_l', 'cfes_l'],
  ['cfes判分', 'cfes_j'], ['判分', 'cfes_j'], ['cfes_j', 'cfes_j'],
  ['bfes', 'bfes_up'], ['bfes_up', 'bfes_up'],
  ['生日卡', 'birthday'], ['生日', 'birthday'], ['birthday', 'birthday'],
]);

const PERIOD_SKILL_ALIASES = new Map([
  ...ACHIEVEMENT_SKILL_ALIASES,
  ['分卡', 'pureScore'], ['纯分', 'pureScore'], ['purescore', 'pureScore'],
]);
PERIOD_SKILL_ALIASES.delete('生日卡');
PERIOD_SKILL_ALIASES.delete('生日');
PERIOD_SKILL_ALIASES.delete('birthday');

const POOL_SKILL_ALIASES = new Map([
  ['不限', ''], ['任意', ''], ['any', ''],
  ['分卡', 'pureScore'], ['purescore', 'pureScore'],
  ['非分卡', 'nonScore'], ['nonscore', 'nonScore'],
  ['p分', 'p_score'], ['pscore', 'p_score'], ['p_score', 'p_score'],
  ['普分', 'score_up'], ['scoreup', 'score_up'], ['score_up', 'score_up'],
  ['团分', 'unit_score'], ['unit_score', 'unit_score'],
  ['奶卡', 'recovery'], ['回血', 'recovery'], ['recovery', 'recovery'],
  ['判卡', 'accuracy'], ['判定', 'accuracy'], ['accuracy', 'accuracy'],
  ['cfes血分', 'cfes_l'], ['血分', 'cfes_l'], ['cfes_l', 'cfes_l'],
  ['cfes判分', 'cfes_j'], ['判分', 'cfes_j'], ['cfes_j', 'cfes_j'],
  ['bfes', 'bfes_up'], ['bfes_up', 'bfes_up'],
  ['待定', 'pending'], ['pending', 'pending'],
]);

const POOL_RARITY_ALIASES = new Map([
  ['四星', '4'], ['4星', '4'], ['4', '4'],
  ['三星', '3'], ['3星', '3'], ['3', '3'],
  ['二星', '2'], ['2星', '2'], ['2', '2'],
  ['任意星级', ''], ['任意', ''], ['不限', ''], ['any', ''],
]);

const POOL_UNIT_ALIASES = new Map([
  ['ln', 'ln'], ['mmj', 'mmj'], ['vbs', 'vbs'], ['ws', 'ws'],
  ['nc', 'nc'], ['25', 'nc'], ['vs', 'vs'],
  ['任意组合', ''], ['任意团', ''], ['任意附属组合', ''],
]);

const PERIOD_KINDS = new Map([
  ['月份', 'month'], ['月', 'month'], ['month', 'month'],
  ['自然年', 'year'], ['年', 'year'], ['year', 'year'],
  ['运营年', 'operating'], ['operating', 'operating'],
  ['动态年', 'rollingYear'], ['rollingyear', 'rollingYear'],
  ['连续n期', 'events'], ['连续期数', 'events'], ['连续', 'events'], ['events', 'events'],
]);

const PERIOD_METRICS = new Map([
  ['四星', 'four'], ['four', 'four'],
  ['三星', 'three'], ['three', 'three'],
  ['二星', 'two'], ['two', 'two'],
  ['报酬', 'reward'], ['reward', 'reward'],
  ['同团四星', 'unitFour'], ['unitfour', 'unitFour'],
  ['sekaiv四星', 'vsUnitFour'], ['sekaiv', 'vsUnitFour'], ['团v四星', 'vsUnitFour'], ['团v', 'vsUnitFour'], ['附属团四星', 'vsUnitFour'], ['vsunitfour', 'vsUnitFour'],
  ['banner', 'banner'], ['ban', 'banner'], ['全活动banner', 'banner'], ['全活动ban', 'banner'],
  ['同团ban', 'unitBanner'], ['同团banner', 'unitBanner'], ['unitbanner', 'unitBanner'],
  ['未出男装', 'noMaleOutfit'], ['nomaleoutfit', 'noMaleOutfit'],
]);

const SHORTCUT_AFFILIATION_LABELS = new Map([
  ['五团分别', ''], ['五团', ''], ['全五团', ''],
  ['ln', 'ln'], ['mmj', 'mmj'], ['vbs', 'vbs'], ['ws', 'ws'], ['nc', 'nc'], ['25', 'nc'],
  ['原v', 'vs'], ['原vs', 'vs'], ['原生vs', 'vs'], ['vs', 'vs'],
]);

const AFFILIATION_LABELS = new Map([
  ...SHORTCUT_AFFILIATION_LABELS,
  ['不限', ''], ['全部', ''], ['any', ''],
  ['oc', ''], ['全oc', ''],
]);

const SEQUENCE_SUBMETRICS = new Map([
  ['四星', { value: 'four' }], ['出四星', { value: 'four' }], ['four', { value: 'four' }],
  ['未出四星', { value: 'noFour' }], ['无四星', { value: 'noFour' }], ['nofour', { value: 'noFour' }],
  ['报酬', { value: 'reward' }], ['出报酬', { value: 'reward' }], ['reward', { value: 'reward' }],
  ['未出报酬', { value: 'noReward' }], ['无报酬', { value: 'noReward' }], ['noreward', { value: 'noReward' }],
  ['出卡', { value: 'card' }], ['card', { value: 'card' }],
  ['同类型卡', { value: 'sameAttribute' }], ['sameattribute', { value: 'sameAttribute' }],
  ['同色', { value: 'sameAttribute', streakProperty: 'attribute' }],
  ['同技能', { value: 'sameAttribute', streakProperty: 'skill' }],
  ['数量差距', { value: 'quantityGap' }], ['差距', { value: 'quantityGap' }], ['quantitygap', { value: 'quantityGap' }],
  ['双人同池', { value: 'pair' }], ['同池', { value: 'pair' }], ['pair', { value: 'pair' }],
  ['书下同v', { value: 'songVs' }], ['书下同vs', { value: 'songVs' }], ['书下vs', { value: 'songVs' }], ['songvs', { value: 'songVs' }],
  ['同团ban', { value: 'bannerUnit' }], ['同团banner', { value: 'bannerUnit' }], ['bannerunit', { value: 'bannerUnit' }],
  ['花色缺席', { value: 'flowerGap' }], ['flowergap', { value: 'flowerGap' }],
]);

const SEQUENCE_OBSERVATION_LABELS = new Map([
  ['全部活动', 'all'], ['全部', 'all'], ['all', 'all'],
  ['本人箱活', 'ownBox'], ['ownbox', 'ownBox'],
  ['本团箱活', 'unitBox'], ['unitbox', 'unitBox'],
  ['本团非本人箱活', 'otherBox'], ['非本人箱活', 'otherBox'], ['otherbox', 'otherBox'],
  ['箱活', 'allBox'], ['allbox', 'allBox'],
  ['混活', 'mix'], ['mix', 'mix'],
  ['百六卡池', 'festival'], ['百六', 'festival'], ['festival', 'festival'],
  ['个人四星', 'cards'], ['cards', 'cards'],
  ['个人全卡', 'allCards'], ['allcards', 'allCards'],
]);

const EVENT_TYPE_LABELS = new Map([
  ['不限', ''], ['全部', ''], ['any', ''],
  ['箱活', 'box'], ['box', 'box'],
  ['混活', 'mix'], ['mix', 'mix'],
]);

const POOL_EVENT_TYPE_LABELS = new Map([
  ...EVENT_TYPE_LABELS,
  ['联动', 'collab'], ['collab', 'collab'],
]);

const GACHA_TYPE_LABELS = new Map([
  ['不限', ''], ['全部', ''], ['any', ''],
  ['常驻', 'perm'], ['perm', 'perm'],
  ['限定', 'limited'], ['limited', 'limited'],
]);

const LIMITED_KIND_LABELS = new Map([
  ['不限', ''], ['全部', ''], ['any', ''],
  ['百三', 'three'], ['three', 'three'],
  ['百六', 'six'], ['six', 'six'],
]);

const COVERAGE_LABELS = new Map([
  ['按次数', ''], ['不限', ''], ['any', ''],
  ['每期都有', 'all'], ['all', 'all'],
]);

const OPERATOR_LABELS = new Map([
  ['恰好', 'equal'], ['等于', 'equal'], ['equal', 'equal'],
  ['至少', 'atLeast'], ['大于等于', 'atLeast'], ['atleast', 'atLeast'],
  ['至多', 'atMost'], ['小于等于', 'atMost'], ['atmost', 'atMost'],
]);

const GAP_OPERATOR_LABELS = new Map([
  ['至少', 'atLeast'], ['大于等于', 'atLeast'], ['atleast', 'atLeast'],
  ['恰好', 'equal'], ['等于', 'equal'], ['equal', 'equal'],
]);

const GAP_METRICS = new Map([
  ['四星', 'four'], ['four', 'four'],
  ['限定', 'limited'], ['limited', 'limited'],
]);

const GAP_COMPARISONS = new Map([
  ['全体极差', 'range'], ['极差', 'range'], ['range', 'range'],
  ['个人落后', 'personal'], ['个人', 'personal'], ['personal', 'personal'],
]);

const STREAK_PROPERTIES = new Map([
  ['同色', 'attribute'], ['attribute', 'attribute'],
  ['同技能', 'skill'], ['skill', 'skill'],
]);

const INTERVAL_DIRECTIONS = new Map([
  ['最长', 'longest'], ['longest', 'longest'],
  ['最短', 'shortest'], ['shortest', 'shortest'],
]);

const INTERVAL_UNITS = new Map([
  ['天', 'days'], ['days', 'days'],
  ['期', 'periods'], ['periods', 'periods'],
]);

const INTERVAL_HISTORY = new Map([
  ['最高纪录', 'false'], ['最高', 'false'], ['false', 'false'],
  ['历史突破', 'true'], ['突破', 'true'], ['true', 'true'],
]);

const ADVANCED_RULE_ALIASES = new Map([
  ['仅里程碑', { candidates: ['仅里程碑'] }],
  ['里程碑', { candidates: ['仅里程碑'] }],
  ['仅连续期数破纪录', { candidates: ['仅连续期数破纪录'] }],
  ['仅破纪录', { candidates: ['仅连续期数破纪录'] }],
  ['破纪录', { candidates: ['仅连续期数破纪录'] }],
  ['排除初音未来', { candidates: ['排除初音未来'] }],
  ['排除初音', { candidates: ['排除初音未来'] }],
  ['排除miku', { candidates: ['排除初音未来'] }],
  ['不含初音', { candidates: ['排除初音未来'] }],
  ['不含miku', { candidates: ['排除初音未来'] }],
  ['限定计入歌限', { candidates: ['限定计入歌限'] }],
  ['计入歌限', { candidates: ['限定计入歌限'] }],
  ['歌限', { candidates: ['限定计入歌限'] }],
  ['限定计入发限wl', { candidates: ['限定计入发限WL'] }],
  ['计入发限wl', { candidates: ['限定计入发限WL'] }],
  ['发限wl', { candidates: ['限定计入发限WL'] }],
  ['wl3', { candidates: ['限定计入发限WL'] }],
  ['计入wl3', { candidates: ['限定计入发限WL'] }],
  ['限定计入wl3', { candidates: ['限定计入发限WL'] }],
  ['分卡计入团分', { candidates: ['分卡计入团分'] }],
  ['计入团分', { candidates: ['分卡计入团分'] }],
  ['团分', { candidates: ['分卡计入团分'] }],
  ['百六计入fes', { candidates: ['百六计入FES'] }],
  ['百六fes', { candidates: ['百六计入FES'] }],
  ['三星/二星仅报酬', { candidates: ['三星/二星仅报酬'] }],
  ['三星二星仅报酬', { candidates: ['三星/二星仅报酬'] }],
  ['低星仅报酬', { candidates: ['三星/二星仅报酬'] }],
  ['仅报酬', { candidates: ['三星/二星仅报酬'] }],
  ['报酬计入联动', { candidates: ['报酬计入联动'] }],
  ['联动报酬', { candidates: ['报酬计入联动'] }],
  ['同池计入fes', { candidates: ['同池计入FES', '计入FES'] }],
  ['同池仅计入本团v', { candidates: ['同池仅计入本团V'] }],
  ['仅本团v', { candidates: ['同池仅计入本团V'] }],
  ['本团v', { candidates: ['同池仅计入本团V'] }],
  ['活动计入wl', { candidates: ['活动计入WL', '计入WL'] }],
  ['计入wl', { candidates: ['计入WL', '活动计入WL'] }],
  ['含wl', { candidates: ['计入WL', '活动计入WL'] }],
  ['wl', { candidates: ['计入WL', '活动计入WL'] }],
  ['计入联动', { candidates: ['计入联动', '报酬计入联动'] }],
  ['含联动', { candidates: ['计入联动', '报酬计入联动'] }],
  ['联动', { candidates: ['计入联动', '报酬计入联动'] }],
  ['计入fes', { candidates: ['计入FES', '同池计入FES', '百六计入FES'] }],
  ['含fes', { candidates: ['计入FES', '同池计入FES', '百六计入FES'] }],
  ['fes', { candidates: ['计入FES', '同池计入FES', '百六计入FES'] }],
  ['计入生日卡', { candidates: ['计入生日卡'] }],
  ['含生日卡', { candidates: ['计入生日卡'] }],
  ['生日卡', { candidates: ['计入生日卡'] }],
  ['生日', { candidates: ['计入生日卡'] }],
  ['统计非完整期间', { candidates: ['统计非完整期间'] }],
  ['非完整期间', { candidates: ['统计非完整期间'] }],
  ['非完整', { candidates: ['统计非完整期间'] }],
  ['含非完整', { candidates: ['统计非完整期间'] }],
  ['新年计入下一年', { candidates: ['新年计入下一年'] }],
  ['新年次年', { candidates: ['新年计入下一年'] }],
  ['新年当年', { candidates: ['新年计入下一年'], forceChecked: false }],
]);

export const PRECEDENT_SHORTCUTS = Object.freeze([
  { key: '未出男装', usage: '/查先例 未出男装 [月份|自然年|运营年|动态年|连续N期] [时段]' },
  { key: '间隔纪录', usage: '/查先例 间隔纪录 [四星|限定|Ban|箱Ban|混Ban] [最长|最短] [天|期] [范围或角色] [历史突破]' },
  { key: '五色补齐', usage: '/查先例 五色补齐 [范围或角色] [MAX|MIN|数字] [全部|首次|最近]' },
  { key: '花色四星', usage: '/查先例 花色四星 [绿草|蓝星|粉花|橙心|紫月|任意] [范围或角色] [MAX|MIN|数字] [全部|首次|最近]' },
  { key: '技能首张', usage: '/查先例 技能首张 [P分|普分|判卡|奶卡|团分] [花色] [范围或角色] [全部|首次|最近]' },
  { key: '连续', usage: '/查先例 连续 <四星|未出四星|报酬|未出报酬|同色|同技能|花色缺席|数量差距|书下VS> [范围或角色] [MAX|数字] [全部|首次|最近]' },
  { key: 'sekaiv四星', usage: '/查先例 sekaiv四星 [五团分别|LN|MMJ|VBS|WS|NC|原V] [VS角色] [周期/时段] [活动/卡片/技能] [MAX|MIN|数字] [全部|首次|最近]' },
]);

export const PRECEDENT_FAMILY_HELP = new Map([
  ['达成', [
    '用法：/查先例 达成 [键=值 ...]',
    '项目=：花色四星(默认)、五色补齐、技能首张；卡片数量(四星/限定/分卡/报酬/P分/普分/奶卡/判卡/三星/二星/百六限定)；Banner次数(Ban/限Ban/百六限Ban/箱Ban/混Ban/箱限Ban/混限Ban/百六箱限Ban/百六混限Ban)；间隔纪录(四星间隔/限定间隔/Ban间隔/箱Ban间隔/混Ban间隔)。',
    '通用键：范围=、角色=、数量=(MAX|MIN|整数)、花色=、技能=、结果=(全部|首次|最近)、依据=(是|前N|1,2|全部|否)、条件=、取消=。',
    '间隔专属：纪录=(最长|最短)、单位=(天|期)、过程=(最高纪录|历史突破)。',
    '示例：/查先例 达成 项目=四星 范围=全OC 数量=MAX 条件=仅里程碑 结果=首次',
  ].join('\n')],
  ['连续', [
    '用法：/查先例 连续 [键=值 ...]（也兼容快捷写法 /查先例 连续 未出四星 LN MAX）',
    '项目=：出四星(默认)、未出四星、出报酬、未出报酬、出卡、同类型卡、同色、同技能、数量差距、双人同池、书下同V、同团Ban、花色缺席。',
    '通用键：范围=、序列=(全部活动|本人箱活|本团箱活|本团非本人箱活|箱活|混活|百六卡池|个人四星|个人全卡)、角色=/角色一=、角色二=、箱主=/观察角色=、VS=、特征=(同色|同技能)、花色=、技能=、卡片=(不限|常驻|限定)、数量=、结果=、依据=(是|前N|1,2|全部|否)、条件=、取消=。',
    '数量差距专属：指标=(四星|限定)、比较=(全体极差|个人落后)、角色=、持续=、差值条件=(至少|恰好)、差值=(≥3整数)。',
    '示例：/查先例 连续 项目=双人同池 序列=本团箱活 角色=天马司 角色二=凤笑梦 数量=MAX 条件=计入FES',
  ].join('\n')],
  ['期间', [
    '用法：/查先例 期间 [键=值 ...]',
    '项目=：Banner(默认)、四星、三星、二星、报酬、同团四星、sekaiv四星、同团Ban、未出男装。',
    '周期键：周期=(月份|自然年|运营年|动态年|连续N期)、时段=(全部|YYYY|YYYY年|YYYY-MM|YYYY年M月|第N年|#活动编号|YYYY/M/D—YYYY/M/D)、期数=(整数)。',
    '筛选键：范围=、角色=、覆盖=(按次数|每期都有)、活动=(不限|箱活|混活)、卡池=/卡片=(不限|常驻|限定)、限定分类=(不限|百三|百六)、技能=、次数条件=(恰好|至少|至多)、次数=/数量=、结果=、依据=(是|前N|1,2|全部|否)、条件=、取消=。',
    'sekaiv四星专属：附属团=(五团分别|LN|MMJ|VBS|WS|NC|原V)、虚拟歌手=(VS角色名或缩写)、张数=(MAX|MIN|非负整数)。',
    '示例：/查先例 期间 项目=同团四星 范围=LN 覆盖=每期都有 周期=自然年 时段=2025 条件=计入FES',
    '示例：/查先例 期间 项目=sekaiv四星 附属团=WS 虚拟歌手=MEIKO 技能=团分 取消=新年计入下一年',
  ].join('\n')],
  ['配置', [
    '用法：/查先例 配置 [键=值 ...]',
    '基础键：UP数=(不限|MAX|MIN|整数)、活动=(不限|箱活|混活|联动)、卡池=(不限|常驻|限定)、结果=、依据=(是|前N|1,2|全部|否)、条件=、取消=。',
    '卡片槽位：卡=无(清空为0张条件)，或 卡=/卡1=..卡10= 逗号分隔任意顺序：星级(四星/三星/二星/任意)、技能(分卡/非分卡/P分/普分/团分/奶卡/判卡/CFES血分/CFES判分/BFES/待定)、花色(绿草/蓝星/粉花/橙心/紫月)、附属组合(LN/MMJ/VBS/WS/NC/VS)。',
    '示例：/查先例 配置 UP数=3 活动=混活 卡池=限定 卡=四星,普分,紫月,LN 卡=四星,奶卡,蓝星 条件=计入FES',
  ].join('\n')],
]);

export const PRECEDENT_HELP_TEXT = [
  '用法：/查先例 <快捷项> [参数] 或 /查先例 <达成|连续|期间|配置> [键=值 ...]（纯规则查询，无需 AI）：',
  ...PRECEDENT_SHORTCUTS.map(item => `- ${item.usage}`),
  '通用展开依据：依据=是（默认前 2 条）、依据=前N、依据=1,2、依据=全部（>30 条时仅导出已展开的前 5 条）；快捷写法也可直接加 依据 / 全部展开依据。',
  '完整结构化模式（发送 /查先例 达成 help、/查先例 连续 help、/查先例 期间 help、/查先例 配置 help 查看详表）：',
  '- /查先例 达成 项目=四星 范围=全OC 数量=MAX 条件=仅里程碑 结果=首次',
  '- /查先例 连续 项目=数量差距 指标=四星 比较=全体极差 差值=3 持续=MAX',
  '- /查先例 期间 项目=同团四星 范围=LN 覆盖=每期都有 周期=自然年 时段=2025',
  '- /查先例 配置 UP数=3 活动=混活 卡池=限定 卡=四星,普分 卡=四星,奶卡',
].join('\n');

export const parseEventTargetToken = (token) => {
  const raw = String(token ?? '').trim();
  if (!raw) return null;
  const numeric = raw.match(/^#?([1-9]\d*)$/);
  if (numeric) return { eventId: numeric[1], eventQuery: '', raw };

  const wl = raw.match(/^(ln|mmj|vbs|ws|nc|vs)\s*wl([1-9]\d*)(?:\s*p([1-9]\d*))?$/i);
  if (wl) {
    const unit = wl[1].toUpperCase();
    const part = wl[3] ? ` P${wl[3]}` : '';
    return { eventId: '', eventQuery: `${unit} WL${wl[2]}${part}`, raw };
  }

  const series = raw.match(/^(.+?)([1-9]\d*)(箱活?|混活?)?$/);
  if (series) {
    const entry = resolveCharacterByEventPrefix(series[1]);
    if (entry?.singleMark) {
      const kind = series[3]?.startsWith('混') ? '混' : '箱';
      return { eventId: '', eventQuery: `${entry.singleMark}${series[2]}${kind}`, raw };
    }
  }
  return null;
};

const combineWorldLinkTokens = (tokens) => {
  const merged = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const cur = tokens[i];
    const next = tokens[i + 1];
    if (next && /^(?:ln|mmj|vbs|ws|nc|vs)$/i.test(cur) && /^wl[1-9]\d*$/i.test(next)) {
      const part = tokens[i + 2];
      if (part && /^p[1-9]\d*$/i.test(part)) {
        merged.push(`${cur} ${next} ${part}`);
        i += 2;
      } else {
        merged.push(`${cur} ${next}`);
        i += 1;
      }
    } else {
      merged.push(cur);
    }
  }
  return merged;
};

export const parseEventDetailsArgs = (args = []) => {
  const tokens = combineWorldLinkTokens(args.map(item => String(item ?? '').trim()).filter(Boolean));
  if (!tokens.length) return { eventId: '', eventQuery: '', raw: '' };
  if (tokens.length > 1) {
    throw new CommandParameterError('参数错误：用法：/活动详情 [编号或简称]，例如 /活动详情 231、/活动详情 桃3混、/活动详情 mfy6、/活动详情 志步3箱。');
  }
  const target = parseEventTargetToken(tokens[0]);
  if (!target) {
    throw new CommandParameterError('参数错误：活动编号或简称无效。用法：/活动详情 [编号或简称]，例如 /活动详情 231、/活动详情 桃3混、/活动详情 mfy6、/活动详情 志步3箱。');
  }
  return target;
};

export const parseEventRecordsArgs = (args = []) => {
  const tokens = combineWorldLinkTokens(args.map(item => String(item ?? '').trim()).filter(Boolean));
  let target = null;
  let category = '';
  const help = '用法：/本期纪录 [编号或简称] [分类]（例如 /本期纪录 232、/本期纪录 志步3箱、/本期纪录 mfy6 间隔纪录），可用分类：全部、首次达成、间隔纪录、花色达成、首次同池、数量差距、连续纪录。';
  for (const token of tokens) {
    const matchedCategory = EVENT_RECORD_CATEGORIES.get(token);
    if (matchedCategory) {
      if (category) throw new CommandParameterError(`参数错误：只能指定一个里程碑分类。${help}`);
      category = matchedCategory;
      continue;
    }
    const parsedTarget = parseEventTargetToken(token);
    if (parsedTarget) {
      if (target) throw new CommandParameterError(`参数错误：只能指定一个活动。${help}`);
      target = parsedTarget;
      continue;
    }
    throw new CommandParameterError(`参数错误：本期纪录包含不支持的参数。${help}`);
  }
  return {
    eventId: target?.eventId || '',
    eventQuery: target?.eventQuery || '',
    raw: target?.raw || '',
    category: category === '全部' ? '' : category,
  };
};

const parseThresholdToken = (token, { allowZero = false, allowEmpty = false } = {}) => {
  const raw = String(token ?? '').trim();
  const upper = raw.toUpperCase();
  if (allowEmpty && ['不限', '任意', '全部', 'ANY', ''].includes(upper)) return '';
  if (upper === 'MAX' || upper === 'MIN') return upper;
  if (/^\d+$/.test(upper)) {
    const num = Number(upper);
    if (allowZero ? num >= 0 : num >= 1) return upper;
  }
  return null;
};

const parseRuleList = (rawValue, defaultChecked) => {
  const items = String(rawValue ?? '')
    .split(/[,，、+]+/)
    .map(item => item.trim())
    .filter(Boolean);
  if (!items.length) {
    throw new CommandParameterError('参数错误：更多条件列表不能为空。');
  }
  const rules = [];
  for (let item of items) {
    let checked = defaultChecked;
    if (item.startsWith('-') || item.startsWith('!') || item.startsWith('！')) {
      checked = false;
      item = item.slice(1).trim();
    }
    const def = ADVANCED_RULE_ALIASES.get(item.toLowerCase());
    if (!def) {
      throw new CommandParameterError('参数错误：包含不支持的更多条件选项。可用示例：仅里程碑、计入FES、计入WL、计入联动、限定计入歌限、限定计入发限WL、分卡计入团分、计入生日卡、排除初音未来、统计非完整期间、新年计入下一年。');
    }
    rules.push({
      candidates: def.candidates,
      checked: typeof def.forceChecked === 'boolean' ? (defaultChecked ? def.forceChecked : !def.forceChecked) : checked,
    });
  }
  return rules;
};

const parsePoolCardSlot = (rawValue) => {
  const tokens = String(rawValue ?? '')
    .split(/[,，、/|]+/)
    .map(item => item.trim())
    .filter(Boolean);
  if (!tokens.length) {
    throw new CommandParameterError('参数错误：配置卡片条件不能为空。可用维度：星级、技能、花色、附属组合，例如 卡=四星,普分,紫月,LN。');
  }
  const slot = { rarity: '4', skill: '', attribute: '', unit: '' };
  const seen = new Set();
  for (const token of tokens) {
    const lower = token.toLowerCase();
    if (POOL_RARITY_ALIASES.has(lower)) {
      if (seen.has('rarity')) throw new CommandParameterError('参数错误：同一张卡片条件中不能重复指定星级。');
      slot.rarity = POOL_RARITY_ALIASES.get(lower);
      seen.add('rarity');
    } else if (POOL_SKILL_ALIASES.has(lower)) {
      if (seen.has('skill')) throw new CommandParameterError('参数错误：同一张卡片条件中不能重复指定技能。');
      slot.skill = POOL_SKILL_ALIASES.get(lower);
      seen.add('skill');
    } else if (ATTR_LABELS.has(lower)) {
      if (seen.has('attribute')) throw new CommandParameterError('参数错误：同一张卡片条件中不能重复指定花色。');
      const attr = ATTR_LABELS.get(lower);
      slot.attribute = attr === 'any' ? '' : attr;
      seen.add('attribute');
    } else if (POOL_UNIT_ALIASES.has(lower)) {
      if (seen.has('unit')) throw new CommandParameterError('参数错误：同一张卡片条件中不能重复指定附属组合。');
      slot.unit = POOL_UNIT_ALIASES.get(lower);
      seen.add('unit');
    } else {
      throw new CommandParameterError('参数错误：卡片条件包含不支持的值。可用：四星/三星/二星/任意、技能(分卡/非分卡/P分/普分/团分/奶卡/判卡/CFES血分/CFES判分/BFES/待定)、花色(绿草/蓝星/粉花/橙心/紫月)、组合(LN/MMJ/VBS/WS/NC/VS)。');
    }
  }
  return slot;
};

const parseKvPairs = (tokens, family) => {
  const entries = [];
  for (const token of tokens) {
    const eqIndex = token.search(/[=＝]/);
    if (eqIndex <= 0) {
      throw new CommandParameterError(`参数错误：${family}模式需使用“键=值”格式。\n${PRECEDENT_FAMILY_HELP.get(family)}`);
    }
    const key = token.slice(0, eqIndex).trim();
    const value = token.slice(eqIndex + 1).trim();
    if (!key) {
      throw new CommandParameterError(`参数错误：${family}模式存在空的键名。\n${PRECEDENT_FAMILY_HELP.get(family)}`);
    }
    entries.push({ key, keyLower: key.toLowerCase(), value, valueLower: value.toLowerCase() });
  }
  return entries;
};

const DEFAULT_EVIDENCE_COUNT = 2;
const MAX_EVIDENCE_COUNT = 30;
const EVIDENCE_KEYS = new Set(['依据', '展开依据', '查看依据', 'evidence']);
const isEvidenceKv = token => /^(?:依据|展开依据|查看依据|evidence)[=＝]/i.test(String(token ?? '').trim());

export const parseEvidenceValue = (rawValue) => {
  const raw = String(rawValue ?? '').trim();
  const lower = raw.toLowerCase();
  if (['否', '不展开', '关闭', '无', 'false', '0', 'off', 'no'].includes(lower)) {
    return { mode: 'none' };
  }
  if (['是', '展开', '查看', '默认', 'true', 'on', 'yes'].includes(lower)) {
    return { mode: 'count', count: DEFAULT_EVIDENCE_COUNT };
  }
  if (['全部', '全部展开', '全展开', 'all'].includes(lower)) {
    return { mode: 'all' };
  }
  const firstN = raw.match(/^前([1-9]\d*)(?:条|项)?$/);
  if (firstN) {
    const count = Number(firstN[1]);
    if (count >= 1 && count <= MAX_EVIDENCE_COUNT) {
      return { mode: 'count', count };
    }
    throw new CommandParameterError(`参数错误：依据展开条数需在 1~${MAX_EVIDENCE_COUNT} 之间，或使用 全部。`);
  }
  if (/^[1-9]\d*(?:[,，、][1-9]\d*)*$/.test(raw)) {
    const indices = [...new Set(raw.split(/[,，、]/).map(Number))].sort((a, b) => a - b);
    if (indices.every(n => n >= 1 && n <= MAX_EVIDENCE_COUNT)) {
      return { mode: 'indices', indices };
    }
    throw new CommandParameterError(`参数错误：依据序号需在 1~${MAX_EVIDENCE_COUNT} 之间，或使用 全部。`);
  }
  throw new CommandParameterError('参数错误：依据参数只支持 是（默认前2条）、前N、序号（如 1,2）、全部 或 否。');
};

const extractShortcutEvidence = (tokens) => {
  const remaining = [];
  let evidence = { mode: 'none' };
  let seen = false;
  for (const token of tokens) {
    if (['依据', '展开依据', '查看依据'].includes(token)) {
      if (seen) throw new CommandParameterError('参数错误：依据参数不能重复指定。');
      evidence = { mode: 'count', count: DEFAULT_EVIDENCE_COUNT };
      seen = true;
    } else if (['全部展开依据', '展开全部依据', '全部依据', '依据全部'].includes(token)) {
      if (seen) throw new CommandParameterError('参数错误：依据参数不能重复指定。');
      evidence = { mode: 'all' };
      seen = true;
    } else if (isEvidenceKv(token)) {
      if (seen) throw new CommandParameterError('参数错误：依据参数不能重复指定。');
      const eqIndex = token.search(/[=＝]/);
      evidence = parseEvidenceValue(token.slice(eqIndex + 1));
      seen = true;
    } else {
      remaining.push(token);
    }
  }
  return { remaining, evidence };
};

const parseOrderValue = (value) => {
  const mapped = ORDER_LABELS.get(String(value ?? '').trim().toLowerCase());
  if (!mapped) throw new CommandParameterError('参数错误：结果参数只支持 全部、首次、最近。');
  return mapped;
};

const parseScopeValue = (value) => {
  const mapped = SCOPE_LABELS.get(String(value ?? '').trim().toLowerCase());
  if (!mapped) throw new CommandParameterError('参数错误：范围参数只支持 全角色、全OC、LN、MMJ、VBS、WS、NC、VS。');
  return mapped;
};

const parsePersonValue = (value, label) => {
  const raw = String(value ?? '').trim();
  if (['', '不限', '任意', '全部', 'any'].includes(raw.toLowerCase())) return '';
  const name = resolveCharacterName(raw);
  if (!name) throw new CommandParameterError(`参数错误：${label}无效，请输入有效角色名或缩写。`);
  return name;
};

const parseStructuredAchievement = (tokens) => {
  const entries = parseKvPairs(tokens, '达成');
  let project = 'color';
  let scope = '';
  let character = '';
  let threshold = '';
  let attribute = '';
  let skill = '';
  let direction = '';
  let unit = '';
  let intervalHistory = '';
  let order = 'all';
  let evidence = { mode: 'none' };
  const advancedRules = [];

  for (const { key, keyLower, value, valueLower } of entries) {
    if (key === '项目' || keyLower === 'project') {
      if (!ACHIEVEMENT_PROJECTS.has(valueLower)) {
        throw new CommandParameterError(`参数错误：不支持的达成项目。\n${PRECEDENT_FAMILY_HELP.get('达成')}`);
      }
      project = ACHIEVEMENT_PROJECTS.get(valueLower);
    } else if (key === '范围' || keyLower === 'scope') {
      scope = parseScopeValue(value);
    } else if (key === '角色' || keyLower === 'character') {
      character = parsePersonValue(value, '角色');
    } else if (key === '数量' || key === '次数' || keyLower === 'threshold') {
      const parsed = parseThresholdToken(value);
      if (parsed === null) throw new CommandParameterError('参数错误：数量需为 MAX、MIN 或正整数。');
      threshold = parsed;
    } else if (key === '花色' || keyLower === 'attribute') {
      if (!ATTR_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：花色只支持 任意、绿草、蓝星、粉花、橙心、紫月。');
      attribute = ATTR_LABELS.get(valueLower);
    } else if (key === '技能' || keyLower === 'skill') {
      if (!ACHIEVEMENT_SKILL_ALIASES.has(valueLower) || valueLower === '生日卡' || valueLower === '生日' || valueLower === 'birthday') {
        throw new CommandParameterError('参数错误：不支持的达成技能。可用：不限、P分、普分、判卡、奶卡、团分、CFES血分、CFES判分、BFES。');
      }
      skill = ACHIEVEMENT_SKILL_ALIASES.get(valueLower);
    } else if (key === '纪录' || key === '方向' || keyLower === 'direction') {
      if (!INTERVAL_DIRECTIONS.has(valueLower)) throw new CommandParameterError('参数错误：纪录排序只支持 最长 或 最短。');
      direction = INTERVAL_DIRECTIONS.get(valueLower);
    } else if (key === '单位' || keyLower === 'unit') {
      if (!INTERVAL_UNITS.has(valueLower)) throw new CommandParameterError('参数错误：间隔单位只支持 天 或 期。');
      unit = INTERVAL_UNITS.get(valueLower);
    } else if (key === '过程' || key === '历史' || keyLower === 'history') {
      if (!INTERVAL_HISTORY.has(valueLower)) throw new CommandParameterError('参数错误：间隔过程只支持 最高纪录 或 历史突破。');
      intervalHistory = INTERVAL_HISTORY.get(valueLower);
    } else if (key === '结果' || key === '排序' || keyLower === 'order') {
      order = parseOrderValue(value);
    } else if (EVIDENCE_KEYS.has(keyLower)) {
      evidence = parseEvidenceValue(value);
    } else if (['条件', '规则', '更多条件', '口径', '含', '开启'].includes(key)) {
      advancedRules.push(...parseRuleList(value, true));
    } else if (['取消', '排除', '不含', '关闭'].includes(key)) {
      advancedRules.push(...parseRuleList(value, false));
    } else {
      throw new CommandParameterError(`参数错误：达成模式不支持该参数键。\n${PRECEDENT_FAMILY_HELP.get('达成')}`);
    }
  }

  const isInterval = project.startsWith('interval:');
  const isCount = project.startsWith('count:');
  const isSkillFirst = project === 'skillFirst';
  if (project === 'allColor' && attribute) {
    throw new CommandParameterError('参数错误：五色补齐项目不支持指定花色。');
  }
  if ((isSkillFirst || isInterval) && threshold) {
    throw new CommandParameterError('参数错误：当前达成项目不支持指定数量。');
  }
  if ((isCount || isInterval) && skill) {
    throw new CommandParameterError('参数错误：当前达成项目不支持筛选技能。');
  }
  if (isInterval && attribute) {
    throw new CommandParameterError('参数错误：间隔纪录项目不支持指定花色。');
  }
  if (!isInterval && (direction || unit || intervalHistory)) {
    throw new CommandParameterError('参数错误：纪录/单位/过程参数仅适用于间隔纪录项目。');
  }
  if (isSkillFirst && ['cfes_l', 'cfes_j', 'bfes_up'].includes(skill)) {
    throw new CommandParameterError('参数错误：技能首张不支持筛选 FES 技能。');
  }

  const primaryFields = [{ ariaLabel: '达成项目', value: project }];
  const preRuleFields = [
    ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
    ...(character ? [{ ariaLabel: '角色', value: character }] : []),
    ...(isInterval && direction ? [{ ariaLabel: '间隔排序', value: direction }] : []),
    ...(isInterval && unit ? [{ ariaLabel: '间隔单位', value: unit }] : []),
    ...(isInterval && intervalHistory ? [{ ariaLabel: '间隔历史', value: intervalHistory }] : []),
    ...(attribute ? [{ ariaLabel: '花色', value: attribute }] : []),
  ];
  const postRuleFields = skill
    ? [{ ariaLabel: isSkillFirst ? '技能' : '筛选技能', value: skill }]
    : [];
  const thresholdFields = threshold
    ? [{ ariaLabel: '数量', value: threshold, matchNumericLabel: true }]
    : [];

  return {
    shortcut: `达成:${project}`,
    familyLabel: '达成',
    primaryFields,
    preRuleFields,
    advancedRules,
    postRuleFields,
    thresholdFields,
    fields: [...primaryFields, ...preRuleFields, ...postRuleFields, ...thresholdFields],
    order,
    evidence,
  };
};

const parseStructuredSequence = (tokens) => {
  const entries = parseKvPairs(tokens, '连续');
  let metric = 'four';
  let streakProperty = '';
  let scope = '';
  let sequence = '';
  let character = '';
  let secondCharacter = '';
  let sequenceOwner = '';
  let vs = '';
  let attribute = '';
  let skill = '';
  let gachaType = '';
  let threshold = '';
  let gapMetric = '';
  let gapComparison = '';
  let gapOperator = '';
  let gapThreshold = '';
  let order = 'all';
  let evidence = { mode: 'none' };
  const advancedRules = [];

  for (const { key, keyLower, value, valueLower } of entries) {
    if (key === '项目' || keyLower === 'project' || keyLower === 'metric') {
      const sub = SEQUENCE_SUBMETRICS.get(valueLower);
      if (!sub) throw new CommandParameterError(`参数错误：不支持的连续项目。\n${PRECEDENT_FAMILY_HELP.get('连续')}`);
      metric = sub.value;
      if (sub.streakProperty && !streakProperty) streakProperty = sub.streakProperty;
    } else if (key === '范围' || keyLower === 'scope') {
      scope = parseScopeValue(value);
    } else if (key === '序列' || key === '观察序列' || keyLower === 'sequence') {
      if (!SEQUENCE_OBSERVATION_LABELS.has(valueLower)) {
        throw new CommandParameterError('参数错误：不支持的观察序列。可用：全部活动、本人箱活、本团箱活、本团非本人箱活、箱活、混活、百六卡池、个人四星、个人全卡。');
      }
      sequence = SEQUENCE_OBSERVATION_LABELS.get(valueLower);
    } else if (key === '角色' || key === '角色一' || keyLower === 'character') {
      character = parsePersonValue(value, '角色');
    } else if (key === '角色二' || key === '同行角色' || keyLower === 'secondcharacter') {
      secondCharacter = parsePersonValue(value, '角色二');
    } else if (key === '箱主' || key === '观察角色' || key === '箱活角色' || keyLower === 'owner') {
      sequenceOwner = parsePersonValue(value, '箱活角色');
    } else if (keyLower === 'vs' || key === '书下vs') {
      if (['', '不限', '任意', '全部', 'any'].includes(valueLower)) {
        vs = '';
      } else {
        const resolvedVs = resolveVsName(value);
        if (!resolvedVs) throw new CommandParameterError('参数错误：书下VS参数无效。');
        vs = resolvedVs;
      }
    } else if (key === '特征' || key === '卡片特征' || keyLower === 'property') {
      if (!STREAK_PROPERTIES.has(valueLower)) throw new CommandParameterError('参数错误：卡片特征只支持 同色 或 同技能。');
      streakProperty = STREAK_PROPERTIES.get(valueLower);
    } else if (key === '花色' || key === '筛选花色' || keyLower === 'attribute') {
      if (!ATTR_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：花色只支持 任意、绿草、蓝星、粉花、橙心、紫月。');
      attribute = ATTR_LABELS.get(valueLower);
    } else if (key === '技能' || key === '筛选技能' || keyLower === 'skill') {
      if (!ACHIEVEMENT_SKILL_ALIASES.has(valueLower)) {
        throw new CommandParameterError('参数错误：不支持的连续技能筛选。可用：不限、P分、普分、判卡、奶卡、团分、CFES血分、CFES判分、BFES、生日卡。');
      }
      skill = ACHIEVEMENT_SKILL_ALIASES.get(valueLower);
    } else if (key === '卡片' || key === '卡片类型' || keyLower === 'gachatype') {
      if (!GACHA_TYPE_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：卡片类型只支持 不限、常驻、限定。');
      gachaType = GACHA_TYPE_LABELS.get(valueLower);
    } else if (key === '指标' || keyLower === 'gapmetric') {
      if (!GAP_METRICS.has(valueLower)) throw new CommandParameterError('参数错误：差距指标只支持 四星 或 限定。');
      gapMetric = GAP_METRICS.get(valueLower);
    } else if (key === '比较' || keyLower === 'gapcomparison') {
      if (!GAP_COMPARISONS.has(valueLower)) throw new CommandParameterError('参数错误：差距比较只支持 全体极差 或 个人落后。');
      gapComparison = GAP_COMPARISONS.get(valueLower);
    } else if (key === '差值条件' || keyLower === 'gapoperator') {
      if (!GAP_OPERATOR_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：差值条件只支持 至少 或 恰好。');
      gapOperator = GAP_OPERATOR_LABELS.get(valueLower);
    } else if (key === '差值' || keyLower === 'gapthreshold') {
      if (!/^\d+$/.test(value) || Number(value) < 3) {
        throw new CommandParameterError('参数错误：差值需为大于等于 3 的整数。');
      }
      gapThreshold = value;
    } else if (['持续', '持续期数', '数量', '次数', 'threshold'].includes(keyLower)) {
      const parsed = parseThresholdToken(value);
      if (parsed === null) throw new CommandParameterError('参数错误：数量/持续期数需为 MAX、MIN 或正整数。');
      threshold = parsed;
    } else if (key === '结果' || key === '排序' || keyLower === 'order') {
      order = parseOrderValue(value);
    } else if (EVIDENCE_KEYS.has(keyLower)) {
      evidence = parseEvidenceValue(value);
    } else if (['条件', '规则', '更多条件', '口径', '含', '开启'].includes(key)) {
      advancedRules.push(...parseRuleList(value, true));
    } else if (['取消', '排除', '不含', '关闭'].includes(key)) {
      advancedRules.push(...parseRuleList(value, false));
    } else {
      throw new CommandParameterError(`参数错误：连续模式不支持该参数键。\n${PRECEDENT_FAMILY_HELP.get('连续')}`);
    }
  }

  if (metric === 'quantityGap') {
    const primaryFields = [
      { ariaLabel: '连续项目', value: 'quantityGap' },
      ...(gapMetric ? [{ ariaLabel: '差距指标', value: gapMetric }] : []),
      ...(gapComparison ? [{ ariaLabel: '差距比较', value: gapComparison }] : []),
    ];
    const preRuleFields = [
      ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
      ...(gapOperator ? [{ ariaLabel: '差值条件', value: gapOperator }] : []),
    ];
    // Apply character after advancedRules so 取消=排除初音未来 exposes 初音未来 first.
    const postRuleFields = character ? [{ ariaLabel: '角色', value: character }] : [];
    const thresholdFields = [
      ...(gapThreshold ? [{ ariaLabel: '差值', value: gapThreshold, matchNumericLabel: true }] : []),
      ...(threshold ? [{ ariaLabel: '持续期数', value: threshold, matchNumericLabel: true }] : []),
    ];
    return {
      shortcut: '连续:quantityGap',
      familyLabel: '连续',
      primaryFields,
      preRuleFields,
      advancedRules,
      postRuleFields,
      thresholdFields,
      fields: [...primaryFields, ...preRuleFields, ...postRuleFields, ...thresholdFields],
      order,
      evidence,
    };
  }

  if (skill === 'birthday' && sequence === 'allCards') {
    const hasBirthdayRule = advancedRules.some(rule => rule.candidates.includes('计入生日卡'));
    if (!hasBirthdayRule) {
      advancedRules.unshift({ candidates: ['计入生日卡'], checked: true });
    }
  }

  const primaryFields = [
    { ariaLabel: '连续项目', value: metric },
    ...(sequence ? [{ ariaLabel: '观察序列', value: sequence }] : []),
    ...(metric === 'sameAttribute' && streakProperty ? [{ ariaLabel: '卡片特征', value: streakProperty }] : []),
  ];
  const preRuleFields = [
    ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
    ...(character ? [{ ariaLabel: '角色', value: character }] : []),
    ...(secondCharacter ? [{ ariaLabel: '同行角色', value: secondCharacter }] : []),
    ...(sequenceOwner ? [{ ariaLabel: '箱活角色', value: sequenceOwner }] : []),
    ...(vs ? [{ ariaLabel: '书下VS', value: vs }] : []),
    ...(attribute ? [{ ariaLabel: metric === 'flowerGap' ? '花色' : '筛选花色', value: attribute }] : []),
    ...(gachaType ? [{ ariaLabel: '卡片类型', value: gachaType }] : []),
  ];
  const postRuleFields = skill ? [{ ariaLabel: '技能', value: skill }] : [];
  const thresholdFields = threshold
    ? [{ ariaLabel: '数量', value: threshold, matchNumericLabel: true }]
    : [];

  return {
    shortcut: `连续:${metric}`,
    familyLabel: '连续',
    primaryFields,
    preRuleFields,
    advancedRules,
    postRuleFields,
    thresholdFields,
    fields: [...primaryFields, ...preRuleFields, ...postRuleFields, ...thresholdFields],
    order,
    evidence,
  };
};

const normalizeSlashDate = (rawDate) => {
  const match = rawDate.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (!match) return null;
  return `${match[1]}/${Number(match[2])}/${Number(match[3])}`;
};

const parsePeriodValueToken = (rawValue, periodKind) => {
  const value = String(rawValue ?? '').trim();
  if (/^(?:全部|all)$/i.test(value)) return 'all';

  const yearMatch = value.match(/^(\d{4})(?:年|运营年)?$/);
  if (yearMatch) return yearMatch[1];

  const monthMatch = value.match(/^(\d{4})(?:-|年)(\d{1,2})月?$/);
  if (monthMatch) {
    const month = Number(monthMatch[2]);
    if (month < 1 || month > 12) return null;
    return `${monthMatch[1]}-${String(month).padStart(2, '0')}`;
  }

  if (/^第[1-9]\d*年$/.test(value)) return value;

  if (/^rollingYear:[1-9]\d*:1$/i.test(value)) {
    return `rollingYear:${value.split(':')[1]}:1`;
  }

  const eventRef = value.match(/^#([1-9]\d*)$/);
  if (eventRef && periodKind === 'rollingYear') {
    return `rollingYear:${eventRef[1]}:1`;
  }

  const singleDate = normalizeSlashDate(value);
  if (singleDate) return singleDate;

  const rangeMatch = value.match(/^(\d{4}[/-]\d{1,2}[/-]\d{1,2})\s*(?:—|–|~|-)\s*(\d{4}[/-]\d{1,2}[/-]\d{1,2})$/);
  if (rangeMatch) {
    const start = normalizeSlashDate(rangeMatch[1]);
    const end = normalizeSlashDate(rangeMatch[2]);
    if (start && end) return `${start}—${end}`;
  }

  return null;
};

const parseStructuredPeriod = (tokens) => {
  const entries = parseKvPairs(tokens, '期间');
  let metric = 'banner';
  let periodKind = '';
  let periodLength = '';
  let rawPeriodValue = '';
  let scope = '';
  let character = '';
  let affiliation = null;
  let virtualSinger = null;
  let coverage = '';
  let eventType = '';
  let gachaType = '';
  let limitedKind = '';
  let skill = '';
  let operator = '';
  let threshold = '';
  let order = 'all';
  let evidence = { mode: 'none' };
  const advancedRules = [];

  for (const { key, keyLower, value, valueLower } of entries) {
    if (key === '项目' || keyLower === 'project' || keyLower === 'metric') {
      if (!PERIOD_METRICS.has(valueLower)) throw new CommandParameterError(`参数错误：不支持的期间项目。\n${PRECEDENT_FAMILY_HELP.get('期间')}`);
      metric = PERIOD_METRICS.get(valueLower);
    } else if (key === '周期' || key === '统计周期' || keyLower === 'periodkind') {
      const rolling = value.match(/^连续([1-9]\d*)期$/);
      if (rolling) {
        periodKind = 'events';
        periodLength = rolling[1];
      } else if (PERIOD_KINDS.has(valueLower)) {
        periodKind = PERIOD_KINDS.get(valueLower);
      } else {
        throw new CommandParameterError('参数错误：统计周期只支持 月份、自然年、运营年、动态年、连续N期。');
      }
    } else if (key === '期数' || key === '连续期数' || keyLower === 'periodlength') {
      if (!/^[1-9]\d*$/.test(value)) throw new CommandParameterError('参数错误：连续期数需为正整数。');
      periodLength = value;
      if (!periodKind) periodKind = 'events';
    } else if (key === '时段' || key === '统计时段' || keyLower === 'periodvalue') {
      rawPeriodValue = value;
    } else if (key === '范围' || keyLower === 'scope') {
      scope = parseScopeValue(value);
    } else if (key === '附属团' || key === '附属组合' || keyLower === 'affiliation') {
      if (!AFFILIATION_LABELS.has(valueLower)) {
        throw new CommandParameterError('参数错误：附属团只支持 五团分别、LN、MMJ、VBS、WS、NC、原V。');
      }
      affiliation = AFFILIATION_LABELS.get(valueLower);
    } else if (key === '虚拟歌手' || keyLower === 'vs') {
      if (['', '不限', '任意', '全部', 'any'].includes(valueLower)) {
        virtualSinger = '';
      } else {
        const resolved = resolveVsName(value);
        if (!resolved) {
          throw new CommandParameterError('参数错误：虚拟歌手无效，仅支持初音未来、镜音铃、镜音连、巡音流歌、MEIKO、KAITO。');
        }
        virtualSinger = resolved;
      }
    } else if (key === '角色' || keyLower === 'character') {
      character = parsePersonValue(value, '角色');
    } else if (key === '覆盖' || key === '期间覆盖' || keyLower === 'coverage') {
      if (!COVERAGE_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：期间覆盖只支持 按次数 或 每期都有。');
      coverage = COVERAGE_LABELS.get(valueLower);
    } else if (key === '活动' || key === '活动类型' || keyLower === 'eventtype') {
      if (!EVENT_TYPE_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：活动类型只支持 不限、箱活、混活。');
      eventType = EVENT_TYPE_LABELS.get(valueLower);
    } else if (['卡池', '卡池类型', '卡片', '卡片类型', 'gachatype'].includes(keyLower)) {
      if (!GACHA_TYPE_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：卡池/卡片类型只支持 不限、常驻、限定。');
      gachaType = GACHA_TYPE_LABELS.get(valueLower);
    } else if (key === '限定分类' || keyLower === 'limitedkind') {
      if (!LIMITED_KIND_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：限定分类只支持 不限、百三、百六。');
      limitedKind = LIMITED_KIND_LABELS.get(valueLower);
    } else if (key === '技能' || keyLower === 'skill') {
      if (!PERIOD_SKILL_ALIASES.has(valueLower)) {
        throw new CommandParameterError('参数错误：不支持的期间技能筛选。可用：不限、分卡、P分、普分、判卡、奶卡、团分、CFES血分、CFES判分、BFES。');
      }
      skill = PERIOD_SKILL_ALIASES.get(valueLower);
    } else if (['次数条件', '比较', 'operator'].includes(keyLower)) {
      if (!OPERATOR_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：次数条件只支持 恰好、至少、至多。');
      operator = OPERATOR_LABELS.get(valueLower);
    } else if (['次数', '数量', '张数', 'threshold'].includes(keyLower)) {
      const parsed = parseThresholdToken(value, { allowZero: true });
      if (parsed === null) throw new CommandParameterError('参数错误：次数/数量需为 MAX、MIN 或非负整数。');
      threshold = parsed;
    } else if (key === '结果' || key === '排序' || keyLower === 'order') {
      order = parseOrderValue(value);
    } else if (EVIDENCE_KEYS.has(keyLower)) {
      evidence = parseEvidenceValue(value);
    } else if (['条件', '规则', '更多条件', '口径', '含', '开启'].includes(key)) {
      advancedRules.push(...parseRuleList(value, true));
    } else if (['取消', '排除', '不含', '关闭'].includes(key)) {
      advancedRules.push(...parseRuleList(value, false));
    } else {
      throw new CommandParameterError(`参数错误：期间模式不支持该参数键。\n${PRECEDENT_FAMILY_HELP.get('期间')}`);
    }
  }

  let resolvedSinger = '';
  if (metric === 'vsUnitFour') {
    if (scope) {
      throw new CommandParameterError('参数错误：sekaiv四星项目请使用 附属团=（五团分别/LN/MMJ/VBS/WS/NC/原V），不支持 范围=。');
    }
    if (coverage) {
      throw new CommandParameterError('参数错误：sekaiv四星项目不支持 覆盖= 参数。');
    }
    if (character && virtualSinger) {
      throw new CommandParameterError('参数错误：虚拟歌手和角色参数不能同时指定。');
    }
    resolvedSinger = virtualSinger !== null ? virtualSinger : character;
    if (resolvedSinger && !resolveVsName(resolvedSinger)) {
      throw new CommandParameterError('参数错误：sekaiv四星项目的虚拟歌手仅支持初音未来、镜音铃、镜音连、巡音流歌、MEIKO、KAITO。');
    }
  } else {
    if (affiliation !== null) {
      throw new CommandParameterError('参数错误：附属团参数仅适用于 sekaiv四星 项目。');
    }
    if (virtualSinger !== null) {
      throw new CommandParameterError('参数错误：虚拟歌手参数仅适用于 sekaiv四星 项目。');
    }
  }

  let periodValue = '';
  if (rawPeriodValue) {
    const parsedPeriod = parsePeriodValueToken(rawPeriodValue, periodKind);
    if (!parsedPeriod) {
      throw new CommandParameterError('参数错误：统计时段格式无效。可用：全部、2025、2025年、2025-03、2025年3月、第6年，或动态年 #活动编号 / YYYY/M/D—YYYY/M/D。');
    }
    periodValue = parsedPeriod;
  }

  const isBanner = metric === 'banner' || metric === 'unitBanner';
  const primaryFields = [
    { ariaLabel: '期间项目', value: metric },
    ...(periodKind ? [{ ariaLabel: '统计周期', value: periodKind }] : []),
    ...(periodKind === 'events' && periodLength ? [{ ariaLabel: '连续期数', inputValue: periodLength }] : []),
    ...(eventType ? [{ ariaLabel: '活动类型', value: eventType }] : []),
    ...(gachaType ? [{ ariaLabel: isBanner ? '卡池类型' : '卡片类型', value: gachaType }] : []),
  ];
  const preRuleFields = metric === 'vsUnitFour'
    ? [
      ...(affiliation !== null ? [{ ariaLabel: '附属团', value: affiliation }] : []),
      ...(resolvedSinger ? [{ ariaLabel: '虚拟歌手', value: resolvedSinger }] : []),
      ...(limitedKind ? [{ ariaLabel: '限定分类', value: limitedKind }] : []),
      ...(skill ? [{ ariaLabel: '技能', value: skill }] : []),
      ...(operator ? [{ ariaLabel: '次数条件', value: operator }] : []),
    ]
    : [
      ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
      ...(coverage ? [{ ariaLabel: '期间覆盖', value: coverage }] : []),
      ...(character ? [{ ariaLabel: '角色', value: character }] : []),
      ...(limitedKind ? [{ ariaLabel: '限定分类', value: limitedKind }] : []),
      ...(skill ? [{ ariaLabel: '技能', value: skill }] : []),
      ...(operator ? [{ ariaLabel: '次数条件', value: operator }] : []),
    ];
  // Apply 统计时段 after advancedRules so 统计非完整期间 / 新年计入下一年 update periodOptions first.
  const postRuleFields = periodKind !== 'events' && periodValue
    ? [{ ariaLabel: '统计时段', value: periodValue, matchLabel: periodValue !== 'all' }]
    : [];
  const thresholdFields = threshold
    ? [{ ariaLabel: '数量', value: threshold, matchNumericLabel: true }]
    : [];

  return {
    shortcut: `期间:${metric}`,
    familyLabel: '期间',
    primaryFields,
    preRuleFields,
    advancedRules,
    postRuleFields,
    thresholdFields,
    fields: [...primaryFields, ...preRuleFields, ...postRuleFields, ...thresholdFields],
    order,
    evidence,
  };
};

const parseStructuredPool = (tokens) => {
  const entries = parseKvPairs(tokens, '配置');
  let threshold = null;
  let eventType = '';
  let gachaType = '';
  let order = 'all';
  let evidence = { mode: 'none' };
  let clearCardSlots = false;
  const cardSlots = [];
  const indexedSlots = new Map();
  const advancedRules = [];

  for (const { key, keyLower, value, valueLower } of entries) {
    const indexedCard = key.match(/^卡片?([1-9]|10)$/);
    if (keyLower === 'up数' || key === '数量' || keyLower === 'threshold') {
      const parsed = parseThresholdToken(value, { allowZero: true, allowEmpty: true });
      if (parsed === null) throw new CommandParameterError('参数错误：UP数需为 不限、MAX、MIN 或非负整数。');
      threshold = parsed;
    } else if (key === '活动' || key === '配置活动' || keyLower === 'eventtype') {
      if (!POOL_EVENT_TYPE_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：配置活动只支持 不限、箱活、混活、联动。');
      eventType = POOL_EVENT_TYPE_LABELS.get(valueLower);
    } else if (key === '卡池' || key === '配置卡池' || keyLower === 'gachatype') {
      if (!GACHA_TYPE_LABELS.has(valueLower)) throw new CommandParameterError('参数错误：配置卡池只支持 不限、常驻、限定。');
      gachaType = GACHA_TYPE_LABELS.get(valueLower);
    } else if (key === '卡' || key === '卡片' || keyLower === 'card') {
      if (['无', '空', 'none', '0'].includes(valueLower)) {
        clearCardSlots = true;
      } else {
        cardSlots.push(parsePoolCardSlot(value));
      }
    } else if (indexedCard) {
      indexedSlots.set(Number(indexedCard[1]), parsePoolCardSlot(value));
    } else if (key === '结果' || key === '排序' || keyLower === 'order') {
      order = parseOrderValue(value);
    } else if (EVIDENCE_KEYS.has(keyLower)) {
      evidence = parseEvidenceValue(value);
    } else if (['条件', '规则', '更多条件', '口径', '含', '开启'].includes(key)) {
      advancedRules.push(...parseRuleList(value, true));
    } else if (['取消', '排除', '不含', '关闭'].includes(key)) {
      advancedRules.push(...parseRuleList(value, false));
    } else {
      throw new CommandParameterError(`参数错误：配置模式不支持该参数键。\n${PRECEDENT_FAMILY_HELP.get('配置')}`);
    }
  }

  const orderedIndexed = [...indexedSlots.entries()].sort((a, b) => a[0] - b[0]).map(([, slot]) => slot);
  const allSlots = [...orderedIndexed, ...cardSlots];
  if (clearCardSlots && allSlots.length > 0) {
    throw new CommandParameterError('参数错误：卡=无 不能与其他卡片条件同时使用。');
  }
  if (allSlots.length > 10) {
    throw new CommandParameterError('参数错误：配置模式最多支持 10 张卡片条件。');
  }

  const primaryFields = [
    ...(eventType ? [{ ariaLabel: '配置活动', value: eventType }] : []),
    ...(gachaType ? [{ ariaLabel: '配置卡池', value: gachaType }] : []),
  ];
  const thresholdFields = threshold !== null
    ? [{ ariaLabel: '数量', value: threshold, matchNumericLabel: true }]
    : [];

  return {
    shortcut: '配置',
    familyLabel: '配置',
    primaryFields,
    preRuleFields: [],
    clearCardSlots,
    cardSlots: allSlots,
    advancedRules,
    postRuleFields: [],
    thresholdFields,
    fields: [...primaryFields, ...thresholdFields],
    order,
    evidence,
  };
};

export const parsePrecedentSearchArgs = (args = []) => {
  const tokens = args.map(item => String(item ?? '').trim()).filter(Boolean);
  if (!tokens.length || ['help', '帮助'].includes(tokens[0].toLowerCase())) {
    throw new CommandParameterError(PRECEDENT_HELP_TEXT);
  }
  const head = tokens[0];
  const headLower = head.toLowerCase();
  const rest = tokens.slice(1);

  if (PRECEDENT_FAMILY_HELP.has(head) && rest.length === 1 && ['help', '帮助'].includes(rest[0].toLowerCase())) {
    throw new CommandParameterError(PRECEDENT_FAMILY_HELP.get(head));
  }

  if (head === '达成') return parseStructuredAchievement(rest);
  if (head === '期间') return parseStructuredPeriod(rest);
  if (head === '配置') return parseStructuredPool(rest);
  if (head === '连续' && rest.length >= 1 && rest.some(token => /[=＝]/.test(token) && !isEvidenceKv(token))) {
    return parseStructuredSequence(rest);
  }

  if (['sekaiv四星', 'sekaiv', '团v四星', '团v'].includes(headLower)) {
    if (rest.length >= 1 && rest.some(token => /[=＝]/.test(token) && !isEvidenceKv(token))) {
      return parseStructuredPeriod(['项目=sekaiv四星', ...rest]);
    }
    const { remaining: vsRest, evidence: vsEvidence } = extractShortcutEvidence(rest);
    const usage = PRECEDENT_SHORTCUTS.find(item => item.key === 'sekaiv四星').usage;
    let affiliation = null;
    let vsSinger = '';
    let periodKind = '';
    let periodLength = '';
    let periodValue = '';
    let eventType = '';
    let gachaType = '';
    let limitedKind = '';
    let skill = '';
    let threshold = '';
    let order = 'all';
    const advancedRules = [];
    for (const token of vsRest) {
      const lower = token.toLowerCase();
      const rollingEvents = token.match(/^连续([1-9]\d*)期$/);
      if (rollingEvents) {
        periodKind = 'events';
        periodLength = rollingEvents[1];
      } else if (PERIOD_KINDS.has(lower)) {
        periodKind = PERIOD_KINDS.get(lower);
      } else if (SHORTCUT_AFFILIATION_LABELS.has(lower)) {
        affiliation = SHORTCUT_AFFILIATION_LABELS.get(lower);
      } else if (resolveVsName(token)) {
        vsSinger = resolveVsName(token);
      } else if (['箱活', '混活'].includes(token)) {
        eventType = EVENT_TYPE_LABELS.get(lower);
      } else if (['常驻', '限定'].includes(token)) {
        gachaType = GACHA_TYPE_LABELS.get(lower);
      } else if (['百三', '百六'].includes(token)) {
        limitedKind = LIMITED_KIND_LABELS.get(lower);
        if (!gachaType) gachaType = 'limited';
      } else if (PERIOD_SKILL_ALIASES.has(lower) && !['不限', '任意', 'any'].includes(lower)) {
        skill = PERIOD_SKILL_ALIASES.get(lower);
      } else if (token === '新年当年') {
        advancedRules.push({ candidates: ['新年计入下一年'], checked: false });
      } else if (token === '新年次年') {
        advancedRules.push({ candidates: ['新年计入下一年'], checked: true });
      } else if (ORDER_LABELS.has(lower)) {
        order = ORDER_LABELS.get(lower);
      } else if (!/^(?:全部|all)$/i.test(token)) {
        let inferredKind = periodKind;
        if (!inferredKind) {
          if (/^#[1-9]\d*$/.test(token) || /^\d{4}[/-]\d{1,2}[/-]\d{1,2}\s*(?:—|–|~|-)\s*\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(token)) {
            inferredKind = 'rollingYear';
          } else if (/^第[1-9]\d*年$/.test(token) || /^\d{4}运营年$/.test(token)) {
            inferredKind = 'operating';
          } else if (/^\d{4}(?:-|年)\d{1,2}月?$/.test(token)) {
            inferredKind = 'month';
          }
        }
        const parsedPeriod = parsePeriodValueToken(token, inferredKind);
        if (parsedPeriod) {
          periodKind = inferredKind;
          periodValue = parsedPeriod;
        } else {
          const parsedThreshold = parseThresholdToken(token, { allowZero: true });
          if (parsedThreshold !== null) {
            threshold = parsedThreshold;
          } else {
            throw new CommandParameterError(`参数错误：sekaiv四星包含不支持的参数。用法：${usage}`);
          }
        }
      } else {
        throw new CommandParameterError(`参数错误：sekaiv四星包含不支持的参数。用法：${usage}`);
      }
    }
    const primaryFields = [
      { ariaLabel: '期间项目', value: 'vsUnitFour' },
      ...(periodKind ? [{ ariaLabel: '统计周期', value: periodKind }] : []),
      ...(periodKind === 'events' && periodLength ? [{ ariaLabel: '连续期数', inputValue: periodLength }] : []),
      ...(eventType ? [{ ariaLabel: '活动类型', value: eventType }] : []),
      ...(gachaType ? [{ ariaLabel: '卡片类型', value: gachaType }] : []),
    ];
    const preRuleFields = [
      ...(affiliation !== null ? [{ ariaLabel: '附属团', value: affiliation }] : []),
      ...(vsSinger ? [{ ariaLabel: '虚拟歌手', value: vsSinger }] : []),
      ...(limitedKind ? [{ ariaLabel: '限定分类', value: limitedKind }] : []),
      ...(skill ? [{ ariaLabel: '技能', value: skill }] : []),
    ];
    const postRuleFields = periodKind !== 'events' && periodValue
      ? [{ ariaLabel: '统计时段', value: periodValue, matchLabel: periodValue !== 'all' }]
      : [];
    const thresholdFields = threshold
      ? [{ ariaLabel: '数量', value: threshold, matchNumericLabel: true }]
      : [];
    return {
      shortcut: 'sekaiv四星',
      familyLabel: '期间',
      primaryFields,
      preRuleFields,
      advancedRules,
      postRuleFields,
      thresholdFields,
      fields: [...primaryFields, ...preRuleFields, ...postRuleFields, ...thresholdFields],
      order,
      evidence: vsEvidence,
    };
  }

  const { remaining: shortcutRest, evidence: shortcutEvidence } = extractShortcutEvidence(rest);

  if (head === '未出男装') {
    let periodKind = 'month';
    let periodLength = null;
    let periodValue = 'all';
    for (const token of shortcutRest) {
      const rollingEvents = token.match(/^连续([1-9]\d*)期$/);
      if (PERIOD_KINDS.has(token)) {
        periodKind = PERIOD_KINDS.get(token);
      } else if (rollingEvents) {
        periodKind = 'events';
        periodLength = Number(rollingEvents[1]);
      } else if (/^(?:\d{4}(?:-\d{1,2})?|第[1-9]\d*年|all|全部)$/i.test(token)) {
        periodValue = /^全部$/i.test(token) ? 'all' : token;
      } else {
        throw new CommandParameterError(`参数错误：未出男装包含不支持的参数。用法：${PRECEDENT_SHORTCUTS[0].usage}`);
      }
    }
    return {
      shortcut: '未出男装',
      familyLabel: '期间',
      fields: [
        { ariaLabel: '期间项目', value: 'noMaleOutfit' },
        { ariaLabel: '统计周期', value: periodKind },
        ...(periodKind === 'events' && periodLength
          ? [{ ariaLabel: '连续期数', inputValue: String(periodLength) }]
          : [{ ariaLabel: '统计时段', value: periodValue, matchLabel: periodValue !== 'all' }]),
      ],
      order: 'all',
      evidence: shortcutEvidence,
    };
  }

  if (head === '间隔纪录' || head === '间隔记录' || head === '最长间隔' || head === '最短间隔') {
    let project = 'interval:four';
    let direction = head === '最短间隔' ? 'shortest' : 'longest';
    let unit = 'days';
    let scope = '';
    let character = '';
    let intervalHistory = '';
    for (const token of shortcutRest) {
      const lower = token.toLowerCase();
      if (INTERVAL_METRICS.has(lower)) project = INTERVAL_METRICS.get(lower);
      else if (token === '最长') direction = 'longest';
      else if (token === '最短') direction = 'shortest';
      else if (token === '天') unit = 'days';
      else if (token === '期') unit = 'periods';
      else if (token === '历史突破') intervalHistory = 'true';
      else if (SCOPE_LABELS.has(lower)) scope = SCOPE_LABELS.get(lower);
      else if (resolveCharacterName(token)) character = resolveCharacterName(token);
      else throw new CommandParameterError(`参数错误：间隔纪录包含不支持的参数。用法：${PRECEDENT_SHORTCUTS[1].usage}`);
    }
    return {
      shortcut: '间隔纪录',
      familyLabel: '达成',
      fields: [
        { ariaLabel: '达成项目', value: project },
        ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
        ...(character ? [{ ariaLabel: '角色', value: character }] : []),
        { ariaLabel: '间隔排序', value: direction },
        { ariaLabel: '间隔单位', value: unit },
        ...(intervalHistory ? [{ ariaLabel: '间隔历史', value: intervalHistory }] : []),
      ],
      order: 'all',
      evidence: shortcutEvidence,
    };
  }

  if (head === '五色补齐' || head === '五色' || head === '全员五色') {
    let scope = '';
    let character = '';
    let threshold = 'MAX';
    let order = 'all';
    for (const token of shortcutRest) {
      const lower = token.toLowerCase();
      if (SCOPE_LABELS.has(lower)) scope = SCOPE_LABELS.get(lower);
      else if (resolveCharacterName(token)) character = resolveCharacterName(token);
      else if (ORDER_LABELS.has(token)) order = ORDER_LABELS.get(token);
      else if (parseThresholdToken(token) !== null) threshold = parseThresholdToken(token);
      else throw new CommandParameterError(`参数错误：五色补齐包含不支持的参数。用法：${PRECEDENT_SHORTCUTS[2].usage}`);
    }
    return {
      shortcut: '五色补齐',
      familyLabel: '达成',
      fields: [
        { ariaLabel: '达成项目', value: 'allColor' },
        ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
        ...(character ? [{ ariaLabel: '角色', value: character }] : []),
        { ariaLabel: '数量', value: threshold, matchNumericLabel: true },
      ],
      order,
      evidence: shortcutEvidence,
    };
  }

  if (head === '花色四星') {
    let attribute = 'any';
    let scope = '';
    let character = '';
    let threshold = 'MAX';
    let order = 'all';
    for (const token of shortcutRest) {
      const lower = token.toLowerCase();
      if (ATTR_LABELS.has(lower)) attribute = ATTR_LABELS.get(lower);
      else if (SCOPE_LABELS.has(lower)) scope = SCOPE_LABELS.get(lower);
      else if (resolveCharacterName(token)) character = resolveCharacterName(token);
      else if (ORDER_LABELS.has(token)) order = ORDER_LABELS.get(token);
      else if (parseThresholdToken(token) !== null) threshold = parseThresholdToken(token);
      else throw new CommandParameterError(`参数错误：花色四星包含不支持的参数。用法：${PRECEDENT_SHORTCUTS[3].usage}`);
    }
    return {
      shortcut: '花色四星',
      familyLabel: '达成',
      fields: [
        { ariaLabel: '达成项目', value: 'color' },
        ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
        ...(character ? [{ ariaLabel: '角色', value: character }] : []),
        { ariaLabel: '数量', value: threshold, matchNumericLabel: true },
        { ariaLabel: '花色', value: attribute },
      ],
      order,
      evidence: shortcutEvidence,
    };
  }

  if (head === '技能首张') {
    let skill = '';
    let attribute = '';
    let scope = '';
    let character = '';
    let order = 'all';
    for (const token of shortcutRest) {
      const lower = token.toLowerCase();
      if (SKILL_ALIASES.has(lower)) skill = SKILL_ALIASES.get(lower);
      else if (ATTR_LABELS.has(lower)) attribute = ATTR_LABELS.get(lower);
      else if (SCOPE_LABELS.has(lower)) scope = SCOPE_LABELS.get(lower);
      else if (resolveCharacterName(token)) character = resolveCharacterName(token);
      else if (ORDER_LABELS.has(token)) order = ORDER_LABELS.get(token);
      else throw new CommandParameterError(`参数错误：技能首张包含不支持的参数。用法：${PRECEDENT_SHORTCUTS[4].usage}`);
    }
    return {
      shortcut: '技能首张',
      familyLabel: '达成',
      fields: [
        { ariaLabel: '达成项目', value: 'skillFirst' },
        ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
        ...(character ? [{ ariaLabel: '角色', value: character }] : []),
        ...(attribute ? [{ ariaLabel: '花色', value: attribute }] : []),
        ...(skill ? [{ ariaLabel: '技能', value: skill }] : []),
      ],
      order,
      evidence: shortcutEvidence,
    };
  }

  if (head === '连续' || SEQUENCE_SUBMETRICS.has(headLower)) {
    const subToken = head === '连续' ? shortcutRest[0] : head;
    const subArgs = head === '连续' ? shortcutRest.slice(1) : shortcutRest;
    const sub = SEQUENCE_SUBMETRICS.get(String(subToken ?? '').toLowerCase());
    if (!sub) {
      throw new CommandParameterError(`参数错误：连续查询需要指定子项。用法：${PRECEDENT_SHORTCUTS[5].usage}`);
    }
    let scope = '';
    let character = '';
    let vs = '';
    let attribute = '';
    let threshold = '';
    let order = 'all';
    for (const token of subArgs) {
      const lower = token.toLowerCase();
      if (SCOPE_LABELS.has(lower)) scope = SCOPE_LABELS.get(lower);
      else if (ATTR_LABELS.has(lower)) attribute = ATTR_LABELS.get(lower);
      else if (sub.value === 'songVs' && resolveVsName(token)) vs = resolveVsName(token);
      else if (resolveCharacterName(token)) character = resolveCharacterName(token);
      else if (ORDER_LABELS.has(token)) order = ORDER_LABELS.get(token);
      else if (parseThresholdToken(token) !== null) threshold = parseThresholdToken(token);
      else throw new CommandParameterError(`参数错误：连续查询包含不支持的参数。用法：${PRECEDENT_SHORTCUTS[5].usage}`);
    }
    return {
      shortcut: `连续:${sub.value}`,
      familyLabel: '连续',
      fields: [
        { ariaLabel: '连续项目', value: sub.value },
        ...(scope ? [{ ariaLabel: '角色范围', value: scope }] : []),
        ...(sub.streakProperty ? [{ ariaLabel: '卡片特征', value: sub.streakProperty }] : []),
        ...(vs ? [{ ariaLabel: '书下VS', value: vs }] : []),
        ...(character ? [{ ariaLabel: '角色', value: character }] : []),
        ...(attribute ? [{ ariaLabel: '花色', value: attribute }] : []),
        ...(threshold ? [{ ariaLabel: sub.value === 'quantityGap' ? '持续期数' : '数量', value: threshold, matchNumericLabel: true }] : []),
      ],
      order,
      evidence: shortcutEvidence,
    };
  }

  throw new CommandParameterError(`参数错误：未识别的查先例快捷项。\n${PRECEDENT_HELP_TEXT}`);
};

const verifyPickedEventId = async (page, requestedId) => {
  const picker = page.locator('.history-record-picker-input').first();
  await picker.waitFor({ state: 'visible', timeout: 15_000 });
  const currentTitle = await picker.getAttribute('title').catch(() => '') || '';
  const currentValue = await picker.inputValue().catch(() => '') || '';
  const combined = `${currentTitle} ${currentValue}`.trim();
  const matched = combined.match(/#([1-9]\d*)/);
  const actualId = matched ? matched[1] : '';
  if (requestedId) {
    const exactMatch = new RegExp(`#${requestedId}(?:\\b|\\D|$)`).test(combined);
    if (!exactMatch) {
      throw new CommandParameterError(`参数错误：未找到编号为 #${requestedId} 的已公开活动（当前回退为 ${actualId ? `#${actualId}` : '未知'}）。`);
    }
  }
  return actualId || requestedId;
};

const selectEventByQuery = async (page, { eventId = '', eventQuery = '' } = {}) => {
  if (!eventQuery) return verifyPickedEventId(page, eventId);
  const picker = page.locator('.history-record-picker-input').first();
  await picker.waitFor({ state: 'visible', timeout: 15_000 });
  await picker.click();
  await picker.fill(eventQuery);
  await settleControls(page);
  const matched = await page.evaluate((query) => {
    const normal = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
    const needle = normal(query);
    const options = [...document.querySelectorAll('.history-record-picker-option')];
    for (let index = 0; index < options.length; index += 1) {
      const text = (options[index].textContent || '').trim();
      const parts = text.split('·').map(item => item.trim());
      const shortLabel = normal(parts[1] || '');
      if (shortLabel === needle) {
        const idMatch = text.match(/^#?([1-9]\d*)/);
        return { index, id: idMatch ? idMatch[1] : '', label: text };
      }
    }
    return null;
  }, eventQuery);
  if (!matched) {
    await picker.press('Escape').catch(() => {});
    throw new CommandParameterError(`参数错误：未找到与“${eventQuery}”匹配的已公开活动。`);
  }
  await page.locator('.history-record-picker-option').nth(matched.index).click();
  await settleControls(page);
  return matched.id;
};

export const configureEventDetailsPanel = async (page, target = {}) => {
  const panel = page.locator('#history-precedent-panel');
  await panel.waitFor({ state: 'visible', timeout: 30_000 });
  const actualId = await selectEventByQuery(page, target);
  await panel.locator('.history-event-details').waitFor({ state: 'visible', timeout: 15_000 });
  await panel.locator('.precedent-export-btn:not([disabled])').waitFor({ state: 'visible', timeout: 15_000 });
  await settleControls(page);
  return { eventId: actualId };
};

export const configureEventRecordsPanel = async (page, { eventId = '', eventQuery = '', raw = '', category = '' } = {}) => {
  const panel = page.locator('#history-precedent-panel');
  await panel.waitFor({ state: 'visible', timeout: 30_000 });
  const actualId = await selectEventByQuery(page, { eventId, eventQuery, raw });
  await settleControls(page);
  if (category) {
    const button = panel.locator('.precedent-categories button').filter({ hasText: category }).first();
    if (!(await button.isVisible().catch(() => false))) {
      throw new CommandParameterError(`活动 #${actualId || '?'} 暂无“${category}”类别的里程碑纪录。`);
    }
    await button.click();
    await settleControls(page);
  }
  const exportBtn = panel.locator('.precedent-export-btn').first();
  if (await exportBtn.isDisabled().catch(() => true)) {
    throw new CommandParameterError(`活动 #${actualId || '?'} 暂无可导出的本期纪录。`);
  }
  return { eventId: actualId, category: category || '全部' };
};

const selectByAriaLabel = async (panel, { ariaLabel, value, inputValue, matchLabel = false, matchNumericLabel = false }) => {
  if (inputValue !== undefined) {
    const input = panel.locator(`input[aria-label="${ariaLabel}"]`).first();
    await input.waitFor({ state: 'visible', timeout: 10_000 });
    await input.fill(String(inputValue));
    return;
  }
  const select = panel.locator(`select[aria-label="${ariaLabel}"]`).first();
  const visible = await select.waitFor({ state: 'visible', timeout: 6_000 }).then(() => true).catch(() => false);
  if (!visible) {
    throw new CommandParameterError(`参数错误：当前查询模式下不支持筛选“${ariaLabel}”。`);
  }
  const outcome = await select.evaluate((el, { target, fuzzyLabel, numericLabel }) => {
    const options = [...el.options].map(opt => ({ value: opt.value, text: (opt.textContent || '').trim() }));
    let found = options.find(opt => opt.value === target);
    if (!found && numericLabel) {
      if (/^\d+$/.test(target)) {
        found = options.find(opt => opt.text === target || opt.text.startsWith(`${target}(`));
      } else if (target === 'MIN') {
        found = options.find(opt => opt.text.includes('MIN'));
      } else if (target === 'MAX') {
        found = options.find(opt => opt.text.includes('MAX'));
      }
    }
    if (!found && fuzzyLabel) {
      found = options.find(opt => opt.text === target)
        || options.find(opt => opt.text.startsWith(`${target} `) || opt.text.startsWith(`${target}·`))
        || options.find(opt => opt.value.includes(target) || opt.text.includes(target));
    }
    if (!found) return { ok: false, options: options.slice(0, 12).map(o => o.text || o.value) };
    if (el.value !== found.value) {
      el.value = found.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return { ok: true, value: found.value };
  }, { target: String(value), fuzzyLabel: matchLabel, numericLabel: matchNumericLabel });
  if (!outcome.ok) {
    throw new CommandParameterError(`参数错误：“${ariaLabel}”所选值不可用。可用示例：${outcome.options.join('、')}`);
  }
};

const applyPoolCardSlots = async (page, form, cardSlots, { clearCardSlots = false } = {}) => {
  const targetCount = clearCardSlots ? 0 : cardSlots.length;
  if (!clearCardSlots && !cardSlots?.length) return;
  const addBtn = form.locator('.configuration-add').first();
  let count = await form.locator('.configuration-card').count();
  while (count < targetCount) {
    await addBtn.click();
    await settleControls(page);
    count = await form.locator('.configuration-card').count();
  }
  while (count > targetCount) {
    await form.locator(`.configuration-card button[aria-label="删除卡片条件 ${count}"]`).first().click();
    await settleControls(page);
    count = await form.locator('.configuration-card').count();
  }
  for (let i = 0; i < targetCount; i += 1) {
    const slot = cardSlots[i];
    const index = i + 1;
    await selectByAriaLabel(form, { ariaLabel: `星级 ${index}`, value: slot.rarity ?? '4' });
    await settleControls(page);
    await selectByAriaLabel(form, { ariaLabel: `技能 ${index}`, value: slot.skill ?? '' });
    await selectByAriaLabel(form, { ariaLabel: `花色 ${index}`, value: slot.attribute ?? '' });
    await selectByAriaLabel(form, { ariaLabel: `附属组合 ${index}`, value: slot.unit ?? '' });
    await settleControls(page);
  }
};

const applyAdvancedRules = async (page, form, rules) => {
  if (!rules?.length) return;
  const details = form.locator('.precedent-advanced').first();
  const visible = await details.isVisible().catch(() => false);
  if (!visible) {
    throw new CommandParameterError('参数错误：当前查询模式下没有可配置的更多条件。');
  }
  const isOpen = await details.evaluate(el => el.hasAttribute('open'));
  if (!isOpen) {
    await details.locator('summary').first().click();
    await settleControls(page);
  }

  let pending = [...rules];
  for (let pass = 0; pass < 2 && pending.length; pass += 1) {
    const nextPending = [];
    for (const rule of pending) {
      const outcome = await details.evaluate((el, { candidates, checked }) => {
        const labels = [...el.querySelectorAll('label.precedent-rule-option')];
        const target = labels.find(label => {
          const text = (label.textContent || '').replace(/\s+/g, '').trim();
          return candidates.some(candidate => candidate.replace(/\s+/g, '') === text);
        });
        if (!target) {
          return {
            found: false,
            available: labels.map(label => (label.textContent || '').replace(/\s+/g, '').trim()).filter(Boolean),
          };
        }
        const input = target.querySelector('input[type="checkbox"]');
        if (!input) return { found: false, available: [] };
        if (input.checked !== checked) {
          input.click();
          return { found: true, changed: true };
        }
        return { found: true, changed: false };
      }, rule);
      if (outcome.found) {
        if (outcome.changed) await settleControls(page);
      } else {
        nextPending.push({ rule, available: outcome.available });
      }
    }
    pending = nextPending.map(item => item.rule);
    if (pass === 1 && nextPending.length) {
      const available = nextPending[0].available;
      const hint = available.length ? `当前可用：${available.join('、')}` : '当前没有可用的更多条件。';
      throw new CommandParameterError(`参数错误：当前查询模式下不支持所指定的更多条件。${hint}`);
    }
  }
};

const expandPrecedentEvidence = async (page, panel, evidence) => {
  if (!evidence || evidence.mode === 'none') return;
  let records = panel.locator('[data-precedent-section="matches"] .precedent-record');
  let currentCount = await records.count();
  if (!currentCount) {
    records = panel.locator('.precedent-results .precedent-record');
    currentCount = await records.count();
  }
  if (!currentCount) return;

  const summaryText = await panel.locator('.precedent-search-toolbar-summary').first().textContent().catch(() => '') || '';
  const totalMatch = summaryText.match(/共\s*(\d+)\s*项/);
  const total = totalMatch ? Number(totalMatch[1]) : currentCount;

  const needed = evidence.mode === 'count'
    ? Math.min(evidence.count, total || evidence.count)
    : evidence.mode === 'indices'
      ? Math.min(Math.max(...evidence.indices), total || Math.max(...evidence.indices))
      : (total > 0 && total <= MAX_EVIDENCE_COUNT ? total : currentCount);

  const showMoreBtn = panel.locator('button.precedent-show-more').first();
  for (let click = 0; click < 5 && currentCount < needed; click += 1) {
    if (!(await showMoreBtn.isVisible().catch(() => false))) break;
    await showMoreBtn.click();
    await settleControls(page);
    const nextCount = await records.count();
    if (nextCount <= currentCount) break;
    currentCount = nextCount;
  }

  const targetIndices = evidence.mode === 'count'
    ? Array.from({ length: Math.min(evidence.count, currentCount) }, (_, i) => i)
    : evidence.mode === 'indices'
      ? evidence.indices.map(i => i - 1).filter(i => i >= 0 && i < currentCount)
      : Array.from({ length: currentCount }, (_, i) => i);

  let expanded = 0;
  for (const idx of targetIndices) {
    const details = records.nth(idx).locator('details.precedent-evidence').first();
    if ((await details.count()) === 0) continue;
    const isOpen = await details.evaluate(el => el.hasAttribute('open'));
    if (!isOpen) {
      // Click summary so Vue @toggle fires and mounts lazy v-if="evidenceOpen" children.
      await details.locator(':scope > summary').first().click();
      expanded += 1;
    }
  }
  if (expanded > 0) {
    await settleControls(page);
    await page.waitForTimeout(200);
  }
};

export const configurePrecedentSearchPanel = async (page, querySpec) => {
  const panel = page.locator('#history-precedent-panel');
  await panel.waitFor({ state: 'visible', timeout: 30_000 });
  const form = panel.locator('.precedent-builder');
  await form.waitFor({ state: 'visible', timeout: 15_000 });

  // Stage 1: Switch query family
  const familyBtn = form.locator('.precedent-rule-types button').filter({ hasText: querySpec.familyLabel }).first();
  await familyBtn.click();
  await settleControls(page);

  const hasStagedFields = Array.isArray(querySpec.primaryFields)
    || Array.isArray(querySpec.preRuleFields)
    || Array.isArray(querySpec.postRuleFields)
    || Array.isArray(querySpec.thresholdFields);

  if (hasStagedFields) {
    // Stage 2: Primary fields & pool card slots
    for (const field of querySpec.primaryFields || []) {
      await selectByAriaLabel(form, field);
      await settleControls(page);
    }
    if (querySpec.clearCardSlots || querySpec.cardSlots?.length) {
      await applyPoolCardSlots(page, form, querySpec.cardSlots || [], { clearCardSlots: Boolean(querySpec.clearCardSlots) });
    }

    // Stage 3: Secondary / scope / person / period fields
    for (const field of querySpec.preRuleFields || []) {
      await selectByAriaLabel(form, field);
      await settleControls(page);
    }

    // Stage 4: Advanced rule checkboxes (2-pass for dependent checkboxes)
    if (querySpec.advancedRules?.length) {
      await applyAdvancedRules(page, form, querySpec.advancedRules);
    }

    // Stage 5: Post-rule fields (e.g. skill=birthday after 计入生日卡)
    for (const field of querySpec.postRuleFields || []) {
      await selectByAriaLabel(form, field);
      await settleControls(page);
    }

    // Stage 6: Threshold fields last so quantityOptions reflect all rules
    for (const field of querySpec.thresholdFields || []) {
      await selectByAriaLabel(form, field);
      await settleControls(page);
    }
  } else {
    // Shortcut mode
    for (const field of querySpec.fields || []) {
      await selectByAriaLabel(form, field);
      await settleControls(page);
    }
  }

  // Stage 7: Result order & submit
  if (querySpec.order) {
    await selectByAriaLabel(form, { ariaLabel: '达成记录', value: querySpec.order });
    await settleControls(page);
  }

  const submitBtn = form.locator('button[type="submit"]').first();
  if (await submitBtn.isDisabled().catch(() => true)) {
    throw new CommandParameterError('参数错误：当前查询条件组合无效，无法执行查询。');
  }
  await submitBtn.click();
  await panel.locator('.precedent-results').waitFor({ state: 'visible', timeout: 20_000 });
  await panel.locator('.precedent-pending').waitFor({ state: 'hidden', timeout: 10_000 }).catch(() => {});
  await settleControls(page);

  const exportBtn = panel.locator('.precedent-export-btn').first();
  if (await exportBtn.isDisabled().catch(() => true)) {
    throw new CommandParameterError('当前查询条件下暂无匹配先例。');
  }
  if (querySpec.evidence?.mode && querySpec.evidence.mode !== 'none') {
    await expandPrecedentEvidence(page, panel, querySpec.evidence);
  }
  return { shortcut: querySpec.shortcut };
};
