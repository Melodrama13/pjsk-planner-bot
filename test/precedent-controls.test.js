import assert from 'node:assert/strict';
import test from 'node:test';
import {
  parseEventDetailsArgs,
  parseEventRecordsArgs,
  parseEventTargetToken,
  parsePrecedentSearchArgs,
} from '../src/precedent-controls.js';

test('event target parser supports ids, character shorthands and WL events', () => {
  assert.deepEqual(parseEventTargetToken('231'), { eventId: '231', eventQuery: '', raw: '231' });
  assert.deepEqual(parseEventTargetToken('#232'), { eventId: '232', eventQuery: '', raw: '#232' });
  assert.deepEqual(parseEventTargetToken('桃3混'), { eventId: '', eventQuery: '桃3混', raw: '桃3混' });
  assert.deepEqual(parseEventTargetToken('mfy6'), { eventId: '', eventQuery: '马6箱', raw: 'mfy6' });
  assert.deepEqual(parseEventTargetToken('志步3箱'), { eventId: '', eventQuery: '吸3箱', raw: '志步3箱' });
  assert.deepEqual(parseEventTargetToken('ick2'), { eventId: '', eventQuery: '一2箱', raw: 'ick2' });
  assert.deepEqual(parseEventTargetToken('LNWL1'), { eventId: '', eventQuery: 'LN WL1', raw: 'LNWL1' });
  assert.deepEqual(parseEventTargetToken('lnwl3p1'), { eventId: '', eventQuery: 'LN WL3 P1', raw: 'lnwl3p1' });
  assert.equal(parseEventTargetToken('不存在3箱'), null);
});

test('event details args accept empty, numeric id, or event shorthand', () => {
  assert.deepEqual(parseEventDetailsArgs([]), { eventId: '', eventQuery: '', raw: '' });
  assert.deepEqual(parseEventDetailsArgs(['231']), { eventId: '231', eventQuery: '', raw: '231' });
  assert.deepEqual(parseEventDetailsArgs(['#232']), { eventId: '232', eventQuery: '', raw: '#232' });
  assert.deepEqual(parseEventDetailsArgs(['桃3混']), { eventId: '', eventQuery: '桃3混', raw: '桃3混' });
  assert.deepEqual(parseEventDetailsArgs(['mfy6']), { eventId: '', eventQuery: '马6箱', raw: 'mfy6' });
  assert.deepEqual(parseEventDetailsArgs(['LN', 'WL1']), { eventId: '', eventQuery: 'LN WL1', raw: 'LN WL1' });
  assert.throws(() => parseEventDetailsArgs(['abc']), { name: 'CommandParameterError' });
  assert.throws(() => parseEventDetailsArgs(['231', '232']), { name: 'CommandParameterError' });
});

test('event records args parse event id/shorthand and milestone category in any order', () => {
  assert.deepEqual(parseEventRecordsArgs([]), { eventId: '', eventQuery: '', raw: '', category: '' });
  assert.deepEqual(parseEventRecordsArgs(['232', '间隔纪录']), { eventId: '232', eventQuery: '', raw: '232', category: '间隔纪录' });
  assert.deepEqual(parseEventRecordsArgs(['间隔', '#232']), { eventId: '232', eventQuery: '', raw: '#232', category: '间隔纪录' });
  assert.deepEqual(parseEventRecordsArgs(['志步3箱', '花色']), { eventId: '', eventQuery: '吸3箱', raw: '志步3箱', category: '花色达成' });
  assert.deepEqual(parseEventRecordsArgs(['全部']), { eventId: '', eventQuery: '', raw: '', category: '' });
  assert.throws(() => parseEventRecordsArgs(['232', '不存在分类']), { name: 'CommandParameterError' });
  assert.throws(() => parseEventRecordsArgs(['首次', '间隔']), { name: 'CommandParameterError' });
});

