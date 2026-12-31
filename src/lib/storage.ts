export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    return window.localStorage
  } catch {
    return null
  }
}

export function readJsonStorage<T>(
  key: string,
  validate: (raw: unknown) => T | null,
  storage: StorageLike | null = getBrowserStorage(),
): T | null {
  if (!storage) return null
  try {
    const rawText = storage.getItem(key)
    if (rawText == null) return null
    const parsed: unknown = JSON.parse(rawText)
    return validate(parsed)
  } catch {
    return null
  }
}

export function writeJsonStorage(
  key: string,
  value: unknown,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false
  try {
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removeStorageKey(
  key: string,
  storage: StorageLike | null = getBrowserStorage(),
): boolean {
  if (!storage) return false
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}
