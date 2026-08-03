import { describe, expect, it } from 'vitest'
import { createInitialState } from '../data/demoData.js'
import {
  acceptChallengeTransition,
  createUniqueId,
  formatHistoryDate,
  getAcceptEligibility,
  getReportEligibility,
  normalizePersistedState,
  reportResultTransition,
  selectGameDayMatch,
  selectNextTipoff,
} from './state.js'

const NOW = '2026-08-01T16:00:00.000Z'

const challenge = (overrides = {}) => ({
  id: 'match-1',
  opponentId: 'maya-brooks',
  courtId: 'west-4th',
  stake: 20,
  scoringMode: 'ones',
  winByTwo: true,
  target: 11,
  dateTime: '2026-08-01T17:00:00.000Z',
  status: 'incoming',
  ...overrides,
})

const stateWith = (challenges) => ({
  ...createInitialState(),
  challenges,
})

describe('normalizePersistedState', () => {
  it('accepts a complete compatible state without changing legacy fixture dates', () => {
    const stored = createInitialState()

    expect(normalizePersistedState(stored, createInitialState)).toEqual(stored)
  })

  it.each([
    null,
    [],
    {},
    { version: 99 },
    { ...createInitialState(), profile: null },
    { ...createInitialState(), profile: { credits: 10 } },
    { ...createInitialState(), challenges: [{ id: 'broken' }] },
    { ...createInitialState(), history: [{ id: 'broken' }] },
  ])('falls back to fresh initial state for malformed or incompatible data', (stored) => {
    const fallback = createInitialState()

    expect(normalizePersistedState(stored, () => fallback)).toBe(fallback)
  })

  it('falls back when challenge IDs are duplicated', () => {
    const stored = stateWith([
      challenge({ id: 'duplicate', status: 'accepted' }),
      challenge({ id: 'duplicate', opponentId: 'devon-lee', courtId: 'mccarren' }),
    ])
    const fallback = createInitialState()

    expect(normalizePersistedState(stored, () => fallback)).toBe(fallback)
  })

  it('falls back when history IDs are duplicated', () => {
    const initial = createInitialState()
    const stored = {
      ...initial,
      history: [initial.history[0], { ...initial.history[1], id: initial.history[0].id }],
    }
    const fallback = createInitialState()

    expect(normalizePersistedState(stored, () => fallback)).toBe(fallback)
  })

  it.each([
    challenge({ opponentId: 'unknown-player' }),
    challenge({ courtId: 'unknown-court' }),
  ])('falls back when a challenge references an unknown player or court', (invalidChallenge) => {
    const fallback = createInitialState()

    expect(normalizePersistedState(stateWith([invalidChallenge]), () => fallback)).toBe(fallback)
  })

  it('falls back when persisted accepted exposure exceeds the demo balance', () => {
    const stored = {
      ...stateWith([challenge({ status: 'accepted', stake: 20 })]),
      profile: { ...createInitialState().profile, credits: 10 },
    }
    const fallback = createInitialState()

    expect(normalizePersistedState(stored, () => fallback)).toBe(fallback)
  })
})

describe('createUniqueId', () => {
  it('adds a deterministic suffix when multiple records are created in the same millisecond', () => {
    const timestamp = Date.parse(NOW)
    const existingIds = [`challenge-${timestamp}`, `challenge-${timestamp}-2`]

    expect(createUniqueId('challenge', existingIds, timestamp)).toBe(`challenge-${timestamp}-3`)
  })
})

