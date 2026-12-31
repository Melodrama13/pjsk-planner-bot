import { checkboxOptions } from './commands.js';

export class CommandParameterError extends Error {
  constructor(message) { super(message); this.name = 'CommandParameterError'; }
}

// 报错回显用户输入时截断并把可能被识别成网址的符号转为全角。
export const quoteUserArgs = (args) => {
  const map = { '.': '．', ':': '：', '/': '／', '\\': '＼', '@': '＠' };
  const list = (Array.isArray(args) ? args : [args]).map((arg) => {
    const text = String(arg ?? '').replace(/[.:/\\@]/g, (ch) => map[ch]);
    return text.length > 12 ? `${text.slice(0, 12)}…` : text;
  });
  return list.length > 5 ? `${list.slice(0, 5).join('、')}等${list.length}项` : list.join('、');
};

// 动态目标先精确匹配缩写(key)或名字(name)，再匹配官方角色单字简称/别名（如「冬」->青柳冬弥），
// 最后才在缩写与名字里做部分匹配（不扫描卡片正文，避免误命中）。
export const pickDynamicTarget = (candidates, target) => {
  const needle = String(target ?? '').trim().toLowerCase();
  if (!needle) return { match: null, ambiguous: [] };
  const keys = (item) => [item.key, item.name].map((value) => String(value ?? '').trim().toLowerCase()).filter(Boolean);
  const exact = candidates.filter((item) => keys(item).includes(needle));
  if (exact.length === 1) return { match: exact[0], ambiguous: [] };
  if (exact.length > 1) return { match: null, ambiguous: exact };
  const canonical = resolveCharacterByEventPrefix(target);
  if (canonical) {
    const byCanonical = candidates.filter((item) => String(item.name ?? '').trim() === canonical.zh);
    if (byCanonical.length === 1) return { match: byCanonical[0], ambiguous: [] };
  }
  const partial = candidates.filter((item) => keys(item).some((key) => key.includes(needle)));
  if (partial.length === 1) return { match: partial[0], ambiguous: [] };
  return { match: null, ambiguous: partial };
};

const settleControls = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

export const normalizeControlLabel = value => String(value ?? '').replace(/\s+/g, '').trim();

const CHARACTER_ENTRIES = [
  { zh: '星乃一歌', singleMark: '一', unit: 'ln', aliases: ['ick', 'ichika', '一歌', '星乃一歌'] },
  { zh: '天马咲希', singleMark: '溪', unit: 'ln', aliases: ['saki', '咲希', '天马咲希', '天馬咲希'] },
  { zh: '望月穗波', singleMark: '萍', unit: 'ln', aliases: ['hnm', 'honami', '穗波', '穂波', '望月穗波', '望月穂波'] },
  { zh: '日野森志步', singleMark: '吸', unit: 'ln', aliases: ['shiho', '志步', '志歩', '日野森志步', '日野森志歩'] },
  { zh: '花里实乃里', singleMark: '花', unit: 'mmj', aliases: ['mnr', 'minori', '实乃里', '实乃理', 'みのり', '花里实乃里', '花里みのり'] },
  { zh: '桐谷遥', singleMark: '遥', unit: 'mmj', aliases: ['hrk', 'haruka', '遥', '桐谷遥'] },
  { zh: '桃井爱莉', singleMark: '桃', unit: 'mmj', aliases: ['airi', '爱莉', '愛莉', '桃井爱莉', '桃井愛莉'] },
  { zh: '日野森雫', singleMark: '雫', unit: 'mmj', aliases: ['szk', 'shizuku', '雫', '日野森雫'] },
  { zh: '小豆泽心羽', singleMark: '豆', unit: 'vbs', aliases: ['khn', 'kohane', '心羽', 'こはね', '小豆泽心羽', '小豆沢こはね'] },
  { zh: '白石杏', singleMark: '杏', unit: 'vbs', aliases: ['an', '杏', '白石杏'] },
  { zh: '东云彰人', singleMark: '彰', unit: 'vbs', aliases: ['akt', 'akito', '彰人', '东云彰人', '東雲彰人'] },
  { zh: '青柳冬弥', singleMark: '冬', unit: 'vbs', aliases: ['toya', '冬弥', '青柳冬弥'] },
  { zh: '天马司', singleMark: '司', unit: 'ws', aliases: ['tks', 'tsukasa', '司', '天马司', '天馬司'] },
  { zh: '凤笑梦', singleMark: '姆', unit: 'ws', aliases: ['emu', '笑梦', 'えむ', '凤笑梦', '鳳えむ'] },
  { zh: '草薙宁宁', singleMark: '宁', unit: 'ws', aliases: ['nene', '宁宁', '寧々', '草薙宁宁', '草薙寧々'] },
  { zh: '神代类', singleMark: '类', unit: 'ws', aliases: ['rui', '类', '類', '神代类', '神代類'] },
  { zh: '宵崎奏', singleMark: '奏', unit: 'nc', aliases: ['knd', 'kanade', '奏', '宵崎奏'] },
  { zh: '朝比奈真冬', singleMark: '马', unit: 'nc', aliases: ['mfy', 'mafuyu', '真冬', 'まふゆ', '朝比奈真冬', '朝比奈まふゆ'] },
  { zh: '东云绘名', singleMark: '画', unit: 'nc', aliases: ['ena', '绘名', '絵名', '东云绘名', '東雲絵名'] },
  { zh: '晓山瑞希', singleMark: '糖', unit: 'nc', aliases: ['mzk', 'mizuki', '瑞希', '晓山瑞希', '暁山瑞希'] },
  { zh: '初音未来', singleMark: '葱', unit: 'vs', aliases: ['miku', '初音', '初音未来', '初音ミク', 'ミク'] },
  { zh: '镜音铃', singleMark: '橘', unit: 'vs', aliases: ['rin', '铃', '鈴', 'リン', '镜音铃', '鏡音リン'] },
  { zh: '镜音连', singleMark: '蕉', unit: 'vs', aliases: ['len', '连', '連', 'レン', '镜音连', '鏡音レン'] },
  { zh: '巡音流歌', singleMark: '鱼', unit: 'vs', aliases: ['luka', '流歌', 'ルカ', '巡音', '巡音流歌', '巡音ルカ'] },
  { zh: 'MEIKO', singleMark: '酒', unit: 'vs', aliases: ['meiko', '大姐'] },
  { zh: 'KAITO', singleMark: '冰', unit: 'vs', aliases: ['kaito', '大哥'] },
];

