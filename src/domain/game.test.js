import { describe, expect, it } from 'vitest'
import { COURTS, CURRENT_USER, PLAYERS } from '../data/demoData.js'
import {
  calculateElo,
  calculateRunCardCompatibility,
  calculateWinProbability,
  calculateWinRate,
  filterAndRankPlayers,
  getMatchupIntel,
  selectQuickMatch,
  validateFinalScore,
} from './game.js'

describe('calculateWinRate', () => {
  it('returns 0 for a profile with no completed games', () => {
    expect(calculateWinRate(0, 0)).toBe(0)
  })

  it('rounds the completed-game win percentage', () => {
    expect(calculateWinRate(2, 1)).toBe(67)
  })
})

const players = [
  {
    id: 'near-even',
    elo: 1450,
    distance: 1.2,
    preferredStakes: [10, 20],
    availability: 'Tonight',
  },
  {
    id: 'far-strong',
    elo: 1620,
    distance: 5.8,
    preferredStakes: [40],
    availability: 'Tomorrow',
  },
  {
    id: 'close-low',
    elo: 1320,
    distance: 0.7,
    preferredStakes: [20],
    availability: 'Tonight',
  },
]

describe('filterAndRankPlayers', () => {
  it('filters by maximum distance, Elo tolerance, and selected demo stake', () => {
    const result = filterAndRankPlayers(players, 1428, {
      maxDistance: 2,
      eloTolerance: 125,
      stake: 20,
    })

    expect(result.map((player) => player.id)).toEqual(['near-even', 'close-low'])
    expect(result.every((player) => Number.isInteger(player.compatibility))).toBe(true)
  })

  it('ranks a closer Elo match ahead when the other preferences are comparable', () => {
    const result = filterAndRankPlayers(players, 1428, {
      maxDistance: 10,
      eloTolerance: 300,
      stake: 20,
    })

    expect(result[0].id).toBe('near-even')
    expect(result[0].compatibility).toBeGreaterThan(result[1].compatibility)
  })

  it('returns an empty list when no player accepts the selected stake', () => {
    expect(
      filterAndRankPlayers(players, 1428, {
        maxDistance: 10,
        eloTolerance: 300,
        stake: 100,
      }),
    ).toEqual([])
  })
})

describe('calculateElo', () => {
  it('uses a deterministic symmetric Elo update', () => {
    const result = calculateElo(1428, 1492, 'a')

    expect(result).toEqual({
      ratingA: 1442,
      ratingB: 1478,
      deltaA: 14,
      deltaB: -14,
    })
  })

  it('penalizes an upset loss more than a loss to the favorite', () => {
    const upsetLoss = calculateElo(1600, 1400, 'b')
    const expectedLoss = calculateElo(1400, 1600, 'b')

    expect(Math.abs(upsetLoss.deltaA)).toBeGreaterThan(Math.abs(expectedLoss.deltaA))
  })
})

describe('calculateWinProbability', () => {
  it('returns the Elo expected score for the current user as a bounded probability', () => {
    expect(calculateWinProbability(1428, 1456)).toBeCloseTo(0.4598, 4)
    expect(calculateWinProbability(2400, 1000)).toBeLessThanOrEqual(1)
    expect(calculateWinProbability(1000, 2400)).toBeGreaterThanOrEqual(0)
  })

  it('is symmetric around both players', () => {
    const a = calculateWinProbability(1511, 1428)
    const b = calculateWinProbability(1428, 1511)

    expect(a + b).toBeCloseTo(1, 10)
  })
})

describe('getMatchupIntel', () => {
  it('projects win probability and Elo movement from the current matchup', () => {
    expect(
      getMatchupIntel(
        { elo: 1428 },
        { elo: 1456 },
      ),
    ).toEqual({
      winProbability: expect.closeTo(0.4598, 4),
      winProbabilityPercent: 46,
      projectedWinDelta: 13,
      projectedLossDelta: -11,
      projectedEloOnWin: 1441,
      projectedEloOnLoss: 1417,
    })
  })
})

describe('calculateRunCardCompatibility', () => {
  it('stays bounded across ideal and poor-fit run cards', () => {
    expect(
      calculateRunCardCompatibility(
        { elo: 1428 },
        { elo: 1428, distance: 0, availability: 'Tonight · 7:30 PM' },
      ),
    ).toBe(100)

    const poorFit = calculateRunCardCompatibility(
      { elo: 1428 },
      { elo: 1828, distance: 12, availability: 'Sunday · 10:00 AM' },
    )

    expect(poorFit).toBeGreaterThanOrEqual(0)
    expect(poorFit).toBeLessThanOrEqual(100)
  })

  it('keeps the seeded Devon game-day run card from collapsing to an availability-only score', () => {
    const devon = PLAYERS.find((player) => player.id === 'devon-lee')

    expect(devon).toBeTruthy()
    expect(calculateRunCardCompatibility(CURRENT_USER, devon)).toBe(63)
    expect(calculateRunCardCompatibility(CURRENT_USER, devon)).toBeGreaterThan(9)
  })

  it('uses an explicit court-distance override for the run card without mutating the seeded default distance', () => {
    const devon = PLAYERS.find((player) => player.id === 'devon-lee')
    const west4th = COURTS.find((court) => court.id === 'west-4th')
    const maurice = COURTS.find((court) => court.id === 'maurice')

    expect(devon).toBeTruthy()
    expect(west4th?.distanceFromHome).toBeTypeOf('number')
    expect(maurice?.distanceFromHome).toBeTypeOf('number')
    expect(calculateRunCardCompatibility(CURRENT_USER, devon)).toBe(63)
    expect(calculateRunCardCompatibility(CURRENT_USER, devon, { distanceOverride: west4th?.distanceFromHome })).toBe(69)
    expect(calculateRunCardCompatibility(CURRENT_USER, devon, { distanceOverride: maurice?.distanceFromHome })).toBe(48)
    expect(calculateRunCardCompatibility(CURRENT_USER, devon)).toBe(63)
  })
})

