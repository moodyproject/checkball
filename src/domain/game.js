const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

// Game Day exports use fixed baselines so the score stays stable and does not
// inherit whichever filter edge happened to surface the accepted matchup.
const RUN_CARD_COMPATIBILITY_BASELINES = Object.freeze({
  maxDistanceMiles: 6,
  maxEloGap: 200,
  weights: Object.freeze({
    elo: 0.62,
    distance: 0.25,
    availability: 0.13,
  }),
})

function getAvailabilityFit(availability) {
  const value = String(availability ?? '').toLowerCase()

  if (/now|tonight/.test(value)) return 1
  if (/tomorrow/.test(value)) return 0.82
  return 0.68
}

export function calculateWinRate(wins, losses) {
  const games = wins + losses
  return games === 0 ? 0 : Math.round((wins / games) * 100)
}

const playerSort = (a, b, userElo) => (
  b.compatibility - a.compatibility
  || a.distance - b.distance
  || Math.abs(a.elo - userElo) - Math.abs(b.elo - userElo)
  || a.id.localeCompare(b.id)
)

export function filterAndRankPlayers(players, userElo, filters) {
  const { maxDistance, eloTolerance, stake } = filters

  return players
    .filter((player) => player.distance <= maxDistance)
    .filter((player) => Math.abs(player.elo - userElo) <= eloTolerance)
    .filter((player) => player.preferredStakes.includes(Number(stake)))
    .map((player) => {
      const eloFit = clamp(1 - Math.abs(player.elo - userElo) / Math.max(eloTolerance, 1), 0, 1)
      const distanceFit = clamp(1 - player.distance / Math.max(maxDistance, 0.1), 0, 1)
      const availabilityFit = /tonight|now/i.test(player.availability) ? 1 : 0.72
      const compatibility = Math.round((eloFit * 0.62 + distanceFit * 0.25 + availabilityFit * 0.13) * 100)

      return { ...player, compatibility }
    })
    .sort((a, b) => playerSort(a, b, userElo))
}

export function selectQuickMatch(players, userElo, filters) {
  return filterAndRankPlayers(players, userElo, filters)[0] ?? null
}

export function calculateWinProbability(ratingA, ratingB) {
  return clamp(1 / (1 + 10 ** ((ratingB - ratingA) / 400)), 0, 1)
}

export function calculateElo(ratingA, ratingB, winner, kFactor = 24) {
  const expectedA = calculateWinProbability(ratingA, ratingB)
  const scoreA = winner === 'a' ? 1 : 0
  const deltaA = Math.round(kFactor * (scoreA - expectedA))

  return {
    ratingA: ratingA + deltaA,
    ratingB: ratingB - deltaA,
    deltaA,
    deltaB: -deltaA,
  }
}

export function getMatchupIntel(profile, player) {
  const winProbability = calculateWinProbability(profile.elo, player.elo)
  const winOutcome = calculateElo(profile.elo, player.elo, 'a')
  const lossOutcome = calculateElo(profile.elo, player.elo, 'b')

  return {
    winProbability,
    winProbabilityPercent: Math.round(winProbability * 100),
    projectedWinDelta: winOutcome.deltaA,
    projectedLossDelta: lossOutcome.deltaA,
    projectedEloOnWin: winOutcome.ratingA,
    projectedEloOnLoss: lossOutcome.ratingA,
  }
}

function resolveRunCardDistance(player, options = {}) {
  if (Number.isFinite(options.distanceOverride)) {
    return Math.max(0, options.distanceOverride)
  }

  return Math.max(0, Number(player.distance) || 0)
}

export function calculateRunCardCompatibility(profile, player, options = {}) {
  const eloGap = Math.abs(player.elo - profile.elo)
  const eloFit = clamp(1 - eloGap / RUN_CARD_COMPATIBILITY_BASELINES.maxEloGap, 0, 1)
  const distanceFit = clamp(
    1 - resolveRunCardDistance(player, options) / RUN_CARD_COMPATIBILITY_BASELINES.maxDistanceMiles,
    0,
    1,
  )
  const availabilityFit = getAvailabilityFit(player.availability)
  const { weights } = RUN_CARD_COMPATIBILITY_BASELINES

  return Math.round((
    eloFit * weights.elo
    + distanceFit * weights.distance
    + availabilityFit * weights.availability
  ) * 100)
}

function isReachableScore(score, scoringMode) {
  if (score === 0) return true
  if (scoringMode === 'ones') return score >= 1
  return score !== 1
}

function hasWon(score, opponentScore, targetScore) {
  return score >= targetScore && score - opponentScore >= 2
}

function canFinishWithOneBasket(winnerScore, loserScore, targetScore, scoringMode) {
  if (!hasWon(winnerScore, loserScore, targetScore)) return false

  const basketValues = scoringMode === 'twos' ? [2, 3] : [1, 2]
  return basketValues.some((basketValue) => {
    const previousWinnerScore = winnerScore - basketValue

    return previousWinnerScore >= 0
      && isReachableScore(previousWinnerScore, scoringMode)
      && !hasWon(previousWinnerScore, loserScore, targetScore)
      && !hasWon(loserScore, previousWinnerScore, targetScore)
  })
}

export function validateFinalScore({
  scoreA,
  scoreB,
  winner,
  target,
  winByTwo,
  scoringMode,
}) {
  const hasScoreValue = (value) => (
    typeof value === 'number'
    || (typeof value === 'string' && value.trim().length > 0)
  )

  if (![scoreA, scoreB].every(hasScoreValue)) {
    return { valid: false, message: 'Enter a score for both players.' }
  }

  const a = Number(scoreA)
  const b = Number(scoreB)
  const targetScore = Number(target)

  if (![a, b, targetScore].every(Number.isInteger) || a < 0 || b < 0 || targetScore <= 0) {
    return { valid: false, message: 'Scores must be whole, non-negative numbers.' }
  }
  if (!['a', 'b'].includes(winner)) {
    return { valid: false, message: 'Choose the match winner.' }
  }
  if (!['ones', 'twos'].includes(scoringMode)) {
    return { valid: false, message: 'Choose a valid scoring format.' }
  }
  if (!isReachableScore(a, scoringMode) || !isReachableScore(b, scoringMode)) {
    return {
      valid: false,
      message: scoringMode === 'twos' ? 'A score of 1 is not reachable when baskets count as 2s and 3s.' : 'That score is not reachable.',
    }
  }
  if (a === b) return { valid: false, message: 'A completed match cannot end in a tie.' }

  const winnerScore = winner === 'a' ? a : b
  const loserScore = winner === 'a' ? b : a
  if (winnerScore <= loserScore) {
    return { valid: false, message: 'The selected winner must have the higher score.' }
  }

  if (!winByTwo) {
    if (winnerScore !== targetScore || loserScore >= targetScore) {
      return { valid: false, message: `Without win-by-2, the game must stop exactly at ${targetScore}.` }
    }
    return { valid: true, message: '' }
  }

  if (!canFinishWithOneBasket(winnerScore, loserScore, targetScore, scoringMode)) {
    return {
      valid: false,
      message: `Win-by-2 requires a reachable final basket to create the first winning margin at or beyond ${targetScore}.`,
    }
  }

  return { valid: true, message: '' }
}

export function formatMatchDate(isoDate) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(isoDate))
}
