import { randomBytes } from 'node:crypto';
import { mkdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

export const DEFAULT_ASSET_BASE_URL = 'https://pub-7686b7655bb6415da2e3b3030ceee7aa.r2.dev';
// Keep aligned with pjsk-planner/src/utils/cardImageVariants.js.
export const AFTER_TRAINING_ONLY_CARD_IDS = [1167, 1458, 1459, 1460, 1461, 1462, 1463];

export const isWebp = (bytes) => Buffer.isBuffer(bytes) && bytes.length > 12
  && bytes.toString('latin1', 0, 4) === 'RIFF'
  && bytes.toString('latin1', 8, 12) === 'WEBP';

export const resolveMediaPath = (root, relPath) => {
  const rel = String(relPath || '');
  if (!/^(?:cards|songs)\/[^\\]+\.webp$/i.test(rel) || rel.split('/').some((part) => part === '..' || part === '')) {
    return null;
  }
  const base = resolve(root);
  const file = resolve(base, rel.replace(/\//g, sep));
  const prefix = base.endsWith(sep) ? base : `${base}${sep}`;
  return file.startsWith(prefix) ? file : null;
};

export const writeMediaAtomic = async (root, relPath, bytes) => {
  const file = resolveMediaPath(root, relPath);
  if (!file || !isWebp(bytes)) return false;
  await mkdir(dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    await writeFile(tmp, bytes);
    try {
      await rename(tmp, file);
    } catch (error) {
      const existing = await stat(file).catch(() => null);
      if (existing?.isFile() && existing.size > 0) {
        await unlink(tmp).catch(() => {});
        return false;
      }
      throw error;
    }
    return true;
  } catch (error) {
    await unlink(tmp).catch(() => {});
    throw error;
  }
};

const parseDay = (value) => String(value || '').trim().match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T](\d{1,2})(?::(\d{1,2}))?)?$/);

export const expectedMediaPaths = ({ cards, characters, songs, now = new Date() }) => {
  const folders = new Map();
  for (const character of Array.isArray(characters) ? characters : []) {
    const id = Number(character?.id);
    const abbr = String(character?.en_abbr || '').trim().toLowerCase();
    if (!Number.isFinite(id) || id <= 0 || !abbr) continue;
    const folder = `${String(Math.trunc(id)).padStart(3, '0')}${abbr}`;
    [character?.zh_name, character?.ja_name,
      `${String(character?.first_name || '').trim()}${String(character?.given_name || '').trim()}`]
      .map((name) => String(name || '').trim())
      .filter(Boolean)
      .forEach((name) => folders.set(name, folder));
  }
  const cardReleased = (card) => {
    const m = parseDay(card?.Date || card?.date);
    if (!m) return true;
    const birthday = String(card?.Type || card?.type || '').trim().toLowerCase() === 'birthday';
    return now.getTime() >= new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), birthday ? 0 : 14).getTime();
  };
  const songReleased = (song) => {
    const m = parseDay(song?.releaseDate);
    if (!m) return true;
    const gate = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0));
    return now.getTime() >= gate.getTime() - 60 * 60 * 1000;
  };
  const paths = new Set();
  const trainedOnly = new Set(AFTER_TRAINING_ONLY_CARD_IDS);
  for (const card of Array.isArray(cards) ? cards : []) {
    if (!cardReleased(card)) continue;
    const id = Number(card?.CardID);
    const folder = folders.get(String(card?.Name || '').trim());
    if (!Number.isFinite(id) || id <= 0 || !folder) continue;
    const base = `cards/${folder}/card${Math.trunc(id)}`;
    if (!trainedOnly.has(id)) paths.add(`${base}.webp`);
    const rarity = Number(card?.Rarity);
    if (trainedOnly.has(id) || (Number.isFinite(rarity) && rarity >= 3)) paths.add(`${base}_t.webp`);
  }
  for (const song of Array.isArray(songs) ? songs : []) {
    const id = Number(song?.id);
    if (Number.isFinite(id) && id > 0 && songReleased(song)) {
      paths.add(`songs/song_${String(Math.trunc(id)).padStart(3, '0')}.webp`);
    }
  }
  return [...paths];
};

const fileExists = (file) => stat(file).then((s) => s.isFile() && s.size > 0, () => false);
const withSlash = (url) => (url.endsWith('/') ? url : `${url}/`);

export const syncMissingMedia = async ({
  root,
  siteUrl,
  assetBaseUrl = DEFAULT_ASSET_BASE_URL,
  dataVersion = '',
  request = fetch,
  concurrency = 4,
  now = new Date(),
}) => {
  const readJson = async (name) => {
    const url = new URL(`data/${name}.json`, withSlash(siteUrl));
    if (dataVersion) url.searchParams.set('v', dataVersion);
    const response = await request(url, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`${name}.json HTTP ${response.status}`);
    return response.json();
  };
  const [cards, characters, songs] = await Promise.all(['pjsk_cards', 'pjsk_characters', 'pjsk_songs'].map(readJson));
  const expected = expectedMediaPaths({ cards, characters, songs, now });
  const missing = [];
  for (const rel of expected) {
    const file = resolveMediaPath(root, rel);
    if (file && !(await fileExists(file))) missing.push(rel);
  }
  const result = { expected: expected.length, missing: missing.length, added: 0, notFound: 0, failed: 0, failedPaths: [] };
  let cursor = 0;
  const worker = async () => {
    while (cursor < missing.length) {
      const rel = missing[cursor++];
      try {
        const response = await request(new URL(rel, withSlash(assetBaseUrl)), { signal: AbortSignal.timeout(30_000) });
        if (response.status === 404) {
          result.notFound += 1;
          continue;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = Buffer.from(await response.arrayBuffer());
        if (await writeMediaAtomic(root, rel, bytes)) result.added += 1;
        else throw new Error('not a webp');
      } catch {
        result.failed += 1;
        if (result.failedPaths.length < 5) result.failedPaths.push(rel);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(concurrency, missing.length)) }, worker));
  return result;
};

export const createMediaSync = ({
  root,
  siteUrl,
  assetBaseUrl = DEFAULT_ASSET_BASE_URL,
  intervalMs = 5 * 60_000,
  request = fetch,
  log = console,
  onResult = () => {},
}) => {
  let lastVersion = null;
  let running = null;
  let timer = null;
  const check = async () => {
    if (running) return running;
    running = (async () => {
      try {
        const url = new URL('version.json', withSlash(siteUrl));
        url.searchParams.set('_bot_media', String(Date.now()));
        const response = await request(url, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
        if (!response.ok) throw new Error(`version.json HTTP ${response.status}`);
        const version = String((await response.json())?.publicDataVersion || '').trim();
        if (!version || version === lastVersion) return null;
        const result = await syncMissingMedia({ root, siteUrl, assetBaseUrl, dataVersion: version, request });
        if (!result.failed) lastVersion = version;
        log.log(`Local media sync (${version}): ${result.added} added, ${result.missing - result.added} still missing`
          + ` (${result.notFound} not on R2, ${result.failed} failed) of ${result.expected}.`);
        onResult({ version, ...result });
        return result;
      } catch (error) {
        log.warn(`Local media sync failed: ${error.message}`);
        return null;
      } finally {
        running = null;
      }
    })();
    return running;
  };
  return {
    check,
    start() {
      if (timer) return;
      void check();
      timer = setInterval(() => void check(), intervalMs);
      timer.unref?.();
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
};
