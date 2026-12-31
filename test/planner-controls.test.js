import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

let browser;
let controls;
before(async () => {
  controls = await import('../src/planner-controls.js').catch(() => ({}));
  browser = await chromium.launch({ headless: true });
});
after(async () => browser?.close());

const fixture = async () => {
  const page = await browser.newPage();
  await page.setContent(`<div id="panel-year" class="stats-section"><div class="section-head">
    <label><input type="checkbox" id="images">显示卡面</label><span id="conditional"></span>
    <label><input type="checkbox">隐藏角色名</label><label><input type="checkbox">团统计VS</label>
    <label><input type="checkbox" id="operating">按照运营年统计</label>
    <label><input type="checkbox" checked>新年计入下一年</label>
    <div aria-label="年份统计稀有度"><label><input type="checkbox" value="4" checked>四星</label><label><input type="checkbox" value="3">三星</label><label><input type="checkbox" value="2">二星</label></div>
    <div aria-label="年份统计卡片类型"><label><input type="checkbox" value="perm" checked>常驻</label><label><input type="checkbox" value="limited" checked>限定</label></div>
    </div><div id="years"></div></div>
    <article id="panel-cover-album-stats" class="stats-section"><div class="section-head"><select aria-label="翻唱专辑显示模式"><option value="text">文字</option><option value="image">曲绘</option><option value="image-text">曲绘+文字</option></select><label><input type="checkbox">仅预测</label></div></article>`);
  await page.evaluate(() => {
    const rebuild = () => { document.querySelector('#years').innerHTML = [2020,2021,2022,2023,2024,2025,2026].map((y,i)=>`<div class="year-stats-card stats-section" id="year-${document.querySelector('#operating').checked ? 'operating-' : ''}${y}"><div class="section-head"><h2>${document.querySelector('#operating').checked ? `第${i+1}年（${y}–${y+1}）` : `${y}年`}</h2></div></div>`).join(''); };
    document.querySelector('#operating').addEventListener('change', rebuild);
    document.querySelector('#images').addEventListener('change', e => { document.querySelector('#conditional').innerHTML = e.target.checked ? '<label><input type="checkbox">显示出卡日期</label>' : ''; });
    rebuild();
  });
  return page;
};

test('year selection applies independent rarity/type groups and operating year targets', async () => {
  assert.equal(typeof controls.configureYearPanel, 'function');
  const page = await fixture();
  try {
    const result = await controls.configureYearPanel(page, '年份统计 第6年 卡面 日期 三星 限定');
    assert.equal(result.id, 'year-operating-2025');
    assert.equal(await page.getByLabel('显示出卡日期', { exact: true }).isChecked(), true);
    assert.equal(await page.getByLabel('三星', { exact: true }).isChecked(), true);
    assert.equal(await page.getByLabel('四星', { exact: true }).isChecked(), false);
    assert.equal(await page.getByLabel('常驻', { exact: true }).isChecked(), false);
    assert.equal(await page.getByLabel('限定', { exact: true }).isChecked(), true);
  } finally { await page.close(); }
});

test('year arguments reject partial years, extra targets and impossible display combinations', async () => {
  assert.equal(typeof controls.configureYearPanel, 'function');
  const page = await fixture();
  try {
    for (const command of ['年份 202', '年份 2025 2026', '年份 1999', '年份 2025 文字 日期', '年份 卡面 文字', '年份 卡面 团统计VS', '年份 卡面 角色名']) {
      await assert.rejects(controls.configureYearPanel(page, command), { name: 'CommandParameterError' }, command);
    }
  } finally { await page.close(); }
});

test('year VS option follows the same case-insensitive convention as other commands', async () => {
  const page = await fixture();
  try {
    const result = await controls.configureYearPanel(page, '年份 2025 团统计vs');
    assert.equal(result.id, 'year-2025');
    assert.equal(await page.getByLabel('团统计VS', { exact: true }).isChecked(), true);
  } finally { await page.close(); }
});

test('generic commands reject specialized or unavailable filters', async () => {
  assert.equal(typeof controls.validatePanelOptions, 'function');
  const page = await browser.newPage();
  try {
    await page.setContent('<article id="panel-3dmv-stats"><div class="section-head"><label><input type="checkbox">曲绘显示</label><label><input type="checkbox">仅翻唱</label></div></article>');
    const root = page.locator('#panel-3dmv-stats');
    for (const args of [['仅预测'], ['四星'], ['仅2D'], ['运营年']]) {
      await assert.rejects(controls.validatePanelOptions(root, root, args, { id: 'panel-3dmv-stats' }), {name:'CommandParameterError'});
    }
    assert.deepEqual(await controls.validatePanelOptions(root, root, ['仅翻唱', '文字'], {id:'panel-3dmv-stats'}), ['翻唱', '文字']);
    assert.deepEqual(await controls.validatePanelOptions(root, root, ['文字'], {id:'panel-another-vocal'}), ['文字']);
  } finally {await page.close();}
});

