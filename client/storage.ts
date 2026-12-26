// Only demo flags and the last team selection use browser storage. In private
// contexts or when storage is full, keep those values for the current tab.
const memory = new Map<string, string | null>();

export function readLocal(key: string) {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeLocal(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

export function lastTeamKey(userId: string) {
  return "slop:last:" + userId;
}
