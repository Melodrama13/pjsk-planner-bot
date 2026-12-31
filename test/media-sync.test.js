import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createMediaSync,
  expectedMediaPaths,
  resolveMediaPath,
  syncMissingMedia,
  writeMediaAtomic,
} from '../src/media-sync.js';

const webp = (tag = 'x') => Buffer.concat([Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8L', 'latin1'), Buffer.from(tag)]);
const tempRoot = async () => {
  const root = await mkdtemp(join(tmpdir(), 'pjsk-media-sync-'));
  await mkdir(join(root, 'cards'));
  await mkdir(join(root, 'songs'));
  return root;
};
const allFiles = async (root) => (await readdir(root, { recursive: true })).map((p) => p.replace(/\\/g, '/')).sort();

const characters = [
  { id: 1, en_abbr: 'ick', zh_name: '星乃一歌' },
  { id: 21, en_abbr: 'miku', zh_name: '初音未来' },
];
const cards = [
  { CardID: '1', Name: '星乃一歌', Rarity: '4', Type: 'normal', Date: '2020/9/30' },
  { CardID: '2', Name: '星乃一歌', Rarity: '2', Type: 'normal', Date: '2020/9/30' },
  { CardID: '1167', Name: '初音未来', Rarity: '4', Type: 'collab', Date: '2024/1/1' },
  { CardID: '9999', Name: '星乃一歌', Rarity: '4', Type: 'normal', Date: '2099/1/1' },
];
const songs = [{ id: 1, releaseDate: '2020/9/30' }, { id: 2, releaseDate: '2099/1/1' }];
const now = new Date('2026-12-31T12:00:00');

test('resolveMediaPath blocks traversal and non-webp paths', () => {
  for (const bad of ['cards/../../etc/passwd.webp', '../cards/x.webp', 'data/x.webp', 'cards/001ick/card1.png', 'cards//x.webp', '/cards/x.webp']) {
    assert.equal(resolveMediaPath('/srv/media', bad), null, bad);
  }
  assert.ok(resolveMediaPath('/srv/media', 'cards/001ick/card1.webp'));
});

test('writeMediaAtomic rejects non-webp bytes and leaves no temp files', async () => {
  const root = await tempRoot();
  try {
    assert.equal(await writeMediaAtomic(root, 'cards/001ick/card1.webp', webp()), true);
    assert.equal(await writeMediaAtomic(root, 'cards/001ick/card2.webp', Buffer.from('<html>404</html>')), false);
    assert.deepEqual(await allFiles(root), ['cards', 'cards/001ick', 'cards/001ick/card1.webp', 'songs']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('expectedMediaPaths matches released website media rules', () => {
  assert.deepEqual(expectedMediaPaths({ cards, characters, songs, now }).sort(), [
    'cards/001ick/card1.webp',
    'cards/001ick/card1_t.webp',
    'cards/001ick/card2.webp',
    'cards/021miku/card1167_t.webp',
    'songs/song_001.webp',
  ]);
});

const fakeSite = (assets) => {
  const request = async (url) => {
    const href = String(url);
    if (href.includes('/data/pjsk_cards.json')) return Response.json(cards);
    if (href.includes('/data/pjsk_characters.json')) return Response.json(characters);
    if (href.includes('/data/pjsk_songs.json')) return Response.json(songs);
    const rel = new URL(href).pathname.slice(1);
    if (assets[rel] === 'error') throw new Error('network down');
    return assets[rel] ? new Response(assets[rel]) : new Response('missing', { status: 404 });
  };
  return { request };
};

test('syncMissingMedia downloads only missing files and createMediaSync retries on failure', async () => {
  const root = await tempRoot();
  try {
    await writeMediaAtomic(root, 'cards/001ick/card1.webp', webp('old'));
    let version = 'v1';
    const assets = {
      'cards/001ick/card1_t.webp': 'error',
      'cards/001ick/card2.webp': webp('2'),
      'songs/song_001.webp': webp('s'),
    };
    const site = fakeSite(assets);
    const request = async (url) => (String(url).includes('version.json') ? Response.json({ publicDataVersion: version }) : site.request(url));
    const results = [];
    const sync = createMediaSync({
      root,
      siteUrl: 'https://site.example',
      assetBaseUrl: 'https://r2.example',
      request,
      log: { log() {}, warn() {} },
      onResult: (r) => results.push(r),
    });

    const first = await sync.check();
    assert.equal(first.failed, 1);
    assert.equal(first.notFound, 1);
    assert.equal((await readFile(join(root, 'cards/001ick/card1.webp'))).toString('latin1').endsWith('old'), true);

    assets['cards/001ick/card1_t.webp'] = webp('t');
    const second = await sync.check();
    assert.equal(second.added, 1);
    assert.equal(second.failed, 0);

    assert.equal(await sync.check(), null);
    version = 'v2';
    assert.ok(await sync.check());
    assert.equal(results.length, 3);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