export const OC_UNIT_OPTIONS = [
  { key: 'ln', label: 'Leo/need', aliases: ['ln', 'l/n', 'leo/need', 'leoneed'] },
  { key: 'mmj', label: 'MORE MORE JUMP!', aliases: ['mmj', 'moremorejump', 'moremorejump!'] },
  { key: 'vbs', label: 'Vivid BAD SQUAD', aliases: ['vbs', 'vividbadsquad'] },
  { key: 'ws', label: 'ワンダーランズ×ショウタイム', aliases: ['ws', 'wxs', 'w×s', 'wonderlands', 'ワンダーランズ×ショウタイム'] },
  { key: 'nc', label: '25時、ナイトコードで。', aliases: ['nc', 'n25', '25', '25时', '25時', '25時、ナイトコードで。'] },
];

export const CHARACTER_ALIASES = new Map();
export const VS_ALIASES = new Map();
export const OC_CHARACTER_ALIASES = new Map();
for (const entry of CHARACTER_ENTRIES) {
  for (const alias of entry.aliases) {
    const key = alias.toLowerCase();
    CHARACTER_ALIASES.set(key, entry);
    if (entry.unit === 'vs') VS_ALIASES.set(key, entry);
    else OC_CHARACTER_ALIASES.set(key, entry);
  }
}

export const OC_UNIT_ALIASES = new Map();
for (const unit of OC_UNIT_OPTIONS) {
  for (const alias of unit.aliases) {
    OC_UNIT_ALIASES.set(alias.toLowerCase().replace(/\s+/g, ''), unit);
  }
}

export const CHARACTER_SINGLE_MARKS = new Map(CHARACTER_ENTRIES.map(entry => [entry.singleMark, entry]));

export const resolveCharacterEntry = token => CHARACTER_ALIASES.get(String(token ?? '').trim().toLowerCase()) || null;
export const resolveCharacterByEventPrefix = token => {
  const raw = String(token ?? '').trim();
  if (!raw) return null;
  return CHARACTER_SINGLE_MARKS.get(raw) || CHARACTER_ALIASES.get(raw.toLowerCase()) || null;
};
export const resolveCharacterName = token => resolveCharacterEntry(token)?.zh || '';
export const resolveOcCharacterEntry = token => OC_CHARACTER_ALIASES.get(String(token ?? '').trim().toLowerCase()) || null;
export const resolveVsName = token => VS_ALIASES.get(String(token ?? '').trim().toLowerCase())?.zh || '';
export const resolveOcUnit = token => OC_UNIT_ALIASES.get(String(token ?? '').trim().toLowerCase().replace(/\s+/g, '')) || null;
export const resolveOcUnitLabel = token => resolveOcUnit(token)?.label || '';

// Browser-evaluated helper string shared safely inside page.evaluate callbacks.
// Removes compact duplicate text rendered by <UiCompactLabel> so "显示卡面卡面"
// becomes "显示卡面".
const readLabelTextFn = (label) => {
  if (!label) return '';
  const clone = label.cloneNode(true);
  clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
  const text = (clone.textContent || '').replace(/\s+/g, '').trim();
  if (text) return text;
  const compactAria = label.querySelector('.ui-compact-label')?.getAttribute('aria-label');
  if (compactAria) return compactAria.replace(/\s+/g, '').trim();
  const inputAria = label.querySelector('input')?.getAttribute('aria-label');
  return (inputAria || '').replace(/\s+/g, '').trim();
};

