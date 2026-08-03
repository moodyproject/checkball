import { useCallback, useEffect, useState } from 'react'

export const PERSISTENCE_STATUS = Object.freeze({
  HEALTHY: 'healthy',
  UNAVAILABLE: 'unavailable',
  FAILED: 'failed',
})

export function getLocalStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readStoredState(storage, key, createInitialValue, normalizeValue) {
  try {
    const stored = storage.getItem(key)
    if (stored === null) return createInitialValue()
    return normalizeValue(JSON.parse(stored), createInitialValue)
  } catch {
    return createInitialValue()
  }
}

export function readStoredStateWithStatus(storage, key, createInitialValue, normalizeValue) {
  if (!storage) {
    return {
      state: createInitialValue(),
      status: PERSISTENCE_STATUS.UNAVAILABLE,
    }
  }

  try {
    const stored = storage.getItem(key)
    return {
      state: stored === null
        ? createInitialValue()
        : normalizeValue(JSON.parse(stored), createInitialValue),
      status: PERSISTENCE_STATUS.HEALTHY,
    }
  } catch {
    return {
      state: createInitialValue(),
      status: PERSISTENCE_STATUS.FAILED,
    }
  }
}

export function writeStoredState(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function removeStoredState(storage, key) {
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function getStorageOperationStatus(storage, succeeded) {
  if (!storage) return PERSISTENCE_STATUS.UNAVAILABLE
  return succeeded ? PERSISTENCE_STATUS.HEALTHY : PERSISTENCE_STATUS.FAILED
}

export function usePersistentState(key, createInitialValue, normalizeValue) {
  const [initial] = useState(() => readStoredStateWithStatus(
    getLocalStorage(), key, createInitialValue, normalizeValue,
  ))
  const [state, setState] = useState(() => initial.state)
  const [persistenceStatus, setPersistenceStatus] = useState(initial.status)

  useEffect(() => {
    const storage = getLocalStorage()
    const nextStatus = getStorageOperationStatus(
      storage,
      writeStoredState(storage, key, state),
    )
    setPersistenceStatus((currentStatus) => (
      currentStatus === nextStatus ? currentStatus : nextStatus
    ))
  }, [key, state])

  const clearStoredState = useCallback(() => {
    const storage = getLocalStorage()
    const nextStatus = getStorageOperationStatus(
      storage,
      removeStoredState(storage, key),
    )
    setPersistenceStatus((currentStatus) => (
      currentStatus === nextStatus ? currentStatus : nextStatus
    ))
    return nextStatus
  }, [key])

  return [state, setState, persistenceStatus, clearStoredState]
}