test('failed export consumption deletes its actual Playwright download', async () => {
  const { consumePlannerDownload } = await import('../src/export-download.js').catch(() => ({}));
  assert.equal(typeof consumePlannerDownload, 'function');
  const page = await browser.newPage();
  try {
    await page.route('https://download.test/image', route => route.fulfill({status:200,headers:{'Content-Disposition':'attachment; filename=export.png'},body:'test PNG bytes'}));
    await page.setContent('<a href="https://download.test/image">download</a>');
    const [download] = await Promise.all([page.waitForEvent('download'),page.getByText('download').click()]);
    const path = await download.path();
    const { access } = await import('node:fs/promises');
    await access(path);
    await assert.rejects(consumePlannerDownload(download, async () => {throw new Error('encoding failed');}), /encoding failed/);
    await assert.rejects(access(path));
  } finally {await page.close();}
});

test('VS detail/compact options match the current 简略版本 checkbox label', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent('<article id="rel-vs-unit-four-count"><label><input type="checkbox" checked>简略版本</label></article>');
    const root=page.locator('#rel-vs-unit-four-count');
    assert.deepEqual(await controls.validatePanelOptions(root,root,['详细'],{id:'rel-vs-unit-four-count'}),['详细']);
    assert.deepEqual(await controls.validatePanelOptions(root,root,['简略版本'],{id:'rel-vs-unit-four-count'}),['简略']);
  } finally {await page.close();}
});

test('cover album modes and prediction filter reset independently between requests', async () => {
  assert.equal(typeof controls.configureCoverAlbumPanel, 'function');
  const page = await fixture();
  try {
    await controls.configureCoverAlbumPanel(page, ['图文', '仅预测']);
    assert.equal(await page.getByLabel('翻唱专辑显示模式').inputValue(), 'image-text');
    assert.equal(await page.getByLabel('仅预测').isChecked(), true);
    await controls.configureCoverAlbumPanel(page, ['曲绘']);
    assert.equal(await page.getByLabel('翻唱专辑显示模式').inputValue(), 'image');
    assert.equal(await page.getByLabel('仅预测').isChecked(), false);
    await assert.rejects(controls.configureCoverAlbumPanel(page, ['文字', '曲绘']), { name: 'CommandParameterError' });
    await assert.rejects(controls.configureCoverAlbumPanel(page, ['错误']), { name: 'CommandParameterError' });
  } finally { await page.close(); }
});

test('page baseline restores selects and conditionally rendered checkboxes', async () => {
  assert.equal(typeof controls.snapshotPlannerControls, 'function');
  const page = await fixture();
  try {
    const baseline = await controls.snapshotPlannerControls(page);
    await controls.configureYearPanel(page, '年份 运营年 2025 卡面 日期 二星');
    await controls.configureCoverAlbumPanel(page, ['图文', '仅预测']);
    await controls.resetPlannerControls(page, baseline);
    assert.equal(await page.getByLabel('显示卡面', { exact: true }).isChecked(), false);
    assert.equal(await page.getByLabel('按照运营年统计').isChecked(), false);
    assert.equal(await page.getByLabel('四星', { exact: true }).isChecked(), true);
    assert.equal(await page.getByLabel('翻唱专辑显示模式').inputValue(), 'text');
    await page.getByLabel('显示卡面', { exact: true }).check();
    assert.equal(await page.getByLabel('显示出卡日期', { exact: true }).isChecked(), false);
  } finally { await page.close(); }
});

test('UiCompactLabel duplicate short text does not break checkbox validation', async () => {
  const page = await browser.newPage();
  try {
    await page.setContent(`<article id="rel-vs-unit-score"><div class="block-head">
      <label><input aria-label="显示卡面" type="checkbox" checked />
        <span class="ui-compact-label" aria-label="显示卡面"><span class="ui-compact-label-long">显示卡面</span><span class="ui-compact-label-short">卡面</span></span>
      </label>
    </div></article>`);
    const root = page.locator('#rel-vs-unit-score');
    assert.deepEqual(await controls.validatePanelOptions(root, root, ['文字'], { id: 'rel-vs-unit-score' }), ['文字']);
  } finally { await page.close(); }
});

