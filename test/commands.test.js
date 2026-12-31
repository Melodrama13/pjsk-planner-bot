import assert from 'node:assert/strict';
import test from 'node:test';
import { getCommandPanel, isCheckboxOption, isKnownCommandNamespace } from '../src/commands.js';
import {
  buildSinglePanelUrl,
  hasPanelCommand,
  isDynamicPanelCommand,
  parseExportScale,
  resolveSinglePanelSpec,
  resolveTopLevelPanelId,
} from '../src/renderer.js';

test('year statistics has a total export and exact dynamic year targets', () => {
  assert.equal(getCommandPanel('年份')?.id, 'panel-year');
  assert.equal(getCommandPanel('年份统计')?.id, 'panel-year');
  assert.equal(hasPanelCommand('年份 总览 文字'), true);
  assert.equal(isDynamicPanelCommand('年份 2025 卡面 日期'), true);
  assert.equal(isDynamicPanelCommand('年份统计 运营年 第6年'), true);
});

test('cover albums route to songs with compatible short names', () => {
  for (const name of ['歌曲 翻唱专辑', '翻唱专辑', '翻唱专辑统计']) {
    assert.equal(getCommandPanel(name)?.id, 'panel-cover-album-stats');
    assert.equal(getCommandPanel(name)?.tab, 'songs');
    assert.equal(hasPanelCommand(`${name} 图文 仅预测`), true);
  }
});

test('new switches are recognized without claiming other bots commands', () => {
  for (const option of ['WL3', '歌限', '总集篇', '仅3D', '仅2D', '不含FES', '按团体', '按角色', '仅最新', '角色×花色', '歌名', '一星', '生日', '花色', '技能', '角色', '团体', '矩阵']) {
    assert.equal(isCheckboxOption(option), true, option);
  }
  for (const name of ['年份 2025', '年份统计 错误', '翻唱专辑 图文', '活动详情 231', '本期纪录', '查先例 未出男装', '活动 帮助', '花色技能 ick']) {
    assert.equal(isKnownCommandNamespace(name), true, name);
  }
  for (const name of ['年份表', '翻唱专辑下载', '其他机器人命令', '查天气 北京']) {
    assert.equal(isKnownCommandNamespace(name), false, name);
  }
});

test('canonical and short dynamic unit pool commands share target resolution', () => {
  assert.equal(isDynamicPanelCommand('双人 各团同池 LN'), true);
  assert.equal(isDynamicPanelCommand('各团同池 LN'), true);
  assert.equal(hasPanelCommand('双人 各团同池 LN'), false);
  assert.equal(getCommandPanel('花色技能')?.id, 'panel-attr-summary');
  assert.equal(getCommandPanel('花色')?.id, 'panel-attr-summary');
  assert.equal(hasPanelCommand('花色技能 花色'), true);
  assert.equal(hasPanelCommand('花色技能 技能'), true);
  assert.equal(isDynamicPanelCommand('花色技能 花色'), false);
  assert.equal(isDynamicPanelCommand('花色技能 ick 花色 仅最新'), true);
  assert.equal(isDynamicPanelCommand('花色 ick 技能'), true);
  assert.equal(hasPanelCommand('节日 年份'), true);
  assert.equal(hasPanelCommand('节日 团体'), true);
  assert.equal(hasPanelCommand('节日 角色'), true);
  assert.equal(isDynamicPanelCommand('节日 年份'), false);
  assert.equal(isDynamicPanelCommand('节日 半周年 团体 仅最新'), true);
  assert.equal(isDynamicPanelCommand('节日 半周年 按团体 仅最新'), true);
});

test('history commands resolve to standalone single-panel targets', () => {
  assert.equal(getCommandPanel('活动 详情')?.id, 'history-event-details');
  assert.equal(getCommandPanel('活动详情')?.id, 'history-event-details');
  assert.equal(getCommandPanel('本期纪录')?.id, 'history-event-records');
  assert.equal(getCommandPanel('查先例')?.id, 'history-precedent-search');

  const details = resolveSinglePanelSpec('活动详情 231', { scale: 1.5 });
  assert.equal(details.panel, 'history-event-details');
  assert.equal(details.event, '231');
  assert.equal(details.scale, 1.5);

  const records = resolveSinglePanelSpec('本期纪录 232 间隔纪录');
  assert.equal(records.panel, 'history-event-records');
  assert.equal(records.event, '232');
  assert.equal(records.parsed.category, '间隔纪录');

  const search = resolveSinglePanelSpec('查先例 未出男装');
  assert.equal(search.panel, 'history-precedent-search');
  assert.equal(search.parsed.shortcut, '未出男装');
});

test('single-panel URL builder and scale validation work cleanly', () => {
  assert.equal(parseExportScale(''), null);
  assert.equal(parseExportScale(null), null);
  assert.equal(parseExportScale('1.5'), 1.5);
  assert.equal(parseExportScale(0.5), 0.5);
  assert.equal(parseExportScale(2), 2);
  assert.throws(() => parseExportScale('0.2'), { name: 'CommandParameterError' });
  assert.throws(() => parseExportScale('3'), { name: 'CommandParameterError' });
  assert.throws(() => parseExportScale('abc'), { name: 'CommandParameterError' });

  const url = new URL(buildSinglePanelUrl('https://pjsk-planner.pages.dev', '20261231', {
    panel: 'history-event-details',
    event: '231',
    scale: 1.5,
  }));
  assert.equal(url.searchParams.get('panel'), 'history-event-details');
  assert.equal(url.searchParams.get('event'), '231');
  assert.equal(url.searchParams.get('scale'), '1.5');
  assert.equal(url.searchParams.get('_bot_build'), '20261231');

  assert.equal(resolveTopLevelPanelId('panel-four'), 'panel-dist');
  assert.equal(resolveTopLevelPanelId('attr-summary-ick'), 'panel-attr-summary');
  assert.equal(resolveTopLevelPanelId('festival-2'), 'panel-festival');
  assert.equal(resolveTopLevelPanelId('history-event-records'), 'history-precedent-panel');
});
