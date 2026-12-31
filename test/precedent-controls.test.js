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
    { ariaLabel: '数量', value: '1' },
  ]);

  const color = parsePrecedentSearchArgs(['花色四星', '紫月', 'knd', 'MAX', '最近']);
  assert.equal(color.order, 'latest');
  assert.deepEqual(color.fields, [
    { ariaLabel: '达成项目', value: 'color' },
    { ariaLabel: '角色', value: '宵崎奏' },
    { ariaLabel: '数量', value: 'MAX' },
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
    { ariaLabel: '数量', value: 'MAX' },
  ]);
});
