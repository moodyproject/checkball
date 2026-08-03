import { calculateElo, validateFinalScore } from './game.js'
import { DEMO_COURT_IDS, DEMO_PLAYER_IDS } from '../data/demoIds.js'

export const STATE_VERSION = 1
export const GAME_DAY_ACTIVE_WINDOW_MS = 90 * 60 * 1000

const CHALLENGE_STATUSES = new Set(['accepted', 'incoming', 'outgoing'])
const SCORING_MODES = new Set(['ones', 'twos'])
const RESULTS = new Set(['W', 'L'])

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const isString = (value) => typeof value === 'string' && value.length > 0
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value)
const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0

const hasValidDateTime = (value) => isString(value) && Number.isFinite(Date.parse(value))

const isValidProfile = (profile) => isRecord(profile)
  && ['id', 'name', 'initials', 'borough', 'homeCourt'].every((key) => isString(profile[key]))
  && isFiniteNumber(profile.elo)
  && ['wins', 'losses', 'streak', 'credits'].every((key) => isNonNegativeInteger(profile[key]))

const isValidChallenge = (match) => isRecord(match)
  && ['id', 'opponentId', 'courtId'].every((key) => isString(match[key]))
  && CHALLENGE_STATUSES.has(match.status)
  && SCORING_MODES.has(match.scoringMode)
  && isNonNegativeInteger(match.stake)
  && isNonNegativeInteger(match.target)
  && match.target > 0
  && typeof match.winByTwo === 'boolean'
  && hasValidDateTime(match.dateTime)

const isValidHistoryItem = (item) => isRecord(item)
  && ['id', 'opponent', 'court', 'date', 'score'].every((key) => isString(item[key]))
  && RESULTS.has(item.result)
  && isFiniteNumber(item.eloDelta)
  && isFiniteNumber(item.creditDelta)

const hasUniqueIds = (items) => new Set(items.map((item) => item.id)).size === items.length

const hasKnownChallengeReferences = (challenges) => challenges.every((match) => (
  DEMO_PLAYER_IDS.has(match.opponentId) && DEMO_COURT_IDS.has(match.courtId)
))

export function getCommittedStake(challenges) {
  if (!Array.isArray(challenges)) return 0

  return challenges
    .filter((match) => match.status === 'accepted')
    .reduce((total, match) => total + match.stake, 0)
}

export function getUncommittedCredits(profile, challenges) {
  if (!isValidProfile(profile)) return 0
  return Math.max(0, profile.credits - getCommittedStake(challenges))
}

export function normalizePersistedState(value, createInitialValue) {
  const valid = isRecord(value)
    && value.version === STATE_VERSION
    && isValidProfile(value.profile)
    && Array.isArray(value.challenges)
    && value.challenges.every(isValidChallenge)
    && hasUniqueIds(value.challenges)
    && hasKnownChallengeReferences(value.challenges)
    && getCommittedStake(value.challenges) <= value.profile.credits
    && Array.isArray(value.history)
    && value.history.every(isValidHistoryItem)
    && hasUniqueIds(value.history)

  return valid ? value : createInitialValue()
}

