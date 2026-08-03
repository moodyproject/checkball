import { describe, expect, it, vi } from 'vitest'
import {
  PERSISTENCE_STATUS,
  getStorageOperationStatus,
  readStoredStateWithStatus,
  readStoredState,
  removeStoredState,
  writeStoredState,
} from './usePersistentState.js'

describe('safe storage operations', () => {
  const fallback = { version: 1, fresh: true }
  const createInitialValue = () => fallback
  const normalize = (value, create) => value?.version === 1 ? value : create()

  it('falls back when reading, parsing, or normalization cannot produce compatible state', () => {
    expect(readStoredState({ getItem: () => '{bad json' }, 'key', createInitialValue, normalize)).toBe(fallback)
    expect(readStoredState({ getItem: () => 'null' }, 'key', createInitialValue, normalize)).toBe(fallback)
    expect(readStoredState({ getItem: () => { throw new Error('blocked') } }, 'key', createInitialValue, normalize)).toBe(fallback)
  })

  it('contains write and remove failures instead of throwing', () => {
    const storage = {
      setItem: vi.fn(() => { throw new Error('quota') }),
      removeItem: vi.fn(() => { throw new Error('blocked') }),
    }

    const writeSucceeded = writeStoredState(storage, 'key', fallback)
    const removeSucceeded = removeStoredState(storage, 'key')

    expect(writeSucceeded).toBe(false)
    expect(removeSucceeded).toBe(false)
    expect(getStorageOperationStatus(storage, writeSucceeded)).toBe(PERSISTENCE_STATUS.FAILED)
    expect(getStorageOperationStatus(storage, removeSucceeded)).toBe(PERSISTENCE_STATUS.FAILED)
  })

  it('reports unavailable storage separately from a storage operation failure', () => {
    expect(getStorageOperationStatus(null, false)).toBe(PERSISTENCE_STATUS.UNAVAILABLE)
    expect(getStorageOperationStatus({}, false)).toBe(PERSISTENCE_STATUS.FAILED)
    expect(getStorageOperationStatus({}, true)).toBe(PERSISTENCE_STATUS.HEALTHY)
  })

  it('marks failed hydration as non-persistent while returning fresh state', () => {
    const result = readStoredStateWithStatus(
      { getItem: () => { throw new Error('blocked') } },
      'key',
      createInitialValue,
      normalize,
    )

    expect(result).toEqual({
      state: fallback,
      status: PERSISTENCE_STATUS.FAILED,
    })
  })

  it('marks missing storage as unavailable and successful hydration as healthy', () => {
    expect(readStoredStateWithStatus(null, 'key', createInitialValue, normalize)).toEqual({
      state: fallback,
      status: PERSISTENCE_STATUS.UNAVAILABLE,
    })
    expect(readStoredStateWithStatus({ getItem: () => null }, 'key', createInitialValue, normalize)).toEqual({
      state: fallback,
      status: PERSISTENCE_STATUS.HEALTHY,
    })
  })
})
