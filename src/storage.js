// Safe versioned localStorage helpers with corruption guards and legacy coach mapping.

export const STORAGE_PREFIX = 'dokiChess.v1.'
export const formerGuests = { vera: ['alya', 'Вера'], lida: ['masha', 'Лида'], rina: ['miku', 'Рина'], zoya: ['teto', 'Зоя'] }
export const coachId = id => formerGuests[id]?.[0] ?? id

export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key)
    if (raw === null) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

export function save(key, data) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(data))
    return true
  } catch {
    /* Private windows or quota limits may disallow storage. */
    return false
  }
}

export function loadArray(key) {
  const data = load(key, [])
  return Array.isArray(data) ? data : []
}

export function loadObject(key) {
  const data = load(key, {})
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {}
}