test('precedent shortcuts parse all supported pure-rule families', () => {
  assert.throws(() => parsePrecedentSearchArgs([]), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['未知快捷项']), { name: 'CommandParameterError' });

  const outfit = parsePrecedentSearchArgs(['未出男装', '自然年', '2025']);
  assert.equal(outfit.familyLabel, '期间');
  assert.deepEqual(outfit.fields, [
    { ariaLabel: '期间项目', value: 'noMaleOutfit' },
    { ariaLabel: '统计周期', value: 'year' },
    { ariaLabel: '统计时段', value: '2025', matchLabel: true },
  ]);

  const rolling = parsePrecedentSearchArgs(['未出男装', '连续3期']);
  assert.deepEqual(rolling.fields, [
    { ariaLabel: '期间项目', value: 'noMaleOutfit' },
    { ariaLabel: '统计周期', value: 'events' },
    { ariaLabel: '连续期数', inputValue: '3' },
  ]);

  const interval = parsePrecedentSearchArgs(['最长间隔', '限定', '期', 'ick', '历史突破']);
  assert.equal(interval.familyLabel, '达成');
  assert.deepEqual(interval.fields, [
    { ariaLabel: '达成项目', value: 'interval:limited' },
    { ariaLabel: '角色', value: '星乃一歌' },
    { ariaLabel: '间隔排序', value: 'longest' },
    { ariaLabel: '间隔单位', value: 'periods' },
    { ariaLabel: '间隔历史', value: 'true' },
  ]);

  const allColor = parsePrecedentSearchArgs(['五色补齐', '全OC', '1', '首次']);
  assert.equal(allColor.order, 'first');
  assert.deepEqual(allColor.fields, [
    { ariaLabel: '达成项目', value: 'allColor' },
    { ariaLabel: '角色范围', value: 'oc' },
    { ariaLabel: '数量', value: '1', matchNumericLabel: true },
  ]);

  const color = parsePrecedentSearchArgs(['花色四星', '紫月', 'knd', 'MAX', '最近']);
  assert.equal(color.order, 'latest');
  assert.deepEqual(color.fields, [
    { ariaLabel: '达成项目', value: 'color' },
    { ariaLabel: '角色', value: '宵崎奏' },
    { ariaLabel: '数量', value: 'MAX', matchNumericLabel: true },
    { ariaLabel: '花色', value: 'Mysterious' },
  ]);

  const skillFirst = parsePrecedentSearchArgs(['技能首张', 'P分', '绿草', 'miku']);
  assert.deepEqual(skillFirst.fields, [
    { ariaLabel: '达成项目', value: 'skillFirst' },
    { ariaLabel: '角色', value: '初音未来' },
    { ariaLabel: '花色', value: 'Pure' },
    { ariaLabel: '技能', value: 'p_score' },
  ]);

  const seq = parsePrecedentSearchArgs(['连续', '未出四星', 'LN', 'MAX']);
  assert.equal(seq.familyLabel, '连续');
  assert.deepEqual(seq.fields, [
    { ariaLabel: '连续项目', value: 'noFour' },
    { ariaLabel: '角色范围', value: 'ln' },
    { ariaLabel: '数量', value: 'MAX', matchNumericLabel: true },
  ]);
});