export const snapshotPlannerControls = page => page.evaluate(() => {
  const readLabelText = (label) => {
    if (!label) return '';
    const clone = label.cloneNode(true);
    clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
    const text = (clone.textContent || '').replace(/\s+/g, '').trim();
    if (text) return text;
    return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
      || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
  };
  const occurrences = new Map();
  return [...document.querySelectorAll('input[type="checkbox"], select')].map(input => {
    const panelId = input.closest('.stats-section[id]')?.id || input.closest('[id]')?.id || 'page';
    const label = readLabelText(input.closest('label')) || input.getAttribute('aria-label') || '';
    const stem = `${panelId}|${input.type}|${label}|${input.tagName === 'SELECT' ? '' : input.value}`;
    const occurrence = occurrences.get(stem) || 0;
    occurrences.set(stem, occurrence + 1);
    return { key: `${stem}|${occurrence}`, checked: input.checked, value: input.value };
  });
});

export const resetPlannerControls = async (page, baseline) => {
  // A parent switch can remove and recreate child controls; repeat after Vue's
  // update so newly mounted switches are restored too, including native selects.
  for (let pass = 0; pass < 3; pass += 1) {
    await page.evaluate(initial => {
      const readLabelText = (label) => {
        if (!label) return '';
        const clone = label.cloneNode(true);
        clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
        const text = (clone.textContent || '').replace(/\s+/g, '').trim();
        if (text) return text;
        return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
          || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
      };
      const wanted = new Map(initial.map(item => [item.key, item]));
      const occurrences = new Map();
      for (const input of document.querySelectorAll('input[type="checkbox"], select')) {
        const panelId = input.closest('.stats-section[id]')?.id || input.closest('[id]')?.id || 'page';
        const label = readLabelText(input.closest('label')) || input.getAttribute('aria-label') || '';
        const stem = `${panelId}|${input.type}|${label}|${input.tagName === 'SELECT' ? '' : input.value}`;
        const occurrence = occurrences.get(stem) || 0;
        occurrences.set(stem, occurrence + 1);
        const desired = wanted.get(`${stem}|${occurrence}`);
        if (input.tagName === 'SELECT') {
          if (desired && input.value !== desired.value) {
            input.value = desired.value;
            input.dispatchEvent(new Event('change', { bubbles: true }));
          }
        } else if (!input.disabled && input.checked !== (desired?.checked ?? input.defaultChecked)) input.click();
      }
    }, baseline);
    await settleControls(page);
  }
};

const setNamedCheckboxes = async (root, values) => root.evaluate((element, desired) => {
  const readLabelText = (label) => {
    if (!label) return '';
    const clone = label.cloneNode(true);
    clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
    const text = (clone.textContent || '').replace(/\s+/g, '').trim();
    if (text) return text;
    return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
      || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
  };
  for (const label of element.querySelectorAll('label')) {
    const key = readLabelText(label);
    if (!(key in desired)) continue;
    const input = label.querySelector('input[type="checkbox"]');
    if (input && !input.disabled && input.checked !== desired[key]) input.click();
  }
}, values);

export const clickGlassTab = async (page, root, groupAriaLabel, tabText) => {
  const ok = await root.evaluate((element, { groupLabel, labelText }) => {
    const normal = value => String(value ?? '').replace(/\s+/g, '').trim();
    const container = element.querySelector(`[aria-label="${groupLabel}"]`);
    if (!container) return false;
    const button = [...container.querySelectorAll('button')]
      .find(item => normal(item.textContent) === normal(labelText));
    if (!button) return false;
    const isActive = button.getAttribute('aria-pressed') === 'true'
      || button.getAttribute('aria-selected') === 'true'
      || button.classList.contains('is-active');
    if (!isActive) button.click();
    return true;
  }, { groupLabel: groupAriaLabel, labelText: tabText });
  if (!ok) {
    throw new CommandParameterError(`界面切换失败：未找到“${groupAriaLabel}”中的“${tabText}”选项。`);
  }
  await settleControls(page);
};

// ---------------- Year Statistics ----------------

const yearOptionNames = new Set(['总览', '卡面', '文字', '日期', '运营年', '新年当年', '新年次年', '四星', '三星', '二星', '常驻', '限定', '团统计VS', '角色名', '隐藏角色名']);
const yearOptionCase = new Map([...yearOptionNames].map(name => [name.toLowerCase(), name]));
const yearHelp = '用法：/年份 [2025或第6年] [卡面 日期] [运营年] [四星 三星 二星] [常驻 限定] [新年当年/新年次年] [团统计VS] [角色名/隐藏角色名]。默认文字、四星、全部类型、新年计入下一年。';

