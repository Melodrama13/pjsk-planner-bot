import { createHash, randomBytes } from 'node:crypto';
import { copyFile, mkdir, readdir, rename, stat, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';

// 成品图缓存：同一指令在同一网站版本、同一数据版本、同一时间段内直接复用上次的 JPEG，省掉整次渲染。
// 时间段（默认 60 分钟，按本地时钟对齐）防止「距今 N 天」「14:00 上线」这类随时间变化的内容长期过期。
// 默认关闭：PJSK_RESULT_CACHE=1 开启。
export const resultCacheConfig = (env = process.env) => {
  if (String(env.PJSK_RESULT_CACHE ?? '0').trim() !== '1') return null;
  const minutes = Number.parseInt(env.PJSK_RESULT_CACHE_SLOT_MINUTES ?? '60', 10);
  const maxMb = Number.parseInt(env.PJSK_RESULT_CACHE_MAX_MB ?? '300', 10);
  return {
    dir: resolve(String(env.PJSK_RESULT_CACHE_DIR || '').trim() || join('exports', 'result-cache')),
    slotMinutes: Number.isFinite(minutes) && minutes > 0 ? Math.min(minutes, 24 * 60) : 60,
    maxBytes: (Number.isFinite(maxMb) && maxMb > 0 ? maxMb : 300) * 1024 * 1024,
  };
};

/** 本地时钟下的时间段编号（时区按整小时偏移时，60 分钟一段就是整点切换）。 */
export const timeSlot = (date, slotMinutes) => {
  const localMinutes = Math.floor(date.getTime() / 60_000) - date.getTimezoneOffset();
  return Math.floor(localMinutes / slotMinutes);
};

export const resultCacheKey = (parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 40);

export const createResultCache = ({ dir, slotMinutes = 60, maxBytes = 300 * 1024 * 1024, now = () => new Date() }) => {
  const fileFor = (key) => join(dir, `${key}.jpg`);
  return {
    dir,
    keyFor: (parts) => resultCacheKey({ ...parts, slot: timeSlot(now(), slotMinutes), slotMinutes }),
    /** 命中则把缓存复制到 targetPath（调用方发送后会删掉 targetPath，缓存本身不受影响）。 */
    async restore(key, targetPath) {
      try {
        await copyFile(fileFor(key), targetPath);
        return true;
      } catch {
        return false;
      }
    },
    async store(key, sourcePath) {
      await mkdir(dir, { recursive: true });
      const tmp = join(dir, `${key}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
      try {
        await copyFile(sourcePath, tmp);
        await rename(tmp, fileFor(key));
      } catch (error) {
        await unlink(tmp).catch(() => {});
        throw error;
      }
      await this.prune();
    },
    /** 超过上限时从最旧的开始删；残留的 .tmp 超过 10 分钟也清掉。 */
    async prune() {
      const entries = [];
      for (const name of await readdir(dir).catch(() => [])) {
        const file = join(dir, name);
        const info = await stat(file).catch(() => null);
        if (!info?.isFile()) continue;
        if (name.endsWith('.tmp')) {
          if (Date.now() - info.mtimeMs > 10 * 60_000) await unlink(file).catch(() => {});
          continue;
        }
        if (name.endsWith('.jpg')) entries.push({ file, size: info.size, mtime: info.mtimeMs });
      }
      let total = entries.reduce((sum, entry) => sum + entry.size, 0);
      for (const entry of entries.sort((a, b) => a.mtime - b.mtime)) {
        if (total <= maxBytes) break;
        await unlink(entry.file).catch(() => {});
        total -= entry.size;
      }
    },
  };
};
