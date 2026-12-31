import { createMessageAccessPolicy } from './access.js';

const normalizeGroupIds = (ids) => [...new Set(
  (Array.isArray(ids) ? ids : String(ids || '').split(/[\s,;]+/))
    .map((id) => String(id ?? '').trim())
    .filter((id) => /^\d{5,12}$/.test(id))
)].sort();

// 外部群白名单同步：定时拉取 GET url（期望 { groups: [...] }），也可通过 setGroups() 回调直接更新。
// 拉取失败时保留上一次的名单；首次拉取成功前沿用 .env 里的 BOT_GROUP_MODE / BOT_ALLOWED_GROUP_IDS。
export const createGroupSync = ({ url, env = process.env, request = fetch, log = console } = {}) => {
  let policy = createMessageAccessPolicy(env);
  let current = normalizeGroupIds(env.BOT_ALLOWED_GROUP_IDS).join(',');
  let failing = false;

  const setGroups = (ids) => {
    const normalized = normalizeGroupIds(ids);
    const nextKey = normalized.join(',');
    if (nextKey === current && policy.groupMode === 'allowlist') return false;
    policy = createMessageAccessPolicy({
      ...env,
      BOT_GROUP_MODE: 'allowlist',
      BOT_ALLOWED_GROUP_IDS: nextKey,
    });
    current = nextKey;
    log.log(`Allowed groups updated: ${normalized.length} group(s).`);
    return true;
  };

  const refresh = async () => {
    if (!url) return false;
    try {
      const response = await request(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data?.groups)) throw new Error('missing groups');
      if (failing) log.log('Group list source is back.');
      failing = false;
      return setGroups(data.groups);
    } catch (error) {
      if (!failing) log.warn(`Group list refresh failed, keeping the last list: ${error.message}`);
      failing = true;
      return false;
    }
  };

  const accessPolicy = new Proxy({}, { get: (_target, key) => policy[key] });
  return { accessPolicy, refresh, setGroups, groups: () => current };
};
