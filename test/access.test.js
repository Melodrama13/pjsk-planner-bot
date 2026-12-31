import assert from 'node:assert/strict';
import test from 'node:test';
import { createMessageAccessPolicy, extractIncomingCommandText } from '../src/access.js';
import { isKnownCommandNamespace } from '../src/commands.js';

const groupEvent = (userId = 1, groupId = 10, role = 'member') => ({
  post_type: 'message',
  message_type: 'group',
  user_id: userId,
  group_id: groupId,
  sender: { role },
});

const privateEvent = (userId = 1) => ({
  post_type: 'message',
  message_type: 'private',
  user_id: userId,
});

test('admin privilege comes only from the QQ whitelist', () => {
  const policy = createMessageAccessPolicy({ BOT_ADMIN_USER_IDS: '10001, 10002' });
  assert.equal(policy.isAdmin(groupEvent(10001)), true);
  assert.equal(policy.isAdmin(groupEvent(9, 10, 'owner')), false);
  assert.equal(policy.canRunDebugCommand(groupEvent(10002)), true);
  assert.equal(policy.canRunDebugCommand(privateEvent(10002)), false);
});

test('debug mode accepts only the dedicated debug group', () => {
  const policy = createMessageAccessPolicy({
    BOT_ADMIN_USER_IDS: '10001',
    BOT_DEBUG_GROUP_ID: '999999999',
    BOT_DEBUG_MODE: '1',
    BOT_PRIVATE_MODE: 'all',
  });
  assert.equal(policy.canHandleMessage(groupEvent(9, 999999999)), true);
  assert.equal(policy.canHandleMessage(groupEvent(9, 123)), false);
  assert.equal(policy.canHandleMessage(privateEvent(10001)), false);
  assert.equal(policy.canRunDebugCommand(groupEvent(10001, 999999999)), true);
  assert.equal(policy.canRunDebugCommand(groupEvent(10001, 123)), false);
});

test('normal group modes support all, allowlist, and disabled', () => {
  assert.equal(createMessageAccessPolicy({}).canHandleMessage(groupEvent()), true);
  const allowlist = createMessageAccessPolicy({
    BOT_GROUP_MODE: 'allowlist',
    BOT_ALLOWED_GROUP_IDS: '10',
  });
  assert.equal(allowlist.canHandleMessage(groupEvent(1, 10)), true);
  assert.equal(allowlist.canHandleMessage(groupEvent(1, 11)), false);

  const disabled = createMessageAccessPolicy({
    BOT_GROUP_MODE: 'disabled',
    BOT_DEBUG_GROUP_ID: '99',
  });
  assert.equal(disabled.canHandleMessage(groupEvent(1, 10)), false);
  assert.equal(disabled.canHandleMessage(groupEvent(1, 99)), true);
});

test('private modes support disabled, admins, allowlist, and all', () => {
  assert.equal(createMessageAccessPolicy({}).canHandleMessage(privateEvent()), false);

  const admins = createMessageAccessPolicy({
    BOT_ADMIN_USER_IDS: '7',
    BOT_PRIVATE_MODE: 'admins',
  });
  assert.equal(admins.canHandleMessage(privateEvent(7)), true);
  assert.equal(admins.canHandleMessage(privateEvent(8)), false);

  const allowlist = createMessageAccessPolicy({
    BOT_ADMIN_USER_IDS: '7',
    BOT_ALLOWED_PRIVATE_USER_IDS: '8',
    BOT_PRIVATE_MODE: 'allowlist',
  });
  assert.equal(allowlist.canHandleMessage(privateEvent(7)), true);
  assert.equal(allowlist.canHandleMessage(privateEvent(8)), true);
  assert.equal(allowlist.canHandleMessage(privateEvent(9)), false);

  assert.equal(createMessageAccessPolicy({ BOT_PRIVATE_MODE: 'all' }).canHandleMessage(privateEvent(9)), true);
});

test('only commands belonging to this bot claim the slash namespace', () => {
  assert.equal(isKnownCommandNamespace('阶梯'), true);
  assert.equal(isKnownCommandNamespace('阶梯 错误'), true);
  assert.equal(isKnownCommandNamespace('日挑 ick'), true);
  assert.equal(isKnownCommandNamespace('双人曲 文字'), true);
  assert.equal(isKnownCommandNamespace('状态 错误'), true);
  assert.equal(isKnownCommandNamespace('其他机器人命令'), false);
  assert.equal(isKnownCommandNamespace('阶梯表'), false);
  assert.equal(isKnownCommandNamespace(''), false);
});

test('extractIncomingCommandText strips leading replies globally and leading ats only for relay bots', () => {
  assert.equal(extractIncomingCommandText({ raw_message: '  /四星数   WL3  ' }), '/四星数 WL3');
  assert.equal(extractIncomingCommandText({ raw_message: '[CQ:reply,id=123] /查先例 未出男装' }), '/查先例 未出男装');
  assert.equal(extractIncomingCommandText({ raw_message: '[CQ:at,qq=10001] /查先例 未出男装' }), '[CQ:at,qq=10001] /查先例 未出男装');
  assert.equal(
    extractIncomingCommandText({ raw_message: '[CQ:reply,id=9][CQ:at,qq=10001] /查先例 期间 项目=同团四星' }, { allowLeadingAt: true }),
    '/查先例 期间 项目=同团四星',
  );
  assert.equal(
    extractIncomingCommandText({ raw_message: '你好 [CQ:at,qq=10001] /四星数' }, { allowLeadingAt: true }),
    '你好 [CQ:at,qq=10001] /四星数',
  );

  const policy = createMessageAccessPolicy({ BOT_RELAY_USER_IDS: '20001, 20002' });
  assert.equal(policy.isRelayUser(groupEvent(20001)), true);
  assert.equal(policy.isRelayUser(groupEvent(99999)), false);
});