describe('temporal match eligibility', () => {
  it('rejects only incoming challenges strictly before their tipoff', () => {
    expect(getAcceptEligibility(challenge({ dateTime: '2026-08-01T15:59:59.999Z' }), NOW)).toMatchObject({ allowed: false })
    expect(getAcceptEligibility(challenge({ dateTime: NOW }), NOW)).toEqual({ allowed: true, reason: '' })
  })

  it('allows reporting an accepted match only at or after tipoff', () => {
    const accepted = { status: 'accepted' }

    expect(getReportEligibility(challenge({ ...accepted, dateTime: '2026-08-01T16:00:00.001Z' }), NOW)).toMatchObject({ allowed: false })
    expect(getReportEligibility(challenge({ ...accepted, dateTime: NOW }), NOW)).toEqual({ allowed: true, reason: '' })
    expect(getReportEligibility(challenge({ dateTime: NOW }), NOW)).toMatchObject({ allowed: false })
  })

  it('selects the earliest future accepted match only', () => {
    const matches = [
      challenge({ id: 'past', status: 'accepted', dateTime: '2026-08-01T15:00:00.000Z' }),
      challenge({ id: 'later', status: 'accepted', dateTime: '2026-08-02T18:00:00.000Z' }),
      challenge({ id: 'incoming', status: 'incoming', dateTime: '2026-08-01T16:30:00.000Z' }),
      challenge({ id: 'next', status: 'accepted', dateTime: '2026-08-01T17:00:00.000Z' }),
    ]

    expect(selectNextTipoff(matches, NOW)?.id).toBe('next')
  })

  it('keeps an accepted match on the Game Day run card at the exact tipoff boundary', () => {
    const matches = [
      challenge({ id: 'future', status: 'accepted', dateTime: '2026-08-01T16:30:00.000Z' }),
      challenge({ id: 'tipoff', status: 'accepted', dateTime: NOW }),
    ]

    expect(selectGameDayMatch(matches, NOW)?.id).toBe('tipoff')
  })

  it('prioritizes a recently started accepted match within the active Game Day window', () => {
    const matches = [
      challenge({ id: 'future', status: 'accepted', dateTime: '2026-08-01T16:45:00.000Z' }),
      challenge({ id: 'active', status: 'accepted', dateTime: '2026-08-01T14:30:01.000Z' }),
    ]

    expect(selectGameDayMatch(matches, NOW)?.id).toBe('active')
  })

  it('excludes stale accepted matches past the active Game Day window and falls back to the next future run', () => {
    const matches = [
      challenge({ id: 'stale', status: 'accepted', dateTime: '2026-08-01T14:00:00.000Z' }),
      challenge({ id: 'future', status: 'accepted', dateTime: '2026-08-01T16:30:00.000Z' }),
    ]

    expect(selectGameDayMatch(matches, NOW)?.id).toBe('future')
  })

  it('falls back to the earliest future accepted match when no active-window run exists', () => {
    const matches = [
      challenge({ id: 'later', status: 'accepted', dateTime: '2026-08-02T18:00:00.000Z' }),
      challenge({ id: 'incoming', status: 'incoming', dateTime: '2026-08-01T16:15:00.000Z' }),
      challenge({ id: 'next', status: 'accepted', dateTime: '2026-08-01T17:00:00.000Z' }),
    ]

    expect(selectGameDayMatch(matches, NOW)?.id).toBe('next')
  })
})