test('structured achievement queries cover color, counts, banners, intervals and rules', () => {
  const count = parsePrecedentSearchArgs(['达成', '项目=四星', '范围=全OC', '数量=MAX', '条件=仅里程碑', '结果=首次']);
  assert.equal(count.familyLabel, '达成');
  assert.equal(count.order, 'first');
  assert.deepEqual(count.primaryFields, [{ ariaLabel: '达成项目', value: 'count:four' }]);
  assert.deepEqual(count.preRuleFields, [{ ariaLabel: '角色范围', value: 'oc' }]);
  assert.deepEqual(count.advancedRules, [{ candidates: ['仅里程碑'], checked: true }]);
  assert.deepEqual(count.thresholdFields, [{ ariaLabel: '数量', value: 'MAX', matchNumericLabel: true }]);

  const banner = parsePrecedentSearchArgs(['达成', '项目=箱限Ban', '数量=2']);
  assert.deepEqual(banner.primaryFields, [{ ariaLabel: '达成项目', value: 'count:boxLimitedBanner' }]);
  assert.deepEqual(banner.thresholdFields, [{ ariaLabel: '数量', value: '2', matchNumericLabel: true }]);

  const interval = parsePrecedentSearchArgs(['达成', '项目=限定间隔', '角色=ick', '纪录=最短', '单位=期', '过程=历史突破']);
  assert.deepEqual(interval.primaryFields, [{ ariaLabel: '达成项目', value: 'interval:limited' }]);
  assert.deepEqual(interval.preRuleFields, [
    { ariaLabel: '角色', value: '星乃一歌' },
    { ariaLabel: '间隔排序', value: 'shortest' },
    { ariaLabel: '间隔单位', value: 'periods' },
    { ariaLabel: '间隔历史', value: 'true' },
  ]);

  const colorSkill = parsePrecedentSearchArgs(['达成', '项目=花色四星', '花色=蓝星', '技能=CFES血分', '条件=限定计入发限WL']);
  assert.deepEqual(colorSkill.postRuleFields, [{ ariaLabel: '筛选技能', value: 'cfes_l' }]);
  assert.deepEqual(colorSkill.advancedRules, [{ candidates: ['限定计入发限WL'], checked: true }]);

  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=五色补齐', '花色=绿草']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=技能首张', '数量=1']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=四星', '技能=P分']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=技能首张', '技能=BFES']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=四星', '单位=天']), { name: 'CommandParameterError' });
});

test('structured sequence queries cover all 11 metrics including pair, birthday streak and quantityGap', () => {
  const card = parsePrecedentSearchArgs(['连续', '项目=出卡', '序列=本人箱活', '角色=ick', '花色=粉花', '卡片=限定', '数量=3']);
  assert.equal(card.familyLabel, '连续');
  assert.deepEqual(card.primaryFields, [
    { ariaLabel: '连续项目', value: 'card' },
    { ariaLabel: '观察序列', value: 'ownBox' },
  ]);
  assert.deepEqual(card.preRuleFields, [
    { ariaLabel: '角色', value: '星乃一歌' },
    { ariaLabel: '筛选花色', value: 'Cute' },
    { ariaLabel: '卡片类型', value: 'limited' },
  ]);

  const pair = parsePrecedentSearchArgs(['连续', '项目=双人同池', '序列=本团非本人箱活', '角色=天马司', '角色二=凤笑梦', '箱主=神代类', '条件=计入FES']);
  assert.deepEqual(pair.preRuleFields, [
    { ariaLabel: '角色', value: '天马司' },
    { ariaLabel: '同行角色', value: '凤笑梦' },
    { ariaLabel: '箱活角色', value: '神代类' },
  ]);
  assert.deepEqual(pair.advancedRules, [{ candidates: ['计入FES', '同池计入FES', '百六计入FES'], checked: true }]);

  const birthday = parsePrecedentSearchArgs(['连续', '项目=同技能', '序列=个人全卡', '角色=ick', '技能=生日卡', '数量=MAX']);
  assert.deepEqual(birthday.primaryFields, [
    { ariaLabel: '连续项目', value: 'sameAttribute' },
    { ariaLabel: '观察序列', value: 'allCards' },
    { ariaLabel: '卡片特征', value: 'skill' },
  ]);
  assert.deepEqual(birthday.advancedRules, [{ candidates: ['计入生日卡'], checked: true }]);
  assert.deepEqual(birthday.postRuleFields, [{ ariaLabel: '技能', value: 'birthday' }]);

  const gap = parsePrecedentSearchArgs(['连续', '项目=数量差距', '指标=四星', '比较=全体极差', '差值条件=至少', '差值=3', '持续=MAX', '取消=排除初音未来']);
  assert.deepEqual(gap.primaryFields, [
    { ariaLabel: '连续项目', value: 'quantityGap' },
    { ariaLabel: '差距指标', value: 'four' },
    { ariaLabel: '差距比较', value: 'range' },
  ]);
  assert.deepEqual(gap.preRuleFields, [{ ariaLabel: '差值条件', value: 'atLeast' }]);
  assert.deepEqual(gap.thresholdFields, [
    { ariaLabel: '差值', value: '3', matchNumericLabel: true },
    { ariaLabel: '持续期数', value: 'MAX', matchNumericLabel: true },
  ]);
  assert.deepEqual(gap.advancedRules, [{ candidates: ['排除初音未来'], checked: false }]);

  const personalGap = parsePrecedentSearchArgs(['连续', '项目=数量差距', '指标=四星', '比较=个人落后', '角色=初音未来', '取消=排除初音未来', '差值=3', '持续=MAX']);
  assert.deepEqual(personalGap.preRuleFields, []);
  assert.deepEqual(personalGap.postRuleFields, [{ ariaLabel: '角色', value: '初音未来' }]);
  assert.deepEqual(personalGap.advancedRules, [{ candidates: ['排除初音未来'], checked: false }]);

  const songVs = parsePrecedentSearchArgs(['连续', '项目=书下同V', '序列=本团箱活', 'VS=miku']);
  assert.deepEqual(songVs.preRuleFields, [{ ariaLabel: '书下VS', value: '初音未来' }]);

  const bannerUnit = parsePrecedentSearchArgs(['连续', '项目=同团Ban', '序列=本人箱活', '箱主=mfy']);
  assert.deepEqual(bannerUnit.primaryFields, [
    { ariaLabel: '连续项目', value: 'bannerUnit' },
    { ariaLabel: '观察序列', value: 'ownBox' },
  ]);
  assert.deepEqual(bannerUnit.preRuleFields, [{ ariaLabel: '箱活角色', value: '朝比奈真冬' }]);

  const flowerGap = parsePrecedentSearchArgs(['连续', '项目=花色缺席', '范围=LN', '序列=箱活', '花色=紫月', '条件=活动计入WL']);
  assert.deepEqual(flowerGap.preRuleFields, [
    { ariaLabel: '角色范围', value: 'ln' },
    { ariaLabel: '花色', value: 'Mysterious' },
  ]);
});