export const configureYearPanel = async (page, command) => {
  const args = String(command).trim().split(/\s+/).slice(1).map(arg => yearOptionCase.get(arg.toLowerCase()) || arg);
  const targets = args.filter(arg => !yearOptionNames.has(arg));
  const fail = message => { throw new CommandParameterError(`参数错误：${message}。${yearHelp}`); };
  if (targets.length > 1 || (targets.length && !/^(?:\d{4}年?|第[1-9]\d*年)$/.test(targets[0]))) fail('年份目标应为完整的四位年份或“第N年”，且只能指定一个');
  const target = targets[0];
  const operating = args.includes('运营年') || /^第\d+年$/.test(target || '');
  const imageMode = args.includes('卡面') || args.includes('日期');
  if (args.includes('文字') && imageMode) fail('文字模式不能同时使用卡面或日期');
  if (imageMode && args.some(arg => ['角色名', '隐藏角色名', '团统计VS'].includes(arg))) fail('角色名和团统计VS只适用于文字模式');
  if (args.includes('新年当年') && args.includes('新年次年')) fail('新年当年和新年次年不能同时使用');
  if (operating && args.some(x => ['新年当年', '新年次年'].includes(x))) fail('新年归属参数只适用于自然年');
  if (args.includes('角色名') && args.includes('隐藏角色名')) fail('角色名与隐藏角色名不能同时使用');

  const root = page.locator('#panel-year');
  await root.waitFor({ state: 'visible', timeout: 30000 });
  const rarities = args.filter(arg => ['四星', '三星', '二星'].includes(arg));
  const types = args.filter(arg => ['常驻', '限定'].includes(arg));
  await setNamedCheckboxes(root, {
    '显示卡面': imageMode, '按照运营年统计': operating,
    '新年计入下一年': !args.includes('新年当年'),
    '四星': !rarities.length || rarities.includes('四星'), '三星': rarities.includes('三星'), '二星': rarities.includes('二星'),
    '常驻': !types.length || types.includes('常驻'), '限定': !types.length || types.includes('限定'),
  });
  await settleControls(page);
  await setNamedCheckboxes(root, { '显示出卡日期': args.includes('日期'), '隐藏角色名': !args.includes('角色名'), '团统计VS': args.includes('团统计VS') });
  await settleControls(page);
  const panels = await root.locator('.year-stats-card').evaluateAll(nodes => nodes.map(node => ({ id: node.id, title: node.querySelector('h2')?.textContent.trim() })));
  if (!target) return { id: 'panel-year', title: '年份统计', tab: 'stats' };
  const relative = target.match(/^第(\d+)年$/);
  const id = relative ? panels[Number(relative[1]) - 1]?.id : `year-${operating ? 'operating-' : ''}${target.replace(/年$/, '')}`;
  const panel = panels.find(item => item.id === id);
  if (!panel) fail(`未找到对应年份，可用：${panels.map(p => p.title).join('、')}`);
  return { ...panel, tab: 'stats' };
};

// ---------------- Cover Album ----------------

export const configureCoverAlbumPanel = async (page, args) => {
  const modes = new Map([['文字', 'text'], ['曲绘', 'image'], ['图文', 'image-text'], ['曲绘+文字', 'image-text']]);
  const requested = [...new Set(args.filter(arg => modes.has(arg)).map(arg => modes.get(arg)))];
  const invalid = args.filter(arg => !modes.has(arg) && arg !== '仅预测');
  if (invalid.length || requested.length > 1) throw new CommandParameterError('参数错误：翻唱专辑仅支持一种显示模式（文字、曲绘、图文），以及“仅预测”。例如 /翻唱专辑 图文 仅预测。');
  const root = page.locator('#panel-cover-album-stats');
  await root.getByLabel('翻唱专辑显示模式').selectOption(requested[0] || 'image-text');
  await setNamedCheckboxes(root, { '仅预测': args.includes('仅预测') });
  await settleControls(page);
};

// ---------------- VS Unit Score Multi-View ----------------

const VS_SCORE_VIEWS = new Map([
  ['角色×团体', '角色×团体'], ['角色x团体', '角色×团体'], ['角色团体', '角色×团体'],
  ['团体×角色', '角色×团体'], ['团体x角色', '角色×团体'], ['团体角色', '角色×团体'],
  ['角色×花色', '角色×花色'], ['角色x花色', '角色×花色'], ['角色花色', '角色×花色'],
  ['花色×角色', '角色×花色'], ['花色x角色', '角色×花色'], ['花色角色', '角色×花色'],
  ['花色×团体', '花色×团体'], ['花色x团体', '花色×团体'], ['花色团体', '花色×团体'],
  ['团体×花色', '花色×团体'], ['团体x花色', '花色×团体'], ['团体花色', '花色×团体'],
]);
const VS_SCORE_AXES = new Set(['角色', '团体', '花色']);
const VS_SCORE_AXIS_PAIRS = new Map([
  ['团体|角色', '角色×团体'],
  ['角色|团体', '角色×团体'],
  ['角色|花色', '角色×花色'],
  ['花色|角色', '角色×花色'],
  ['团体|花色', '花色×团体'],
  ['花色|团体', '花色×团体'],
]);
const vsScoreHelp = '用法：/团分 [角色 团体 | 角色 花色 | 花色 团体] [卡面|文字]（两个维度空格隔开，顺序不限；默认 角色 团体、卡面）。';