const toTimestamp = (value) => {
  const timestamp = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

const resolveNow = (now) => now === undefined ? Date.now() : toTimestamp(now)

export function createUniqueId(prefix, existingIds, now = Date.now()) {
  const timestamp = resolveNow(now) ?? Date.now()
  const existing = new Set(existingIds)
  const baseId = `${prefix}-${timestamp}`
  if (!existing.has(baseId)) return baseId

  let suffix = 2
  while (existing.has(`${baseId}-${suffix}`)) suffix += 1
  return `${baseId}-${suffix}`
}

export function getAcceptEligibility(match, now, state) {
  if (!match || match.status !== 'incoming') {
    return { allowed: false, reason: 'Only incoming challenges can be accepted.' }
  }

  const tipoff = toTimestamp(match.dateTime)
  const nowTimestamp = resolveNow(now)
  if (tipoff === null || nowTimestamp === null) {
    return { allowed: false, reason: 'This challenge has an invalid tipoff time.' }
  }
  if (tipoff < nowTimestamp) {
    return { allowed: false, reason: 'This challenge is scheduled in the past and can no longer be accepted.' }
  }

  if (state) {
    const availableCredits = getUncommittedCredits(state.profile, state.challenges)
    if (match.stake > availableCredits) {
      return {
        allowed: false,
        reason: `Only ${availableCredits} uncommitted demo CR are available; this challenge requires ${match.stake} CR.`,
      }
    }
  }

  return { allowed: true, reason: '' }
}

export function getReportEligibility(match, now) {
  if (!match || match.status !== 'accepted') {
    return { allowed: false, reason: 'Only accepted matches can be reported.' }
  }

  const tipoff = toTimestamp(match.dateTime)
  const nowTimestamp = resolveNow(now)
  if (tipoff === null || nowTimestamp === null) {
    return { allowed: false, reason: 'This match has an invalid tipoff time.' }
  }
  if (tipoff > nowTimestamp) {
    return { allowed: false, reason: 'Result reporting opens at the scheduled tipoff.' }
  }

  return { allowed: true, reason: '' }
}

export function selectNextTipoff(challenges, now) {
  const nowTimestamp = resolveNow(now)
  if (!Array.isArray(challenges) || nowTimestamp === null) return undefined

  return challenges
    .filter((match) => match.status === 'accepted')
    .filter((match) => {
      const tipoff = toTimestamp(match.dateTime)
      return tipoff !== null && tipoff > nowTimestamp
    })
    .sort((a, b) => toTimestamp(a.dateTime) - toTimestamp(b.dateTime))[0]
}

export function selectGameDayMatch(challenges, now, activeWindowMs = GAME_DAY_ACTIVE_WINDOW_MS) {
  const nowTimestamp = resolveNow(now)
  const activeWindow = Number.isFinite(activeWindowMs) && activeWindowMs >= 0
    ? activeWindowMs
    : GAME_DAY_ACTIVE_WINDOW_MS

  if (!Array.isArray(challenges) || nowTimestamp === null) return undefined

  const activeMatch = challenges
    .filter((match) => match.status === 'accepted')
    .filter((match) => {
      const tipoff = toTimestamp(match.dateTime)
      return tipoff !== null
        && tipoff <= nowTimestamp
        && nowTimestamp - tipoff <= activeWindow
    })
    .sort((a, b) => toTimestamp(b.dateTime) - toTimestamp(a.dateTime))[0]

  return activeMatch ?? selectNextTipoff(challenges, nowTimestamp)
}

export function acceptChallengeTransition(state, matchId, now) {
  const match = state.challenges.find((item) => item.id === matchId)
  const eligibility = getAcceptEligibility(match, now, state)
  if (!eligibility.allowed) return { ok: false, reason: eligibility.reason, state }

  return {
    ok: true,
    reason: '',
    state: {
      ...state,
      challenges: state.challenges.map((item) => item.id === matchId
        ? { ...item, status: 'accepted' }
        : item),
    },
  }
}

export function reportResultTransition(state, {
  matchId,
  winner,
  myScore,
  theirScore,
  opponent,
  court,
  now,
}) {
  const match = state.challenges.find((item) => item.id === matchId)
  const eligibility = getReportEligibility(match, now)
  if (!eligibility.allowed) return { ok: false, reason: eligibility.reason, state }
  if (!opponent || !court) return { ok: false, reason: 'Match details are unavailable.', state }
  if (!['me', 'opponent'].includes(winner)) {
    return { ok: false, reason: 'Choose a valid match winner.', state }
  }

  const normalizedWinner = winner === 'me' ? 'a' : 'b'

  const scoreValidation = validateFinalScore({
    scoreA: myScore,
    scoreB: theirScore,
    winner: normalizedWinner,
    target: match.target,
    winByTwo: match.winByTwo,
    scoringMode: match.scoringMode,
  })
  if (!scoreValidation.valid) return { ok: false, reason: scoreValidation.message, state }

  const won = normalizedWinner === 'a'
  if (!won && match.stake > state.profile.credits) {
    return { ok: false, reason: 'The reserved demo credits for this match are unavailable.', state }
  }
  const elo = calculateElo(state.profile.elo, opponent.elo, normalizedWinner)
  const creditDelta = won ? match.stake : -match.stake
  const nowTimestamp = resolveNow(now)
  const historyItem = {
    id: createUniqueId('result', state.history.map((item) => item.id), nowTimestamp),
    opponent: opponent.name,
    court: court.name,
    date: new Date(nowTimestamp).toISOString(),
    result: won ? 'W' : 'L',
    score: `${myScore}–${theirScore}`,
    eloDelta: elo.deltaA,
    creditDelta,
  }

  return {
    ok: true,
    reason: '',
    settlement: { eloDelta: elo.deltaA, creditDelta },
    state: {
      ...state,
      profile: {
        ...state.profile,
        elo: elo.ratingA,
        credits: state.profile.credits + creditDelta,
        wins: state.profile.wins + (won ? 1 : 0),
        losses: state.profile.losses + (won ? 0 : 1),
        streak: won ? state.profile.streak + 1 : 0,
      },
      challenges: state.challenges.filter((item) => item.id !== matchId),
      history: [historyItem, ...state.history],
    },
  }
}

export function formatHistoryDate(dateValue, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}T/.test(dateValue)) return dateValue

  const date = new Date(dateValue)
  const reference = new Date(now)
  if (!Number.isFinite(date.getTime()) || !Number.isFinite(reference.getTime())) return dateValue

  const isToday = date.getFullYear() === reference.getFullYear()
    && date.getMonth() === reference.getMonth()
    && date.getDate() === reference.getDate()

  return isToday
    ? 'Today'
    : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date)
}
