import test from 'node:test';
import assert from 'node:assert/strict';
import { createGroupSync } from '../src/group-sync.js';

const group = (id) => ({ post_type: 'message', message_type: 'group', group_id: id, user_id: 1 });
const quiet = { log() {}, warn() {} };
const env = { BOT_GROUP_MODE: 'allowlist', BOT_ALLOWED_GROUP_IDS: '100000001', BOT_PRIVATE_MODE: 'disabled' };

test('group list syncs from URL, supports callback setGroups, and retains last list on failure', async () => {
  let reply = { groups: ['100000001', '123456789'] };
  const sync = createGroupSync({
    url: 'http://main-bot/pjsk/groups',
    env,
    log: quiet,
    request: async () => {
      if (reply instanceof Error) throw reply;
      return Response.json(reply);
    },
  });
  const policy = sync.accessPolicy;
  assert.equal(policy.canHandleMessage(group(123456789)), false);
  assert.equal(policy.canHandleMessage(group(100000001)), true);

  assert.equal(await sync.refresh(), true);
  assert.equal(policy.canHandleMessage(group(123456789)), true);
  assert.equal(await sync.refresh(), false);

  reply = new Error('main bot restarting');
  assert.equal(await sync.refresh(), false);
  assert.equal(policy.canHandleMessage(group(123456789)), true);

  assert.equal(sync.setGroups(['200000002', 'bad-id']), true);
  assert.equal(policy.canHandleMessage(group(200000002)), true);
  assert.equal(policy.canHandleMessage(group(123456789)), false);
});

test('without URL the .env allowlist remains active', async () => {
  const sync = createGroupSync({ env, log: quiet, request: assert.fail });
  assert.equal(await sync.refresh(), false);
  assert.equal(sync.accessPolicy.canHandleMessage(group(100000001)), true);
  assert.equal(sync.accessPolicy.canHandleMessage(group(999999999)), false);
});
