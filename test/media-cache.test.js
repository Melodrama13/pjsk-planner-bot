import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createLocalMediaHandler } from '../src/media-cache.js';

const makeRoute = (url) => {
  const result = { fulfilled: null, continued: false };
  return {
    result,
    route: {
      request: () => ({ url: () => url }),
      fulfill: async (payload) => { result.fulfilled = payload; },
      continue: async () => { result.continued = true; },
    },
  };
};

test('local media cache saves missing images atomically and serves hits from disk', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pjsk-media-cache-'));
  try {
    const stats = { enabled: true, hits: 0, misses: 0, saved: 0, root: dir, autoSave: true };
    const fakeBytes = Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8Lfake', 'latin1');
    let fetchCalls = 0;
    const handler = createLocalMediaHandler({
      mediaRoot: dir,
      autoSave: true,
      stats,
      fetchImpl: async () => {
        fetchCalls += 1;
        return {
          ok: true,
          headers: { get: (k) => (k.toLowerCase() === 'content-type' ? 'image/webp' : '') },
          arrayBuffer: async () => fakeBytes,
        };
      },
    });

    const first = makeRoute('https://cdn.example.com/cards/001ick/card123.webp?_cors=1');
    await handler(first.route);
    assert.equal(fetchCalls, 1);
    assert.equal(stats.misses, 1);
    assert.equal(stats.saved, 1);
    assert.equal(first.result.fulfilled?.status, 200);
    assert.deepEqual(first.result.fulfilled?.body, fakeBytes);
    assert.deepEqual(await readFile(join(dir, 'cards', '001ick', 'card123.webp')), fakeBytes);

    const second = makeRoute('https://cdn.example.com/cards/001ick/card123.webp');
    await handler(second.route);
    assert.equal(fetchCalls, 1);
    assert.equal(stats.hits, 1);
    assert.equal(second.result.fulfilled?.status, 200);
    assert.equal(second.result.fulfilled?.path, join(dir, 'cards', '001ick', 'card123.webp'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('local media cache skips writing non-image responses and blocks path traversal', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'pjsk-media-cache-'));
  try {
    const stats = { enabled: true, hits: 0, misses: 0, saved: 0, root: dir, autoSave: true };
    const handler = createLocalMediaHandler({
      mediaRoot: dir,
      autoSave: true,
      stats,
      fetchImpl: async () => ({
        ok: true,
        headers: { get: () => 'text/html' },
        arrayBuffer: async () => Buffer.from('<html>404</html>'),
      }),
    });

    const badMime = makeRoute('https://cdn.example.com/songs/song_999.webp');
    await handler(badMime.route);
    assert.equal(badMime.result.continued, true);
    assert.equal(stats.saved, 0);
    await assert.rejects(stat(join(dir, 'songs', 'song_999.webp')));

    const traversal = makeRoute('https://cdn.example.com/cards/%2e%2e/%2e%2e/secret.webp');
    await handler(traversal.route);
    assert.equal(traversal.result.continued, true);
    assert.equal(stats.saved, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
