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
  ['全角色', 'all'], ['全体', 'all'], ['全部角色', 'all'],
  ['全oc', 'oc'], ['oc', 'oc'],
  ['ln', 'ln'], ['mmj', 'mmj'], ['vbs', 'vbs'], ['ws', 'ws'], ['nc', 'nc'], ['25', 'nc'], ['vs', 'vs'],
]);

const ATTR_LABELS = new Map([
  ['任意', 'any'], ['any', 'any'],
  ['绿草', 'Pure'], ['绿', 'Pure'], ['草', 'Pure'], ['pure', 'Pure'],
  ['蓝星', 'Cool'], ['蓝', 'Cool'], ['星', 'Cool'], ['cool', 'Cool'],
  ['粉花', 'Cute'], ['粉', 'Cute'], ['花', 'Cute'], ['cute', 'Cute'],
  ['橙心', 'Happy'], ['橙', 'Happy'], ['黄', 'Happy'], ['心', 'Happy'], ['happy', 'Happy'],
  ['紫月', 'Mysterious'], ['紫', 'Mysterious'], ['月', 'Mysterious'], ['mysterious', 'Mysterious'],
]);

const ORDER_LABELS = new Map([
  ['全部', 'all'],
  ['首次', 'first'], ['最早', 'first'],
  ['最近', 'latest'], ['最新', 'latest'],
]);

const INTERVAL_METRICS = new Map([
  ['四星', 'interval:four'],
  ['限定', 'interval:limited'],
  ['banner', 'interval:banner'], ['ban', 'interval:banner'],
  ['箱活ban', 'interval:boxBanner'], ['箱ban', 'interval:boxBanner'], ['箱活banner', 'interval:boxBanner'],
  ['混活ban', 'interval:mixedBanner'], ['混ban', 'interval:mixedBanner'], ['混活banner', 'interval:mixedBanner'],
]);

const SKILL_ALIASES = new Map([
  ['p分', 'p_score'], ['pscore', 'p_score'],
  ['普分', 'score_up'], ['分卡', 'score_up'], ['纯分', 'score_up'], ['scoreup', 'score_up'],
  ['判卡', 'accuracy'], ['判定', 'accuracy'],
  ['奶卡', 'recovery'], ['回血', 'recovery'],
  ['团分', 'unit_score'],
]);

const PERIOD_KINDS = new Map([
  ['月份', 'month'], ['月', 'month'],
  ['自然年', 'year'], ['年', 'year'],
  ['运营年', 'operating'],
  ['动态年', 'rollingYear'],
]);

const SEQUENCE_SUBMETRICS = new Map([
  ['四星', { value: 'four' }],
  ['未出四星', { value: 'noFour' }], ['无四星', { value: 'noFour' }],
  ['报酬', { value: 'reward' }],
  ['未出报酬', { value: 'noReward' }], ['无报酬', { value: 'noReward' }],
  ['同色', { value: 'sameAttribute', streakProperty: 'attribute' }],
  ['同技能', { value: 'sameAttribute', streakProperty: 'skill' }],
  ['花色缺席', { value: 'flowerGap' }],
  ['数量差距', { value: 'quantityGap' }],
  ['书下vs', { value: 'songVs' }],
]);

export const PRECEDENT_SHORTCUTS = Object.freeze([
  { key: '未出男装', usage: '/查先例 未出男装 [月份|自然年|运营年|动态年|连续N期] [时段]' },
  { key: '间隔纪录', usage: '/查先例 间隔纪录 [四星|限定|Ban|箱Ban|混Ban] [最长|最短] [天|期] [范围或角色] [历史突破]' },
  { key: '五色补齐', usage: '/查先例 五色补齐 [范围或角色] [MAX|MIN|数字] [全部|首次|最近]' },
  { key: '花色四星', usage: '/查先例 花色四星 [绿草|蓝星|粉花|橙心|紫月|任意] [范围或角色] [MAX|MIN|数字] [全部|首次|最近]' },
  { key: '技能首张', usage: '/查先例 技能首张 [P分|普分|判卡|奶卡|团分] [花色] [范围或角色] [全部|首次|最近]' },
  { key: '连续', usage: '/查先例 连续 <四星|未出四星|报酬|未出报酬|同色|同技能|花色缺席|数量差距|书下VS> [范围或角色] [MAX|数字] [全部|首次|最近]' },
]);

