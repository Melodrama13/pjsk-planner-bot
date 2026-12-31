import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createResultCache, resultCacheConfig, timeSlot } from '../src/result-cache.js';

test('result cache is off unless PJSK_RESULT_CACHE=1', () => {
  assert.equal(resultCacheConfig({}), null);
  const config = resultCacheConfig({ PJSK_RESULT_CACHE: '1', PJSK_RESULT_CACHE_SLOT_MINUTES: '30', PJSK_RESULT_CACHE_MAX_MB: '10' });
  assert.equal(config.slotMinutes, 30);
  assert.equal(config.maxBytes, 10 * 1024 * 1024);
});

test('keys change with the time slot, build and any render input', () => {
  let clock = new Date('2026-12-31T10:10:00Z');
  const cache = createResultCache({ dir: '/unused', slotMinutes: 60, now: () => clock });
  const base = { command: '烤森娃娃', buildId: 'b1', dataVersion: 'd1', jpeg: { quality: 90 } };
  const key = cache.keyFor(base);
  assert.equal(cache.keyFor({ ...base }), key, 'same inputs, same slot');
  assert.notEqual(cache.keyFor({ ...base, buildId: 'b2' }), key);
  assert.notEqual(cache.keyFor({ ...base, dataVersion: 'd2' }), key);
  assert.notEqual(cache.keyFor({ ...base, command: '烤森娃娃 文字' }), key);
  assert.notEqual(cache.keyFor({ ...base, jpeg: { quality: 94 } }), key);
  clock = new Date('2026-12-31T10:59:00Z');
  assert.equal(cache.keyFor(base), key, 'still the same hour');
  clock = new Date('2026-12-31T11:00:00Z');
  assert.notEqual(cache.keyFor(base), key, 'next hour is a new slot');
  assert.equal(timeSlot(new Date('2026-12-31T00:30:00Z'), 60) + 1, timeSlot(new Date('2026-12-31T01:30:00Z'), 60));
});

test('store, restore and size-capped pruning keep newest entries', async () => {
  const root = await mkdtemp(join(tmpdir(), 'result-cache-'));
  try {
    const dir = join(root, 'cache');
    const cache = createResultCache({ dir, maxBytes: 25 });
    const src = join(root, 'src.jpg');
    for (const [i, key] of ['a', 'b', 'c'].entries()) {
      await writeFile(src, Buffer.alloc(10, key));
      await cache.store(key, src);
      await utimes(join(dir, `${key}.jpg`), new Date(1000 + i * 1000), new Date(1000 + i * 1000));
    }
    await cache.prune();
    assert.deepEqual((await readdir(dir)).sort(), ['b.jpg', 'c.jpg'], 'oldest entry removed once over 25 bytes');
    const target = join(root, 'out.jpg');
    assert.equal(await cache.restore('c', target), true);
    assert.equal((await readFile(target)).toString(), 'cccccccccc');
    assert.equal(await cache.restore('missing', join(root, 'none.jpg')), false);
    await writeFile(join(dir, 'x.123.tmp'), 'partial');
    await utimes(join(dir, 'x.123.tmp'), new Date(0), new Date(0));
    await cache.prune();
    assert.equal((await readdir(dir)).includes('x.123.tmp'), false, 'stale temp files are cleaned');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
