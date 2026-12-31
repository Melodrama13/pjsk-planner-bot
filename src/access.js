const parseIdSet = (value) => new Set(String(value || '')
  .split(/[\s,;]+/)
  .map((item) => item.trim())
  .filter(Boolean));

const normalizeMode = (value, supported, fallback) => {
  const mode = String(value || fallback).trim().toLowerCase();
  return supported.includes(mode) ? mode : fallback;
};

export const extractIncomingCommandText = (event, { allowLeadingAt = false } = {}) => {
  if (typeof event?.raw_message !== 'string') return '';
  let text = event.raw_message.trim();
  const prefixPattern = allowLeadingAt
    ? /^(?:\[CQ:(?:reply|at),[^\]]*\]\s*)+/i
    : /^(?:\[CQ:reply,[^\]]*\]\s*)+/i;
  text = text.replace(prefixPattern, '');
  return text.trim().replace(/\s+/g, ' ');
};

export const createMessageAccessPolicy = (env = process.env) => {
  const adminUserIds = parseIdSet(env.BOT_ADMIN_USER_IDS);
  const relayUserIds = parseIdSet(env.BOT_RELAY_USER_IDS);
  const allowedGroupIds = parseIdSet(env.BOT_ALLOWED_GROUP_IDS);
  const allowedPrivateUserIds = parseIdSet(env.BOT_ALLOWED_PRIVATE_USER_IDS);
  const debugGroupId = String(env.BOT_DEBUG_GROUP_ID || '').trim();
  const debugMode = String(env.BOT_DEBUG_MODE ?? '0').trim() === '1';
  const groupMode = normalizeMode(env.BOT_GROUP_MODE, ['all', 'allowlist', 'disabled'], 'all');
  const privateMode = normalizeMode(env.BOT_PRIVATE_MODE, ['disabled', 'admins', 'allowlist', 'all'], 'disabled');

  const isAdmin = (event) => adminUserIds.has(String(event?.user_id ?? ''));
  const isRelayUser = (event) => relayUserIds.has(String(event?.user_id ?? ''));
  const isDebugGroup = (event) => event?.message_type === 'group'
    && Boolean(debugGroupId)
    && String(event?.group_id ?? '') === debugGroupId;

  const canHandleMessage = (event) => {
    if (event?.post_type !== 'message') return false;
    const messageType = String(event?.message_type || '').toLowerCase();
    if (!['group', 'private'].includes(messageType)) return false;

    // Debug mode is intentionally absolute: no other group or private chat is
    // allowed to run commands while it is enabled.
    if (debugMode) return isDebugGroup(event);

    if (messageType === 'group') {
      // The dedicated debug group always remains reachable, even when normal
      // groups are disabled or restricted to an allowlist.
      if (isDebugGroup(event)) return true;
      if (groupMode === 'disabled') return false;
      if (groupMode === 'allowlist') return allowedGroupIds.has(String(event?.group_id ?? ''));
      return true;
    }

    if (privateMode === 'disabled') return false;
    if (privateMode === 'admins') return isAdmin(event);
    if (privateMode === 'allowlist') {
      return isAdmin(event) || allowedPrivateUserIds.has(String(event?.user_id ?? ''));
    }
    return true;
  };

  const canRunDebugCommand = (event) => isAdmin(event)
    && event?.message_type === 'group'
    && (!debugGroupId || isDebugGroup(event));

  return {
    adminUserIds,
    relayUserIds,
    debugGroupId,
    debugMode,
    groupMode,
    privateMode,
    isAdmin,
    isRelayUser,
    isDebugGroup,
    canHandleMessage,
    canRunDebugCommand,
  };
};
