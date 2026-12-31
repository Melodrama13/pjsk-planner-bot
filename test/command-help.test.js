import assert from 'node:assert/strict';
import test from 'node:test';
import { commandAliases, commandPanels, isCheckboxOption } from '../src/commands.js';
import { categoryHelp, getCommandHelp, panelHelpById } from '../src/command-help.js';
import { getRequestedPanelOptions } from '../src/planner-controls.js';

test('every canonical command and alias returns detailed help for help/帮助', () => {
  for (const [cmd, panel] of commandPanels) {
    assert.ok(panelHelpById.has(panel.id), `missing help entry for ${cmd} (${panel.id})`);
    assert.equal(getCommandHelp(`${cmd} help`), panelHelpById.get(panel.id), `${cmd} help`);
    assert.equal(getCommandHelp(`${cmd} 帮助`), panelHelpById.get(panel.id), `${cmd} 帮助`);
  }
  for (const alias of commandAliases.keys()) {
    assert.ok(getCommandHelp(`${alias} help`), `missing help for alias ${alias}`);
  }
  for (const category of categoryHelp.keys()) {
    assert.equal(getCommandHelp(`${category} help`), categoryHelp.get(category));
  }
});

test('dynamic targets and trailing help resolve to panel help', () => {
  const festivalHelp = getCommandHelp('节日 help');
  for (const keyword of ['年份', '团体', '角色', '文字', '星级', '稀有度', '仅最新', 'FES', '合并', '新年', '半周年', '周年']) {
    assert.ok(festivalHelp.includes(keyword), `festival help missing ${keyword}`);
  }
  assert.equal(getCommandHelp('节日 半周年 help'), festivalHelp);
  assert.equal(getCommandHelp('花色 ick help'), panelHelpById.get('panel-attr-summary'));
  assert.equal(getCommandHelp('年份 2025 help'), panelHelpById.get('panel-year'));
  assert.equal(getCommandHelp('日挑 ick help'), panelHelpById.get('panel-lineup'));
  assert.equal(getCommandHelp('书下 轮次 LN help'), panelHelpById.get('panel-book-round-stats'));
  assert.equal(getCommandHelp('活动详情 help'), panelHelpById.get('history-event-details'));
  assert.equal(getCommandHelp('查先例 help'), panelHelpById.get('history-precedent-search'));
  assert.ok(getCommandHelp('查先例 达成 help').includes('/查先例 达成'));
  assert.ok(getCommandHelp('查先例 连续 help').includes('/查先例 连续'));
  assert.ok(getCommandHelp('查先例 期间 help').includes('/查先例 期间'));
  assert.ok(getCommandHelp('查先例 配置 help').includes('/查先例 配置'));
  assert.ok(getCommandHelp('活动 先例 配置 帮助').includes('/查先例 配置'));

  assert.equal(getCommandHelp('节日'), null);
  assert.equal(getCommandHelp('未知指令 help'), null);
  assert.equal(getCommandHelp('help'), null);
});

test('WL3 and 发限WL aliases both map to WL3 option', () => {
  assert.equal(isCheckboxOption('发限WL'), true);
  assert.equal(isCheckboxOption('统计发限WL'), true);
  assert.deepEqual(getRequestedPanelOptions(['发限WL']), ['WL3']);
  assert.deepEqual(getRequestedPanelOptions(['不含发限WL']), ['不含WL3']);
});
