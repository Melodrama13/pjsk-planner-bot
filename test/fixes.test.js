import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAttrSummaryArgs,
  parseBookRoundArgs,
  parseFestivalArgs,
  parseVsUnitScoreArgs,
  pickDynamicTarget,
  quoteUserArgs,
} from '../src/planner-controls.js';
import {
  parseEventDetailsArgs,
  parseEventRecordsArgs,
  parsePrecedentSearchArgs,
} from '../src/precedent-controls.js';
import {
  buildSinglePanelUrl,
  isNetworkDiagnosticsEnabled,
  parseExportScale,
  parseRenderTimeoutMs,
  parseSinglePanelWidth,
} from '../src/renderer.js';

const lineup = [
  { id: 'lineup-card-an', key: 'an', name: '白石杏' },
  { id: 'lineup-card-toya', key: 'toya', name: '青柳冬弥' },
  { id: 'lineup-card-mfy', key: 'mfy', name: '朝比奈真冬' },
  { id: 'lineup-card-rin', key: 'rin', name: '镜音铃' },
  { id: 'lineup-card-len', key: 'len', name: '镜音连' },
];

test('pickDynamicTarget prioritizes exact match and canonical character marks/aliases', () => {
  assert.equal(pickDynamicTarget(lineup, 'TOYA').match.id, 'lineup-card-toya');
  assert.equal(pickDynamicTarget(lineup, '冬').match.id, 'lineup-card-toya');
  assert.equal(pickDynamicTarget(lineup, '冬弥').match.id, 'lineup-card-toya');
  assert.equal(pickDynamicTarget(lineup, '马').match.id, 'lineup-card-mfy');
  assert.equal(pickDynamicTarget(lineup, '真冬').match.id, 'lineup-card-mfy');
  assert.equal(pickDynamicTarget(lineup, '白石杏').match.id, 'lineup-card-an');
  const kagamine = pickDynamicTarget(lineup, '镜音');
  assert.equal(kagamine.match, null);
  assert.deepEqual(kagamine.ambiguous.map((item) => item.key), ['rin', 'len']);
  assert.deepEqual(pickDynamicTarget(lineup, 'xyz'), { match: null, ambiguous: [] });
});

test('quoteUserArgs truncates and escapes URL-like punctuation', () => {
  assert.equal(quoteUserArgs(['WL3', '乱写']), 'WL3、乱写');
  assert.equal(quoteUserArgs('a.com/b:80@x'), 'a．com／b：80＠x');
  assert.equal(quoteUserArgs('一二三四五六七八九十一二三四'), '一二三四五六七八九十一二…');
  assert.equal(quoteUserArgs(['1', '2', '3', '4', '5', '6', '7']), '1、2、3、4、5等7项');
});

test('single-panel width, renderTimeout and CDP diagnostics flags work as expected', () => {
  assert.equal(parseSinglePanelWidth(''), undefined);
  assert.equal(parseSinglePanelWidth('0'), null);
  assert.equal(parseSinglePanelWidth('none'), null);
  assert.equal(parseSinglePanelWidth('1125'), 1125);
  assert.throws(() => parseSinglePanelWidth('200'), { name: 'CommandParameterError' });

  assert.equal(parseRenderTimeoutMs(''), null);
  assert.equal(parseRenderTimeoutMs('60000'), 60000);
  assert.throws(() => parseRenderTimeoutMs('1000'), { name: 'CommandParameterError' });

  assert.equal(isNetworkDiagnosticsEnabled({}), false);
  assert.equal(isNetworkDiagnosticsEnabled({ networkDiagnostics: true }), true);

  const url = new URL(buildSinglePanelUrl('https://pjsk-planner.pages.dev', 'b1', {
    panel: 'panel-year',
    scale: 1.5,
    width: 1125,
    renderTimeout: 60000,
  }));
  assert.equal(url.searchParams.get('width'), '1125');
  assert.equal(url.searchParams.get('renderTimeout'), '60000');
});

test('parameter error messages never echo raw user input', () => {
  const sentinels = ['ECHO_PROBE_9999', 'evil.com/test'];
  for (const s of sentinels) {
    const checks = [
      () => parseVsUnitScoreArgs([s]),
      () => parseAttrSummaryArgs([s]),
      () => parseFestivalArgs([s]),
      () => parseBookRoundArgs([s]),
      () => parseEventDetailsArgs([s]),
      () => parseEventRecordsArgs([s]),
      () => parsePrecedentSearchArgs([s]),
      () => parsePrecedentSearchArgs(['未出男装', s]),
      () => parsePrecedentSearchArgs(['间隔纪录', s]),
      () => parsePrecedentSearchArgs(['五色补齐', s]),
      () => parsePrecedentSearchArgs(['花色四星', s]),
      () => parsePrecedentSearchArgs(['技能首张', s]),
      () => parsePrecedentSearchArgs(['连续', '四星', s]),
      () => parsePrecedentSearchArgs(['达成', s]),
      () => parsePrecedentSearchArgs(['达成', `${s}=1`]),
      () => parsePrecedentSearchArgs(['达成', `项目=${s}`]),
      () => parsePrecedentSearchArgs(['达成', `条件=${s}`]),
      () => parsePrecedentSearchArgs(['连续', `${s}=1`]),
      () => parsePrecedentSearchArgs(['连续', `项目=${s}`]),
      () => parsePrecedentSearchArgs(['期间', `项目=${s}`]),
      () => parsePrecedentSearchArgs(['期间', `时段=${s}`]),
      () => parsePrecedentSearchArgs(['sekaiv四星', s]),
      () => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', `附属团=${s}`]),
      () => parsePrecedentSearchArgs(['期间', '项目=sekaiv四星', `虚拟歌手=${s}`]),
      () => parsePrecedentSearchArgs(['配置', `卡=${s}`]),
      () => parsePrecedentSearchArgs(['配置', '卡=无', `卡=${s}`]),
      () => parsePrecedentSearchArgs(['配置', `${s}=1`]),
      () => parsePrecedentSearchArgs(['达成', `依据=${s}`]),
      () => parsePrecedentSearchArgs(['未出男装', `依据=${s}`]),
      () => parseExportScale(s),
      () => parseSinglePanelWidth(s),
      () => parseRenderTimeoutMs(s),
    ];
    for (const run of checks) {
      assert.throws(run, (error) => {
        assert.equal(error.name, 'CommandParameterError');
        assert.equal(error.message.includes(s), false, `leaked ${s} in: ${error.message}`);
        return true;
      });
    }
  }
});