describe('selectQuickMatch', () => {
  it('returns the top compatible player from the current filters', () => {
    const result = selectQuickMatch(players, 1428, {
      maxDistance: 2,
      eloTolerance: 125,
      stake: 20,
    })

    expect(result?.id).toBe('near-even')
  })

  it('breaks a fully tied ranking deterministically by player id', () => {
    const tiedPlayers = [
      {
        id: 'zed',
        elo: 1400,
        distance: 1.5,
        preferredStakes: [20],
        availability: 'Tonight',
      },
      {
        id: 'ace',
        elo: 1400,
        distance: 1.5,
        preferredStakes: [20],
        availability: 'Tonight',
      },
    ]

    expect(selectQuickMatch(tiedPlayers, 1400, {
      maxDistance: 2,
      eloTolerance: 100,
      stake: 20,
    })?.id).toBe('ace')
  })

  it('returns null when no current filter combination yields a valid opponent', () => {
    expect(selectQuickMatch(players, 1428, {
      maxDistance: 1,
      eloTolerance: 25,
      stake: 60,
    })).toBeNull()
  })
})

describe('validateFinalScore', () => {
  it.each([
    { scoreA: '', scoreB: 11, winner: 'b' },
    { scoreA: '   ', scoreB: 11, winner: 'b' },
    { scoreA: 11, scoreB: '', winner: 'a' },
    { scoreA: 11, scoreB: '   ', winner: 'a' },
  ])('rejects blank or whitespace scores on either side: $scoreA–$scoreB', (scores) => {
    expect(
      validateFinalScore({
        ...scores,
        target: 11,
        winByTwo: false,
        scoringMode: 'ones',
      }),
    ).toMatchObject({ valid: false })
  })

  it('accepts a regulation score when win-by-2 is off', () => {
    expect(
      validateFinalScore({
        scoreA: 11,
        scoreB: 8,
        winner: 'a',
        target: 11,
        winByTwo: false,
        scoringMode: 'ones',
      }),
    ).toEqual({ valid: true, message: '' })
  })

  it('rejects a winner beyond the target when win-by-2 is off', () => {
    expect(
      validateFinalScore({
        scoreA: 12,
        scoreB: 8,
        winner: 'a',
        target: 11,
        winByTwo: false,
        scoringMode: 'ones',
      }).valid,
    ).toBe(false)
  })

  it('requires a two-point margin and the earliest valid stopping score', () => {
    expect(
      validateFinalScore({
        scoreA: 14,
        scoreB: 13,
        winner: 'a',
        target: 11,
        winByTwo: true,
        scoringMode: 'ones',
      }).valid,
    ).toBe(false)

    expect(
      validateFinalScore({
        scoreA: 15,
        scoreB: 13,
        winner: 'a',
        target: 11,
        winByTwo: true,
        scoringMode: 'ones',
      }).valid,
    ).toBe(true)

    expect(
      validateFinalScore({
        scoreA: 17,
        scoreB: 13,
        winner: 'a',
        target: 11,
        winByTwo: true,
        scoringMode: 'ones',
      }).valid,
    ).toBe(false)
  })

  it('accepts legal 2s-and-3s overshoot and continuation scores', () => {
    const rules = { target: 11, winByTwo: true, scoringMode: 'twos' }

    expect(validateFinalScore({ scoreA: 12, scoreB: 8, winner: 'a', ...rules }).valid).toBe(true)
    expect(validateFinalScore({ scoreA: 16, scoreB: 13, winner: 'a', ...rules }).valid).toBe(true)
  })

  it('rejects impossible 2s-and-3s win-by-2 finals', () => {
    const rules = { target: 11, winByTwo: true, scoringMode: 'twos' }

    expect(validateFinalScore({ scoreA: 10, scoreB: 8, winner: 'a', ...rules }).valid).toBe(false)
    expect(validateFinalScore({ scoreA: 12, scoreB: 11, winner: 'a', ...rules }).valid).toBe(false)
    expect(validateFinalScore({ scoreA: 14, scoreB: 8, winner: 'a', ...rules }).valid).toBe(false)
    expect(validateFinalScore({ scoreA: 20, scoreB: 8, winner: 'a', ...rules }).valid).toBe(false)
  })

  it('rejects an unreachable score in 2s-and-3s scoring', () => {
    expect(
      validateFinalScore({
        scoreA: 11,
        scoreB: 1,
        winner: 'a',
        target: 11,
        winByTwo: false,
        scoringMode: 'twos',
      }).valid,
    ).toBe(false)
  })

  it('rejects ties, mismatched winners, and malformed values', () => {
    const rules = { target: 15, winByTwo: false, scoringMode: 'ones' }

    expect(validateFinalScore({ scoreA: 15, scoreB: 15, winner: 'a', ...rules }).valid).toBe(false)
    expect(validateFinalScore({ scoreA: 12, scoreB: 15, winner: 'a', ...rules }).valid).toBe(false)
    expect(validateFinalScore({ scoreA: -1, scoreB: 15, winner: 'b', ...rules }).valid).toBe(false)
  })
})