test('multi-view parsers enforce defaults and invalid combinations', () => {
  assert.deepEqual(controls.parseVsUnitScoreArgs([]), { view: '角色×团体', showCards: true });
  assert.deepEqual(controls.parseVsUnitScoreArgs(['角色', '花色']), { view: '角色×花色', showCards: true });
  assert.deepEqual(controls.parseVsUnitScoreArgs(['花色', '角色', '文字']), { view: '角色×花色', showCards: false });
  assert.deepEqual(controls.parseVsUnitScoreArgs(['花色', '团体']), { view: '花色×团体', showCards: true });
  assert.deepEqual(controls.parseVsUnitScoreArgs(['团体', '角色']), { view: '角色×团体', showCards: true });
  assert.deepEqual(controls.parseVsUnitScoreArgs(['角色x花色', '文字']), { view: '角色×花色', showCards: false });
  assert.throws(() => controls.parseVsUnitScoreArgs(['花色']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseVsUnitScoreArgs(['角色', '技能']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseVsUnitScoreArgs(['角色×花色', '花色×团体']), { name: 'CommandParameterError' });

  assert.deepEqual(controls.parseAttrSummaryArgs([]), { showCards: true, view: '花色×技能', latestOnly: false, rarities: ['四星'] });
  assert.deepEqual(controls.parseAttrSummaryArgs(['文字']), { showCards: false, view: '花色×技能', latestOnly: false, rarities: ['四星'] });
  assert.deepEqual(controls.parseAttrSummaryArgs(['花色', '仅最新']), { showCards: true, view: '按花色', latestOnly: true, rarities: ['四星'] });
  assert.deepEqual(controls.parseAttrSummaryArgs(['技能']), { showCards: true, view: '按技能', latestOnly: false, rarities: ['四星'] });
  assert.deepEqual(controls.parseAttrSummaryArgs(['技能', '花色']), { showCards: true, view: '花色×技能', latestOnly: false, rarities: ['四星'] });
  assert.deepEqual(controls.parseAttrSummaryArgs(['按花色', '仅最新']), { showCards: true, view: '按花色', latestOnly: true, rarities: ['四星'] });
  assert.throws(() => controls.parseAttrSummaryArgs(['文字', '花色']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseAttrSummaryArgs(['文字', '按花色']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseAttrSummaryArgs(['技能', '仅最新', '生日']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseAttrSummaryArgs(['按技能', '仅最新', '生日']), { name: 'CommandParameterError' });

  assert.deepEqual(controls.parseFestivalArgs([]), { showCards: true, view: '按年份', latestOnly: false, merge: false, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['年份']), { showCards: true, view: '按年份', latestOnly: false, merge: false, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['文字']), { showCards: false, view: '按年份', latestOnly: false, merge: false, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['星级']), { showCards: false, view: '按年份', latestOnly: false, merge: false, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['稀有度']), { showCards: false, view: '按年份', latestOnly: false, merge: false, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['合并']), { showCards: false, view: '按年份', latestOnly: false, merge: true, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['团体', '仅最新', '三星']), { showCards: true, view: '按团体', latestOnly: true, merge: false, fes: null, rarities: ['三星'] });
  assert.deepEqual(controls.parseFestivalArgs(['角色']), { showCards: true, view: '按角色', latestOnly: false, merge: false, fes: null, rarities: ['四星'] });
  assert.deepEqual(controls.parseFestivalArgs(['按团体', '仅最新', '三星']), { showCards: true, view: '按团体', latestOnly: true, merge: false, fes: null, rarities: ['三星'] });
  assert.throws(() => controls.parseFestivalArgs(['年份', '文字']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseFestivalArgs(['团体', '星级']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseFestivalArgs(['角色'], { isSingleFestival: true }), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseFestivalArgs(['按角色'], { isSingleFestival: true }), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseFestivalArgs(['年份', '三星']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseFestivalArgs(['按团体', '三星', 'FES']), { name: 'CommandParameterError' });

  const br = controls.parseBookRoundArgs(['LN', 'ick', 'miku', '3D', '歌名']);
  assert.equal(br.showSongNames, true);
  assert.equal(br.unit?.label, 'Leo/need');
  assert.equal(br.oc?.zh, '星乃一歌');
  assert.equal(br.vs, '初音未来');
  assert.equal(br.mv, '3D');
  assert.throws(() => controls.parseBookRoundArgs(['LN', 'mzk']), { name: 'CommandParameterError' });
  assert.throws(() => controls.parseBookRoundArgs(['3D', '2D']), { name: 'CommandParameterError' });
});