describe('state transitions', () => {
  it('accepts an eligible challenge without mutating the prior state', () => {
    const original = stateWith([challenge()])
    const result = acceptChallengeTransition(original, 'match-1', NOW)

    expect(result.ok).toBe(true)
    expect(result.state.challenges[0].status).toBe('accepted')
    expect(original.challenges[0].status).toBe('incoming')
  })

  it('leaves state unchanged when accepting a past challenge', () => {
    const original = stateWith([challenge({ dateTime: '2026-08-01T15:59:59.999Z' })])
    const result = acceptChallengeTransition(original, 'match-1', NOW)

    expect(result.ok).toBe(false)
    expect(result.state).toBe(original)
    expect(result.reason).toMatch(/past/i)
  })

  it('accepts another challenge when uncommitted credits cover all accepted exposure', () => {
    const original = {
      ...stateWith([
        challenge({ id: 'accepted-1', status: 'accepted', stake: 20 }),
        challenge({ id: 'accepted-2', status: 'accepted', stake: 20 }),
        challenge({ id: 'incoming', stake: 20 }),
      ]),
      profile: { ...createInitialState().profile, credits: 60 },
    }

    const result = acceptChallengeTransition(original, 'incoming', NOW)

    expect(result.ok).toBe(true)
    expect(result.state.challenges).toHaveLength(3)
    expect(result.state.challenges.every((match) => match.status === 'accepted')).toBe(true)
  })

  it('rejects acceptance with the accurate uncommitted balance when accepted matches reserve credits', () => {
    const original = {
      ...stateWith([
        challenge({ id: 'accepted-1', status: 'accepted', stake: 20 }),
        challenge({ id: 'accepted-2', status: 'accepted', stake: 20 }),
        challenge({ id: 'incoming', stake: 20 }),
      ]),
      profile: { ...createInitialState().profile, credits: 50 },
    }

    const result = acceptChallengeTransition(original, 'incoming', NOW)

    expect(result.ok).toBe(false)
    expect(result.state).toBe(original)
    expect(result.reason).toMatch(/10 uncommitted demo CR/i)
  })

  it('settles an eligible report across profile, challenges, and ISO-dated history', () => {
    const original = stateWith([challenge({ status: 'accepted', dateTime: NOW })])
    const result = reportResultTransition(original, {
      matchId: 'match-1',
      winner: 'me',
      myScore: 11,
      theirScore: 7,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(true)
    expect(result.state.profile).toMatchObject({
      elo: 1441,
      credits: 260,
      wins: 39,
      losses: 24,
      streak: 4,
    })
    expect(result.state.challenges).toEqual([])
    expect(result.state.history[0]).toMatchObject({
      id: `result-${Date.parse(NOW)}`,
      opponent: 'Maya Brooks',
      court: 'West 4th Street Courts',
      date: NOW,
      result: 'W',
      score: '11–7',
      creditDelta: 20,
    })
    expect(original.challenges).toHaveLength(1)
  })

  it.each([
    'a',
    'b',
    '',
    '   ',
    'unknown',
    null,
    undefined,
  ])('rejects non-public winner value %j without mutating state', (winner) => {
    const original = stateWith([challenge({ status: 'accepted', dateTime: NOW, winByTwo: false })])
    const result = reportResultTransition(original, {
      matchId: 'match-1',
      winner,
      myScore: 11,
      theirScore: 7,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(false)
    expect(result.reason).toMatch(/winner/i)
    expect(result.state).toBe(original)
  })

  it('rejects an invalid winner before validating blank scores', () => {
    const original = stateWith([challenge({ status: 'accepted', dateTime: NOW, winByTwo: false })])
    const result = reportResultTransition(original, {
      matchId: 'match-1',
      winner: 'a',
      myScore: '',
      theirScore: '',
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(false)
    expect(result.reason).toMatch(/winner/i)
    expect(result.state).toBe(original)
  })

  it.each([
    { winner: 'me', myScore: 11, theirScore: 7, expectedResult: 'W' },
    { winner: 'opponent', myScore: 7, theirScore: 11, expectedResult: 'L' },
  ])('settles the public $winner winner value as $expectedResult', ({ winner, myScore, theirScore, expectedResult }) => {
    const original = stateWith([challenge({ status: 'accepted', dateTime: NOW, winByTwo: false })])
    const result = reportResultTransition(original, {
      matchId: 'match-1',
      winner,
      myScore,
      theirScore,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(true)
    expect(result.state.history[0].result).toBe(expectedResult)
  })

  it.each([
    { winner: 'opponent', myScore: '', theirScore: 11 },
    { winner: 'opponent', myScore: '   ', theirScore: 11 },
    { winner: 'me', myScore: 11, theirScore: '' },
    { winner: 'me', myScore: 11, theirScore: '   ' },
  ])('refuses direct settlement with a blank or whitespace score: $myScore–$theirScore', (scores) => {
    const original = stateWith([challenge({ status: 'accepted', dateTime: NOW, winByTwo: false })])
    const result = reportResultTransition(original, {
      matchId: 'match-1',
      ...scores,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(false)
    expect(result.state).toBe(original)
  })

  it('refuses to settle an accepted match before tipoff', () => {
    const original = stateWith([challenge({ status: 'accepted', dateTime: '2026-08-01T16:00:00.001Z' })])
    const result = reportResultTransition(original, {
      matchId: 'match-1',
      winner: 'me',
      myScore: 11,
      theirScore: 7,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(false)
    expect(result.state).toBe(original)
  })

  it('settles sequential reserved losses without allowing credits to become negative', () => {
    const original = {
      ...stateWith([
        challenge({ id: 'accepted-1', status: 'accepted', stake: 20, dateTime: NOW }),
        challenge({ id: 'accepted-2', status: 'accepted', stake: 20, dateTime: NOW }),
      ]),
      profile: { ...createInitialState().profile, credits: 40 },
    }
    const reportLoss = (state, matchId) => reportResultTransition(state, {
      matchId,
      winner: 'opponent',
      myScore: 7,
      theirScore: 11,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    const first = reportLoss(original, 'accepted-1')
    const second = reportLoss(first.state, 'accepted-2')

    expect(first.ok).toBe(true)
    expect(first.state.profile.credits).toBe(20)
    expect(second.ok).toBe(true)
    expect(second.state.profile.credits).toBe(0)
    expect(second.state.profile.credits).toBeGreaterThanOrEqual(0)
    expect(new Set(second.state.history.map((item) => item.id)).size).toBe(second.state.history.length)
  })

  it('rejects a loss settlement if reserved credits are unavailable instead of going negative', () => {
    const original = {
      ...stateWith([challenge({ status: 'accepted', stake: 20, dateTime: NOW })]),
      profile: { ...createInitialState().profile, credits: 10 },
    }

    const result = reportResultTransition(original, {
      matchId: 'match-1',
      winner: 'opponent',
      myScore: 7,
      theirScore: 11,
      opponent: { name: 'Maya Brooks', elo: 1456 },
      court: { name: 'West 4th Street Courts' },
      now: NOW,
    })

    expect(result.ok).toBe(false)
    expect(result.state).toBe(original)
    expect(result.state.profile.credits).toBe(10)
  })
})

describe('formatHistoryDate', () => {
  it('formats stable ISO dates relative to the render date and preserves legacy fixture labels', () => {
    expect(formatHistoryDate(NOW, NOW)).toBe('Today')
    expect(formatHistoryDate('2026-07-28T19:00:00.000Z', NOW)).toBe('Jul 28')
    expect(formatHistoryDate('Jul 24', NOW)).toBe('Jul 24')
  })
})