export const parseVsUnitScoreArgs = (args = []) => {
  let view = null;
  let showCards = null;
  const axes = [];
  for (const raw of args) {
    const token = String(raw ?? '').trim();
    if (!token) continue;
    const lower = token.toLowerCase();
    if (VS_SCORE_AXES.has(token)) {
      if (!axes.includes(token)) axes.push(token);
      continue;
    }
    if (VS_SCORE_VIEWS.has(lower)) {
      const resolved = VS_SCORE_VIEWS.get(lower);
      if (view && view !== resolved) throw new CommandParameterError(`参数错误：团分统计一次只能选择一种视图。${vsScoreHelp}`);
      view = resolved;
    } else if (token === '卡面') {
      if (showCards === false) throw new CommandParameterError(`参数错误：卡面和文字不能同时使用。${vsScoreHelp}`);
      showCards = true;
    } else if (token === '文字') {
      if (showCards === true) throw new CommandParameterError(`参数错误：卡面和文字不能同时使用。${vsScoreHelp}`);
      showCards = false;
    } else {
      throw new CommandParameterError(`参数错误：团分统计包含不支持的参数。${vsScoreHelp}`);
    }
  }
  if (axes.length) {
    if (axes.length !== 2) {
      throw new CommandParameterError(`参数错误：团分统计需要指定两个维度（角色、团体、花色中的任意两个）。${vsScoreHelp}`);
    }
    const axisKey = axes.join('|');
    const axisView = VS_SCORE_AXIS_PAIRS.get(axisKey);
    if (!axisView) {
      throw new CommandParameterError(`参数错误：不支持“${axes.join(' ')}”维度组合。${vsScoreHelp}`);
    }
    if (view && view !== axisView) {
      throw new CommandParameterError(`参数错误：团分统计一次只能选择一种视图。${vsScoreHelp}`);
    }
    view = axisView;
  }
  return { view: view || '角色×团体', showCards: showCards ?? true };
};

export const configureVsUnitScorePanel = async (page, args = []) => {
  const { view, showCards } = parseVsUnitScoreArgs(args);
  const root = page.locator('#rel-vs-unit-score');
  await root.waitFor({ state: 'visible', timeout: 30000 });
  await setNamedCheckboxes(root, { '显示卡面': showCards });
  await settleControls(page);
  await clickGlassTab(page, root, '团分统计视图', view);
  return { view, showCards };
};

// ---------------- Attribute Summary Multi-View ----------------

const ATTR_SUMMARY_VIEWS = new Map([
  ['花色×技能', '花色×技能'], ['花色x技能', '花色×技能'], ['花色技能', '花色×技能'], ['矩阵', '花色×技能'],
  ['按花色', '按花色'],
  ['按技能', '按技能'],
]);
const ATTR_SUMMARY_RARITY_LABELS = ['四星', '三星', '二星', '一星', '生日'];
const attrSummaryHelp = '用法：/花色技能 [角色名或缩写] [花色|技能|花色 技能] [仅最新] [四星 三星 二星 一星 生日] [文字]。默认卡面模式（花色×技能、四星）；输入“文字”切换文字表格。';

export const parseAttrSummaryArgs = (args = []) => {
  let explicitDisplay = null;
  let explicitView = null;
  let bareAttr = false;
  let bareSkill = false;
  let latestOnly = false;
  const rarities = [];
  for (const raw of args) {
    const token = String(raw ?? '').trim();
    if (!token) continue;
    const lower = token.toLowerCase();
    if (token === '文字') {
      if (explicitDisplay === 'card') throw new CommandParameterError(`参数错误：文字和卡面不能同时使用。${attrSummaryHelp}`);
      explicitDisplay = 'text';
    } else if (token === '卡面') {
      if (explicitDisplay === 'text') throw new CommandParameterError(`参数错误：文字和卡面不能同时使用。${attrSummaryHelp}`);
      explicitDisplay = 'card';
    } else if (token === '花色') {
      bareAttr = true;
    } else if (token === '技能') {
      bareSkill = true;
    } else if (ATTR_SUMMARY_VIEWS.has(lower)) {
      const resolved = ATTR_SUMMARY_VIEWS.get(lower);
      if (explicitView && explicitView !== resolved) throw new CommandParameterError(`参数错误：花色技能统计一次只能选择一种视图。${attrSummaryHelp}`);
      explicitView = resolved;
    } else if (token === '仅最新') {
      latestOnly = true;
    } else if (ATTR_SUMMARY_RARITY_LABELS.includes(token)) {
      if (!rarities.includes(token)) rarities.push(token);
    } else {
      throw new CommandParameterError(`参数错误：花色技能统计包含不支持的参数。${attrSummaryHelp}`);
    }
  }
  const bareView = bareAttr && bareSkill ? '花色×技能' : bareAttr ? '按花色' : bareSkill ? '按技能' : null;
  if (explicitView && bareView && explicitView !== bareView) {
    throw new CommandParameterError(`参数错误：花色技能统计一次只能选择一种视图。${attrSummaryHelp}`);
  }
  const hasCardOnlyOption = Boolean(explicitView || bareView || latestOnly || rarities.length);
  if (explicitDisplay === 'text' && hasCardOnlyOption) {
    throw new CommandParameterError(`参数错误：文字模式不能同时使用视图、仅最新或稀有度筛选。${attrSummaryHelp}`);
  }
  const showCards = explicitDisplay !== 'text';
  const resolvedView = explicitView || bareView || '花色×技能';
  const resolvedRarities = rarities.length ? rarities : ['四星'];
  if (showCards && resolvedView === '按技能' && latestOnly && rarities.length === 1 && rarities[0] === '生日') {
    throw new CommandParameterError(`参数错误：“按技能”且“仅显示最新”时不包含生日卡，请选择其他稀有度。${attrSummaryHelp}`);
  }
  return { showCards, view: resolvedView, latestOnly, rarities: resolvedRarities };
};