test('structured period queries cover card/unit/banner/outfit metrics, cycles and rules', () => {
  const four = parsePrecedentSearchArgs(['期间', '项目=四星', '周期=自然年', '卡片=限定', '限定分类=百六', '技能=分卡', '次数条件=至少', '次数=3', '条件=新年当年']);
  assert.equal(four.familyLabel, '期间');
  assert.deepEqual(four.primaryFields, [
    { ariaLabel: '期间项目', value: 'four' },
    { ariaLabel: '统计周期', value: 'year' },
    { ariaLabel: '卡片类型', value: 'limited' },
  ]);
  assert.deepEqual(four.preRuleFields, [
    { ariaLabel: '限定分类', value: 'six' },
    { ariaLabel: '技能', value: 'pureScore' },
    { ariaLabel: '次数条件', value: 'atLeast' },
  ]);
  assert.deepEqual(four.thresholdFields, [{ ariaLabel: '数量', value: '3', matchNumericLabel: true }]);
  assert.deepEqual(four.advancedRules, [{ candidates: ['新年计入下一年'], checked: false }]);

  const unitFour = parsePrecedentSearchArgs(['期间', '项目=同团四星', '范围=LN', '覆盖=每期都有', '周期=自然年', '时段=2025', '条件=计入FES']);
  assert.deepEqual(unitFour.preRuleFields, [
    { ariaLabel: '角色范围', value: 'ln' },
    { ariaLabel: '期间覆盖', value: 'all' },
  ]);
  assert.deepEqual(unitFour.postRuleFields, [
    { ariaLabel: '统计时段', value: '2025', matchLabel: true },
  ]);

  assert.deepEqual(parsePrecedentSearchArgs(['期间', '周期=月份', '时段=2025年3月']).postRuleFields, [{ ariaLabel: '统计时段', value: '2025-03', matchLabel: true }]);
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '周期=月份', '时段=2025-3']).postRuleFields, [{ ariaLabel: '统计时段', value: '2025-03', matchLabel: true }]);
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '周期=运营年', '时段=2025运营年']).postRuleFields, [{ ariaLabel: '统计时段', value: '2025', matchLabel: true }]);
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '周期=运营年', '时段=第5年']).postRuleFields, [{ ariaLabel: '统计时段', value: '第5年', matchLabel: true }]);
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '周期=动态年', '时段=#1']).postRuleFields, [{ ariaLabel: '统计时段', value: 'rollingYear:1:1', matchLabel: true }]);
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '周期=动态年', '时段=2020/10/9—2021/10/8']).postRuleFields, [{ ariaLabel: '统计时段', value: '2020/10/9—2021/10/8', matchLabel: true }]);

  const banner = parsePrecedentSearchArgs(['期间', '项目=同团Ban', '范围=WS', '活动=箱活', '卡池=限定', '周期=动态年']);
  assert.deepEqual(banner.primaryFields, [
    { ariaLabel: '期间项目', value: 'unitBanner' },
    { ariaLabel: '统计周期', value: 'rollingYear' },
    { ariaLabel: '活动类型', value: 'box' },
    { ariaLabel: '卡池类型', value: 'limited' },
  ]);

  const outfit = parsePrecedentSearchArgs(['期间', '项目=未出男装', '周期=连续3期']);
  assert.deepEqual(outfit.primaryFields, [
    { ariaLabel: '期间项目', value: 'noMaleOutfit' },
    { ariaLabel: '统计周期', value: 'events' },
    { ariaLabel: '连续期数', inputValue: '3' },
  ]);
});

