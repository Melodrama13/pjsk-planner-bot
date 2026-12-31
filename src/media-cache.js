import { mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { resolveMediaPath, writeMediaAtomic } from './media-sync.js';

const MEDIA_ROUTE_PATTERN = /\/(?:cards|songs)\/[^?#]+\.webp(?:\?.*)?$/i;
const DEFAULT_FETCH_TIMEOUT_MS = 20_000;

const isDirectory = async (targetPath) => {
  try {
    return (await stat(targetPath)).isDirectory();
  } catch {
    return false;
  }
};

export const isAutoSaveEnabled = (options = {}, env = process.env) => {
  if (typeof options.autoSaveLocalMedia === 'boolean') return options.autoSaveLocalMedia;
  const raw = String(env.PJSK_LOCAL_MEDIA_AUTO_SAVE ?? '').trim().toLowerCase();
  if (raw === '0' || raw === 'false' || raw === 'no' || raw === 'off') return false;
  return true;
};

export const resolveLocalMediaRoot = async (options = {}, env = process.env) => {
  const configured = String(options.localMediaRoot ?? env.PJSK_LOCAL_MEDIA_ROOT ?? '').trim();
  const autoSave = isAutoSaveEnabled(options, env);
  if (configured) {
    const resolved = resolve(configured);
    if (autoSave) {
      await Promise.all([
        mkdir(resolve(resolved, 'cards'), { recursive: true }),
        mkdir(resolve(resolved, 'songs'), { recursive: true }),
      ]);
      return resolved;
    }
    const [hasCards, hasSongs] = await Promise.all([
      isDirectory(resolve(resolved, 'cards')),
      isDirectory(resolve(resolved, 'songs')),
    ]);
    return hasCards && hasSongs ? resolved : '';
  }

  const candidate = resolve('..', 'pjsk-planner', 'public');
  const [hasCards, hasSongs] = await Promise.all([
    isDirectory(resolve(candidate, 'cards')),
    isDirectory(resolve(candidate, 'songs')),
  ]);
  return hasCards && hasSongs ? candidate : '';
};

const extractMediaRelativePath = (requestUrl) => {
  const url = new URL(requestUrl);
  const markerIndex = url.pathname.search(/\/(?:cards|songs)\//i);
  if (markerIndex < 0) return '';
  return decodeURIComponent(url.pathname.slice(markerIndex + 1));
};

const fetchRemoteMedia = async (url, fetchImpl, timeoutMs) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response?.ok) return null;
    const contentType = String(response.headers?.get?.('content-type') || '').trim();
    if (!/^image\//i.test(contentType)) return null;
    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length) return null;
    return { buffer, contentType };
  } finally {
    clearTimeout(timer);
  }
};

export const createLocalMediaHandler = ({
  mediaRoot,
  autoSave = true,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
  stats = { enabled: true, hits: 0, misses: 0, saved: 0, root: mediaRoot },
}) => {
  const normalizedRoot = resolve(mediaRoot);

  return async (route) => {
    const requestUrl = route.request().url();
    let relativePath = '';
    let filePath = null;
    try {
      relativePath = extractMediaRelativePath(requestUrl);
      filePath = relativePath ? resolveMediaPath(normalizedRoot, relativePath) : null;
    } catch {
      filePath = null;
    }
    if (!filePath) {
      stats.misses += 1;
      await route.continue();
      return;
    }

    try {
      const file = await stat(filePath);
      if (file.isFile() && file.size > 0) {
        stats.hits += 1;
        await route.fulfill({
          status: 200,
          path: filePath,
          headers: {
            'content-type': 'image/webp',
            'access-control-allow-origin': '*',
            'cache-control': 'public, max-age=31536000, immutable',
          },
        });
        return;
      }
    } catch {
      // Cache miss; fall through to optional read-through fetch.
    }

    stats.misses += 1;
    if (autoSave && typeof fetchImpl === 'function') {
      try {
        const fetched = await fetchRemoteMedia(requestUrl, fetchImpl, timeoutMs);
        if (fetched) {
          const saved = await writeMediaAtomic(normalizedRoot, relativePath, fetched.buffer).catch(() => false);
          if (saved) stats.saved += 1;
          await route.fulfill({
            status: 200,
            body: fetched.buffer,
            headers: {
              'content-type': fetched.contentType,
              'access-control-allow-origin': '*',
              'cache-control': 'public, max-age=31536000, immutable',
            },
          });
          return;
        }
      } catch {
        // Never write corrupt files or break rendering on fetch failure.
      }
    }

    await route.continue();
  };
};

export const installLocalMediaRouting = async (context, options = {}, statsTarget = null) => {
  const mediaRoot = await resolveLocalMediaRoot(options);
  const autoSave = isAutoSaveEnabled(options);
  const stats = statsTarget || { enabled: false, hits: 0, misses: 0, saved: 0, root: '', autoSave: false };
  if (!mediaRoot) {
    Object.assign(stats, { enabled: false, hits: 0, misses: 0, saved: 0, root: '', autoSave: false });
    return stats;
  }
  Object.assign(stats, { enabled: true, hits: 0, misses: 0, saved: 0, root: mediaRoot, autoSave });
  const handler = createLocalMediaHandler({ mediaRoot, autoSave, fetchImpl: options.fetchImpl, stats });
  await context.route(MEDIA_ROUTE_PATTERN, handler);
  return stats;
};