export const configureAttrSummaryPanel = async (page, args = []) => {
  const { showCards, view, latestOnly, rarities } = parseAttrSummaryArgs(args);
  const root = page.locator('#panel-attr-summary');
  await root.waitFor({ state: 'visible', timeout: 30000 });
  await setNamedCheckboxes(root, { '显示卡面': showCards });
  await settleControls(page);
  if (showCards) {
    const controls = root.locator('.attr-summary-controls');
    await controls.waitFor({ state: 'visible', timeout: 10000 });
    await clickGlassTab(page, controls, '花色技能统计视图', view);
    await setNamedCheckboxes(controls, { '仅显示最新': latestOnly });
    await settleControls(page);
    const rarityDesired = Object.fromEntries(ATTR_SUMMARY_RARITY_LABELS.map(label => [label, rarities.includes(label)]));
    await setNamedCheckboxes(controls.locator('[role="group"][aria-label="稀有度"]'), rarityDesired);
    await settleControls(page);
  }
  return { showCards, view, latestOnly, rarities };
};

// ---------------- Festival Multi-View ----------------

const FESTIVAL_VIEWS = new Map([
  ['年份', '按年份'], ['按年份', '按年份'],
  ['团体', '按团体'], ['按团体', '按团体'],
  ['角色', '按角色'], ['按角色', '按角色'],
]);
const FESTIVAL_RARITY_LABELS = ['四星', '三星', '二星'];
const festivalHelp = '用法：/节日 [节日名] [年份|团体|角色|文字] [仅最新] [四星 三星 二星] [FES|不含FES] [合并]。四种模式互斥，默认年份（卡面）；“角色”仅支持全节日汇总；文字模式也可写作星级/稀有度。';

export const parseFestivalArgs = (args = [], { isSingleFestival = false } = {}) => {
  let explicitDisplay = null;
  let view = null;
  let latestOnly = false;
  let merge = false;
  let fes = null;
  const rarities = [];
  for (const raw of args) {
    const token = String(raw ?? '').trim();
    if (!token) continue;
    const lower = token.toLowerCase();
    if (token === '卡面') {
      if (explicitDisplay === 'text') throw new CommandParameterError(`参数错误：卡面和文字/星级模式不能同时使用。${festivalHelp}`);
      explicitDisplay = 'card';
    } else if (['文字', '星级', '稀有度'].includes(token)) {
      if (explicitDisplay === 'card' || view) throw new CommandParameterError(`参数错误：年份、团体、角色与文字/星级/稀有度四种模式互斥。${festivalHelp}`);
      explicitDisplay = 'text';
    } else if (FESTIVAL_VIEWS.has(token)) {
      if (explicitDisplay === 'text') throw new CommandParameterError(`参数错误：年份、团体、角色与文字/星级/稀有度四种模式互斥。${festivalHelp}`);
      if (view && view !== FESTIVAL_VIEWS.get(token)) throw new CommandParameterError(`参数错误：节日人选一次只能选择一种视图。${festivalHelp}`);
      view = FESTIVAL_VIEWS.get(token);
    } else if (token === '仅最新') {
      latestOnly = true;
    } else if (token === '合并') {
      merge = true;
    } else if (lower === 'fes') {
      if (fes === false) throw new CommandParameterError(`参数错误：FES 和 不含FES 不能同时使用。${festivalHelp}`);
      fes = true;
    } else if (lower === '不含fes') {
      if (fes === true) throw new CommandParameterError(`参数错误：FES 和 不含FES 不能同时使用。${festivalHelp}`);
      fes = false;
    } else if (FESTIVAL_RARITY_LABELS.includes(token)) {
      if (!rarities.includes(token)) rarities.push(token);
    } else {
      throw new CommandParameterError(`参数错误：节日人选包含不支持的参数。${festivalHelp}`);
    }
  }

  const hasCardOnlyOption = Boolean(view || latestOnly || rarities.length);
  if (merge && (explicitDisplay === 'card' || hasCardOnlyOption)) {
    throw new CommandParameterError(`参数错误：“合并”仅适用于文字/星级模式。${festivalHelp}`);
  }
  const showCards = explicitDisplay === 'text' ? false : (explicitDisplay === 'card' || hasCardOnlyOption || !merge);
  if (!showCards && hasCardOnlyOption) {
    throw new CommandParameterError(`参数错误：文字/星级模式不能使用年份/团体/角色、仅最新或稀有度筛选。${festivalHelp}`);
  }
  const resolvedView = view || '按年份';
  if (showCards && isSingleFestival && resolvedView === '按角色') {
    throw new CommandParameterError('参数错误：“角色”视图为全节日汇总矩阵，不支持指定单个节日；请使用 /节日 角色。');
  }
  if (showCards && resolvedView === '按年份' && rarities.length) {
    throw new CommandParameterError(`参数错误：稀有度筛选仅适用于“团体”或“角色”视图。${festivalHelp}`);
  }
  const resolvedRarities = rarities.length ? rarities : ['四星'];
  if (showCards && resolvedView !== '按年份' && fes === true && !resolvedRarities.includes('四星')) {
    throw new CommandParameterError(`参数错误：“统计FES”仅在勾选四星时生效。${festivalHelp}`);
  }
  return { showCards, view: resolvedView, latestOnly, merge, fes, rarities: resolvedRarities };
};