test('structured pool queries support multi-slot card definitions and rule flags', () => {
  const pool = parsePrecedentSearchArgs([
    '配置', 'UP数=3', '活动=混活', '卡池=限定',
    '卡=四星,普分,紫月,LN', '卡2=三星,奶卡,蓝星', '条件=计入FES,分卡计入团分',
  ]);
  assert.equal(pool.familyLabel, '配置');
  assert.deepEqual(pool.primaryFields, [
    { ariaLabel: '配置活动', value: 'mix' },
    { ariaLabel: '配置卡池', value: 'limited' },
  ]);
  assert.deepEqual(pool.thresholdFields, [{ ariaLabel: '数量', value: '3', matchNumericLabel: true }]);
  assert.deepEqual(pool.cardSlots, [
    { rarity: '3', skill: 'recovery', attribute: 'Cool', unit: '' },
    { rarity: '4', skill: 'score_up', attribute: 'Mysterious', unit: 'ln' },
  ]);
  assert.deepEqual(pool.advancedRules, [
    { candidates: ['计入FES', '同池计入FES', '百六计入FES'], checked: true },
    { candidates: ['分卡计入团分'], checked: true },
  ]);

  const anyUp = parsePrecedentSearchArgs(['配置', 'UP数=不限', '卡=任意,非分卡']);
  assert.deepEqual(anyUp.thresholdFields, [{ ariaLabel: '数量', value: '', matchNumericLabel: true }]);
  assert.deepEqual(anyUp.cardSlots, [{ rarity: '', skill: 'nonScore', attribute: '', unit: '' }]);

  const zeroSlot = parsePrecedentSearchArgs(['配置', 'UP数=不限', '卡=无', '活动=箱活', '结果=最近']);
  assert.equal(zeroSlot.clearCardSlots, true);
  assert.deepEqual(zeroSlot.cardSlots, []);
  assert.throws(() => parsePrecedentSearchArgs(['配置', '卡=无', '卡=四星']), { name: 'CommandParameterError' });

  assert.throws(() => parsePrecedentSearchArgs(['配置', '卡=四星,三星']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['配置', ...Array.from({ length: 11 }, () => '卡=四星')]), { name: 'CommandParameterError' });
});

