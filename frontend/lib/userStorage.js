export function getStoredUserId() {
  if (typeof window === 'undefined') return 'guest';

  try {
    const raw = window.localStorage.getItem('user');
    if (!raw) return 'guest';
    const parsed = JSON.parse(raw);
    return parsed?.id || parsed?._id || parsed?.email || 'guest';
  } catch {
    return 'guest';
  }
}

export function getScopedStorageKey(baseKey, explicitUserId) {
  const userId = explicitUserId || getStoredUserId();
  return `${baseKey}::${userId}`;
}

export function getScopedStorageItem(baseKey, explicitUserId) {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(getScopedStorageKey(baseKey, explicitUserId));
}

export function setScopedStorageItem(baseKey, value, explicitUserId) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(getScopedStorageKey(baseKey, explicitUserId), value);
}

export function removeScopedStorageItem(baseKey, explicitUserId) {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(getScopedStorageKey(baseKey, explicitUserId));
}

export function clearStorageByBaseKeys(baseKeys) {
  if (typeof window === 'undefined') return;

  const prefixes = new Set(baseKeys);
  const keysToRemove = [];

  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    if (prefixes.has(key)) {
      keysToRemove.push(key);
      continue;
    }
    if ([...prefixes].some((prefix) => key === prefix || key.startsWith(`${prefix}::`))) {
      keysToRemove.push(key);
    }
  }

  keysToRemove.forEach((key) => window.localStorage.removeItem(key));
}