export const configureFestivalPanel = async (page, args = [], { isSingleFestival = false, targetId = 'panel-festival' } = {}) => {
  const { showCards, view, latestOnly, merge, fes, rarities } = parseFestivalArgs(args, { isSingleFestival });
  const root = page.locator('#panel-festival');
  await root.waitFor({ state: 'visible', timeout: 30000 });
  await setNamedCheckboxes(root.locator(':scope > .section-head'), { '显示卡面': showCards });
  await settleControls(page);
  if (showCards) {
    const controls = root.locator('.festival-card-controls');
    await controls.waitFor({ state: 'visible', timeout: 10000 });
    await clickGlassTab(page, controls, '节日人选视图', view);
    if (view !== '按年份') {
      const rarityDesired = Object.fromEntries(FESTIVAL_RARITY_LABELS.map(label => [label, rarities.includes(label)]));
      await setNamedCheckboxes(controls.locator('[role="group"][aria-label="稀有度"]'), rarityDesired);
      await settleControls(page);
    }
    await setNamedCheckboxes(controls, { '仅显示最新': latestOnly });
    if (fes !== null) {
      await setNamedCheckboxes(controls, { '统计FES': fes });
    } else {
      await setNamedCheckboxes(controls, { '统计FES': false });
    }
    await settleControls(page);
  } else {
    const scope = isSingleFestival ? page.locator(`#${targetId}`) : root;
    if (isSingleFestival) await scope.waitFor({ state: 'visible', timeout: 10000 });
    await setNamedCheckboxes(scope, { '高星合并低星': merge });
    if (fes !== null) await setNamedCheckboxes(scope, { '统计FES': fes });
    await settleControls(page);
  }
  return { showCards, view, latestOnly, merge, fes, rarities };
};

// ---------------- Song Book Round Highlights ----------------

const bookRoundHelp = '用法：/书下 轮次 [歌名] [LN|MMJ|VBS|WS|NC] [OC角色名或缩写] [VS角色名或缩写] [3D|2D]。例如 /书下 轮次 LN 歌名、/书下 轮次 miku 3D。';

export const parseBookRoundArgs = (args = []) => {
  let showSongNames = false;
  let unit = null;
  let oc = null;
  let vs = null;
  let mv = null;
  for (const raw of args) {
    const token = String(raw ?? '').trim();
    if (!token) continue;
    const lower = token.toLowerCase();
    if (token === '歌名' || token === '显示歌名') {
      showSongNames = true;
      continue;
    }
    if (lower === '3d' || lower === '3dmv') {
      if (mv && mv !== '3D') throw new CommandParameterError(`参数错误：3D 和 2D 不能同时指定。${bookRoundHelp}`);
      mv = '3D';
      continue;
    }
    if (lower === '2d' || lower === '2dmv') {
      if (mv && mv !== '2D') throw new CommandParameterError(`参数错误：3D 和 2D 不能同时指定。${bookRoundHelp}`);
      mv = '2D';
      continue;
    }
    const matchedUnit = resolveOcUnit(token);
    if (matchedUnit) {
      if (unit && unit.key !== matchedUnit.key) throw new CommandParameterError(`参数错误：一次只能高亮一个团体。${bookRoundHelp}`);
      unit = matchedUnit;
      continue;
    }
    const matchedVs = resolveVsName(token);
    if (matchedVs) {
      if (vs && vs !== matchedVs) throw new CommandParameterError(`参数错误：一次只能高亮一个虚拟歌手。${bookRoundHelp}`);
      vs = matchedVs;
      continue;
    }
    const matchedOc = resolveOcCharacterEntry(token);
    if (matchedOc) {
      if (oc && oc.zh !== matchedOc.zh) throw new CommandParameterError(`参数错误：一次只能高亮一个 OC 角色。${bookRoundHelp}`);
      oc = matchedOc;
      continue;
    }
    throw new CommandParameterError(`参数错误：书下轮次统计包含不支持的参数。${bookRoundHelp}`);
  }
  if (unit && oc && oc.unit !== unit.key) {
    throw new CommandParameterError(`参数错误：“${oc.zh}”不属于 ${unit.label}。${bookRoundHelp}`);
  }
  return { showSongNames, unit, oc, vs, mv };
};