test('family sub-helps return targeted usage text', () => {
  for (const family of ['达成', '连续', '期间', '配置']) {
    assert.throws(() => parsePrecedentSearchArgs([family, 'help']), (error) => {
      assert.equal(error.name, 'CommandParameterError');
      assert.ok(error.message.includes(`/查先例 ${family}`));
      return true;
    });
  }
});

test('evidence expansion parses default first-2, all, first-N, indices and shortcuts', () => {
  assert.deepEqual(parsePrecedentSearchArgs(['达成', '项目=花色四星']).evidence, { mode: 'none' });
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '项目=未出男装', '依据=是']).evidence, { mode: 'count', count: 2 });
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '项目=未出男装', '依据=展开']).evidence, { mode: 'count', count: 2 });
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '项目=未出男装', '依据=全部']).evidence, { mode: 'all' });
  assert.deepEqual(parsePrecedentSearchArgs(['期间', '项目=未出男装', '依据=全部展开']).evidence, { mode: 'all' });
  assert.deepEqual(parsePrecedentSearchArgs(['达成', '项目=四星', '依据=前4']).evidence, { mode: 'count', count: 4 });
  assert.deepEqual(parsePrecedentSearchArgs(['配置', '卡=四星', '依据=3,1,3']).evidence, { mode: 'indices', indices: [1, 3] });
  assert.deepEqual(parsePrecedentSearchArgs(['连续', '项目=出四星', '依据=否']).evidence, { mode: 'none' });

  // Shortcut mode
  assert.deepEqual(parsePrecedentSearchArgs(['间隔纪录', '四星', '最长', '展开依据']).evidence, { mode: 'count', count: 2 });
  assert.deepEqual(parsePrecedentSearchArgs(['未出男装', '月份', '全部展开依据']).evidence, { mode: 'all' });
  const seqShortcut = parsePrecedentSearchArgs(['连续', '未出四星', 'LN', 'MAX', '依据=全部']);
  assert.equal(seqShortcut.shortcut, '连续:noFour');
  assert.deepEqual(seqShortcut.evidence, { mode: 'all' });

  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=四星', '依据=99']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=四星', '依据=前31']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['达成', '项目=四星', '依据=abc']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['未出男装', '依据', '全部展开依据']), { name: 'CommandParameterError' });
});