export const PRECEDENT_HELP_TEXT = [
  '用法：/查先例 <快捷项> [参数]（纯规则查询，无需 AI）：',
  ...PRECEDENT_SHORTCUTS.map(item => `- ${item.usage}`),
  '示例：/查先例 未出男装、/查先例 最长间隔 四星、/查先例 五色补齐 全OC、/查先例 花色四星 紫月 ick、/查先例 连续 未出四星',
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
    throw new CommandParameterError(`参数错误：活动编号或简称无效。用法：/活动详情 [编号或简称]，例如 /活动详情 231、/活动详情 桃3混、/活动详情 mfy6、/活动详情 志步3箱。`);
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

const parseThresholdToken = (token) => {
  const upper = String(token ?? '').trim().toUpperCase();
  if (upper === 'MAX' || upper === 'MIN') return upper;
  if (/^\d+$/.test(upper)) return upper;
  return null;
};

export const parsePrecedentSearchArgs = (args = []) => {
  const tokens = args.map(item => String(item ?? '').trim()).filter(Boolean);
  if (!tokens.length || ['help', '帮助'].includes(tokens[0].toLowerCase())) {
    throw new CommandParameterError(PRECEDENT_HELP_TEXT);
  }
  const head = tokens[0];
  const headLower = head.toLowerCase();
  const rest = tokens.slice(1);

  if (head === '未出男装') {
    let periodKind = 'month';
    let periodLength = null;
    let periodValue = 'all';
    for (const token of rest) {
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
    };
  }

  if (head === '间隔纪录' || head === '间隔记录' || head === '最长间隔' || head === '最短间隔') {
    let project = 'interval:four';
    let direction = head === '最短间隔' ? 'shortest' : 'longest';
    let unit = 'days';
    let scope = '';
    let character = '';
    let intervalHistory = '';
    for (const token of rest) {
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
    };
  }

  if (head === '五色补齐' || head === '五色' || head === '全员五色') {
    let scope = '';
    let character = '';
    let threshold = 'MAX';
    let order = 'all';
    for (const token of rest) {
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
        { ariaLabel: '数量', value: threshold },
      ],
      order,
    };
  }

  if (head === '花色四星') {
    let attribute = 'any';
    let scope = '';
    let character = '';
    let threshold = 'MAX';
    let order = 'all';
    for (const token of rest) {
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
        { ariaLabel: '数量', value: threshold },
        { ariaLabel: '花色', value: attribute },
      ],
      order,
    };
  }

  if (head === '技能首张') {
    let skill = '';
    let attribute = '';
    let scope = '';
    let character = '';
    let order = 'all';
    for (const token of rest) {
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
    };
  }

  if (head === '连续' || SEQUENCE_SUBMETRICS.has(headLower)) {
    const subToken = head === '连续' ? rest[0] : head;
    const subArgs = head === '连续' ? rest.slice(1) : rest;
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
        ...(threshold ? [{ ariaLabel: sub.value === 'quantityGap' ? '持续期数' : '数量', value: threshold }] : []),
      ],
      order,
    };
  }

  throw new CommandParameterError(`参数错误：未识别的查先例快捷项。\n${PRECEDENT_HELP_TEXT}`);
};

const verifyPickedEventId = async (page, requestedId, labelText) => {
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

const selectEventByQuery = async (page, { eventId = '', eventQuery = '', raw = '' } = {}) => {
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

const selectByAriaLabel = async (panel, { ariaLabel, value, inputValue, matchLabel = false }) => {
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
  const outcome = await select.evaluate((el, { target, fuzzyLabel }) => {
    const options = [...el.options].map(opt => ({ value: opt.value, text: (opt.textContent || '').trim() }));
    let found = options.find(opt => opt.value === target);
    if (!found && fuzzyLabel) {
      found = options.find(opt => opt.value.includes(target) || opt.text.includes(target));
    }
    if (!found) return { ok: false, options: options.slice(0, 12).map(o => o.text || o.value) };
    if (el.value !== found.value) {
      el.value = found.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return { ok: true, value: found.value };
  }, { target: String(value), fuzzyLabel: matchLabel });
  if (!outcome.ok) {
    throw new CommandParameterError(`参数错误：“${ariaLabel}”所选值不可用。可用示例：${outcome.options.join('、')}`);
  }
};

export const configurePrecedentSearchPanel = async (page, querySpec) => {
  const panel = page.locator('#history-precedent-panel');
  await panel.waitFor({ state: 'visible', timeout: 30_000 });
  const form = panel.locator('.precedent-builder');
  await form.waitFor({ state: 'visible', timeout: 15_000 });

  const familyBtn = form.locator('.precedent-rule-types button').filter({ hasText: querySpec.familyLabel }).first();
  await familyBtn.click();
  await settleControls(page);

  for (const field of querySpec.fields || []) {
    await selectByAriaLabel(form, field);
    await settleControls(page);
  }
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
  return { shortcut: querySpec.shortcut };
};