export const configureBookRoundPanel = async (page, args = []) => {
  const { showSongNames, unit, oc, vs, mv } = parseBookRoundArgs(args);
  const root = page.locator('#panel-book-round-stats');
  await root.waitFor({ state: 'visible', timeout: 30000 });
  const clearBtn = root.locator('.song-book-round-filter-summary button');
  if (await clearBtn.isVisible().catch(() => false)) {
    await clearBtn.click();
    await settleControls(page);
  }
  await setNamedCheckboxes(root, { '显示歌名': showSongNames });
  await settleControls(page);

  if (unit && !oc) {
    await root.locator(`[aria-label="团体高亮"] button[aria-label="${unit.label}"]`).click();
    await settleControls(page);
  }
  if (oc) {
    const ocBtn = root.locator(`#book-round-oc-picker button[aria-label="${oc.zh}"]`);
    if (!(await ocBtn.isVisible().catch(() => false))) {
      await root.locator('button[aria-controls="book-round-oc-picker"]').click();
      await settleControls(page);
    }
    await ocBtn.click();
    await settleControls(page);
  }
  if (vs) {
    await root.locator(`[aria-label="虚拟歌手高亮"] button[aria-label="${vs}"]`).click();
    await settleControls(page);
  }
  if (mv) {
    const mvBtn = root.locator('[aria-label="MV 类型高亮"] button').filter({ hasText: mv }).first();
    await mvBtn.click();
    await settleControls(page);
  }
  return { showSongNames, unit: unit?.label || '', oc: oc?.zh || '', vs: vs || '', mv: mv || '' };
};

// ---------------- Generic Checkbox Helpers ----------------

const optionAliases = new Map([['原v', '原V队'], ['稀有度', '星级'], ['发限wl', 'WL3'], ['不含发限wl', '不含WL3']]);
export const getRequestedPanelOptions = args => [...new Set(args.map(arg => {
  const normalized = String(arg).toLowerCase();
  return optionAliases.get(normalized) || checkboxOptions.find(([token, terms, inverse]) =>
    token.toLowerCase() === normalized || (!inverse && terms.some(term => term.toLowerCase() === normalized)))?.[0];
}).filter(Boolean))];

const matchesOptionLabel = (label, term) => {
  const normal = value => String(value).replace(/\s+/g, '').toLowerCase();
  const text = normal(label), key = normal(term);
  return text === key || text.replace(/^统计/, '') === key
    || (key === 'wl' && text === 'wl配队') || (key === '团分' && text === '分卡统计团分');
};

const allowedPanelOption = (token, id) => {
  if (token === '花色') return id === 'rel-special-limited-stat';
  if (['星级', '合并'].includes(token)) return id === 'panel-festival' || id.startsWith('festival-');
  return true;
};

export const validatePanelOptions = async (source, optionRoot, args, panel) => {
  const labelsFor = locator => locator.evaluateAll((labels) => {
    const readLabelText = (label) => {
      if (!label) return '';
      const clone = label.cloneNode(true);
      clone.querySelectorAll('.ui-compact-label-short, .sr-only').forEach((node) => node.remove());
      const text = (clone.textContent || '').replace(/\s+/g, '').trim();
      if (text) return text;
      return (label.querySelector('.ui-compact-label')?.getAttribute('aria-label')
        || label.querySelector('input')?.getAttribute('aria-label') || '').replace(/\s+/g, '').trim();
    };
    return labels.filter(l => l.querySelector('input[type="checkbox"]')).map(readLabelText).filter(Boolean);
  });
  const labels = (await Promise.all([labelsFor(source.locator('label')), labelsFor(optionRoot.locator(':scope > .section-head label'))])).flat();
  const supported = checkboxOptions.filter(([token, terms]) => allowedPanelOption(token, panel.id) && terms.some(term => labels.some(label => matchesOptionLabel(label, term)))).map(([token]) => token);
  const requested = getRequestedPanelOptions(args);
  const invalid = args.filter(arg => {
    const [token] = getRequestedPanelOptions([arg]);
    return !token || !supported.includes(token);
  });
  if (invalid.length) throw new CommandParameterError(`参数错误：${panel.title || panel.id}包含不支持的参数。${supported.length ? `可配置参数：${supported.join('、')}` : '该子项没有可配置参数。'}`);
  return requested;
};

// Keep helper exported in case callers need direct DOM label reading logic.
export { readLabelTextFn };