test('sekaiv four-star period queries support structured and shortcut forms with strict validation', () => {
  const structured = parsePrecedentSearchArgs([
    '期间', '项目=sekaiv四星', '附属团=WS', '虚拟歌手=MEIKO', '技能=团分',
    '卡片=限定', '限定分类=百六', '张数=2', '取消=新年计入下一年', '依据=是',
  ]);
  assert.equal(structured.shortcut, '期间:vsUnitFour');
  assert.equal(structured.familyLabel, '期间');
  assert.deepEqual(structured.primaryFields, [
    { ariaLabel: '期间项目', value: 'vsUnitFour' },
    { ariaLabel: '卡片类型', value: 'limited' },
  ]);
  assert.deepEqual(structured.preRuleFields, [
    { ariaLabel: '附属团', value: 'ws' },
    { ariaLabel: '虚拟歌手', value: 'MEIKO' },
    { ariaLabel: '限定分类', value: 'six' },
    { ariaLabel: '技能', value: 'unit_score' },
  ]);
  assert.deepEqual(structured.thresholdFields, [{ ariaLabel: '数量', value: '2', matchNumericLabel: true }]);
  assert.deepEqual(structured.advancedRules, [{ candidates: ['新年计入下一年'], checked: false }]);
  assert.deepEqual(structured.evidence, { mode: 'count', count: 2 });

  const roleFallback = parsePrecedentSearchArgs(['期间', '项目=vsUnitFour', '附属团=原V', '角色=miku', '周期=自然年', '时段=2024']);
  assert.deepEqual(roleFallback.preRuleFields, [
    { ariaLabel: '附属团', value: 'vs' },
    { ariaLabel: '虚拟歌手', value: '初音未来' },
  ]);
  assert.deepEqual(roleFallback.postRuleFields, [{ ariaLabel: '统计时段', value: '2024', matchLabel: true }]);

  for (const alias of ['原v', '原V', '原生vs', '原生VS']) {
    const parsed = parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', `附属团=${alias}`]);
    assert.deepEqual(parsed.preRuleFields, [{ ariaLabel: '附属团', value: 'vs' }]);
  }

  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', '范围=ws']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', '覆盖=每期都有']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', '虚拟歌手=神代类']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', '角色=神代类']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', '虚拟歌手=MEIKO', '角色=初音未来']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=四星', '附属团=ws']), { name: 'CommandParameterError' });
  assert.throws(() => parsePrecedentSearchArgs(['期间', '项目=四星', '虚拟歌手=MEIKO']), { name: 'CommandParameterError' });

  const wsShortcut = parsePrecedentSearchArgs(['sekaiv四星', 'WS', 'MEIKO', '团分', '新年当年', '依据']);
  assert.equal(wsShortcut.shortcut, 'sekaiv四星');
  assert.equal(wsShortcut.familyLabel, '期间');
  assert.deepEqual(wsShortcut.primaryFields, [{ ariaLabel: '期间项目', value: 'vsUnitFour' }]);
  assert.deepEqual(wsShortcut.preRuleFields, [
    { ariaLabel: '附属团', value: 'ws' },
    { ariaLabel: '虚拟歌手', value: 'MEIKO' },
    { ariaLabel: '技能', value: 'unit_score' },
  ]);
  assert.deepEqual(wsShortcut.advancedRules, [{ candidates: ['新年计入下一年'], checked: false }]);
  assert.deepEqual(wsShortcut.evidence, { mode: 'count', count: 2 });

  const aliasShortcut = parsePrecedentSearchArgs(['团V四星', '原V', '2024', '百六', '连续3期']);
  assert.deepEqual(aliasShortcut.primaryFields, [
    { ariaLabel: '期间项目', value: 'vsUnitFour' },
    { ariaLabel: '统计周期', value: 'events' },
    { ariaLabel: '连续期数', inputValue: '3' },
    { ariaLabel: '卡片类型', value: 'limited' },
  ]);
  assert.deepEqual(aliasShortcut.preRuleFields, [
    { ariaLabel: '附属团', value: 'vs' },
    { ariaLabel: '限定分类', value: 'six' },
  ]);
  assert.deepEqual(aliasShortcut.postRuleFields, []);

  for (const alias of ['原v', '原V', '原生vs']) {
    const parsed = parsePrecedentSearchArgs(['sekaiv四星', alias, 'MEIKO']);
    assert.deepEqual(parsed.preRuleFields, [
      { ariaLabel: '附属团', value: 'vs' },
      { ariaLabel: '虚拟歌手', value: 'MEIKO' },
    ]);
  }

  const kvForward = parsePrecedentSearchArgs(['sekaiv四星', '附属团=ws', '虚拟歌手=MEIKO', '张数=2']);
  assert.equal(kvForward.shortcut, '期间:vsUnitFour');
  assert.deepEqual(kvForward.preRuleFields, [
    { ariaLabel: '附属团', value: 'ws' },
    { ariaLabel: '虚拟歌手', value: 'MEIKO' },
  ]);
  assert.deepEqual(kvForward.thresholdFields, [{ ariaLabel: '数量', value: '2', matchNumericLabel: true }]);

  const yearVsThreshold = parsePrecedentSearchArgs(['sekaiv四星', 'LN', '2024', '0', '最近']);
  assert.deepEqual(yearVsThreshold.postRuleFields, [{ ariaLabel: '统计时段', value: '2024', matchLabel: true }]);
  assert.deepEqual(yearVsThreshold.thresholdFields, [{ ariaLabel: '数量', value: '0', matchNumericLabel: true }]);
  assert.equal(yearVsThreshold.order, 'latest');

  assert.throws(() => parsePrecedentSearchArgs(['sekaiv四星', '神代类']), { name: 'CommandParameterError' });
});
