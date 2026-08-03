import { describe, expect, it } from 'vitest'
import {
  buildCalendarEvent,
  buildDirectionsUrl,
  buildMatchupShareText,
} from './runCard.js'

const textEncoder = new globalThis.TextEncoder()

const unfoldIcs = (ics) => ics
  .split('\r\n')
  .filter((line) => line.length > 0)
  .reduce((lines, line) => {
    if (line.startsWith(' ')) {
      lines[lines.length - 1] += line.slice(1)
      return lines
    }

    lines.push(line)
    return lines
  }, [])

const match = {
  id: 'match-devon',
  dateTime: '2026-08-03T22:00:00.000Z',
  target: 15,
  scoringMode: 'twos',
  winByTwo: true,
  stake: 40,
}

const opponent = {
  name: 'Devon Lee',
  elo: 1511,
  availability: 'Tomorrow · 6:00 PM',
}

const court = {
  name: 'McCarren Park Courts',
  shortName: 'McCarren',
  neighborhood: 'Williamsburg',
  borough: 'Brooklyn',
  mapsQuery: 'McCarren Park Courts, 50 Bedford Ave, Brooklyn, NY',
  courtNote: 'Wind can carry on the north hoop.',
}

describe('buildCalendarEvent', () => {
  it('returns a valid ICS payload with escaped values and UTC timestamps', () => {
    const ics = buildCalendarEvent(match, opponent, court)

    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('UID:match-devon@checkball.demo')
    expect(ics).toContain('DTSTART:20260803T220000Z')
    expect(ics).toContain('DTEND:20260803T230000Z')
    expect(ics).toContain('SUMMARY:CHECKBALL Demo Run Card: Miles Carter vs Devon Lee')
    expect(ics).toContain('LOCATION:McCarren Park Courts\\, Williamsburg\\, Brooklyn')
    expect(ics).toContain('Wind can carry on the north hoop.')
    expect(ics).toContain('Demo credits only. No cash value.')
    expect(ics).toContain('\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n')
  })

  it('folds every content line to 75 UTF-8 octets, preserves CRLF, and unfolds long escaped text correctly', () => {
    const longEvent = buildCalendarEvent(
      {
        ...match,
        id: 'match-zoe',
      },
      {
        ...opponent,
        name: 'Zoë Alvarez International Range Artist Deluxe',
      },
      {
        name: 'Hamilton Fish Recreation Center Championship Court Annex',
        neighborhood: 'Lower East Side Waterfront Corridor',
        borough: 'Manhattan',
        mapsQuery: 'Hamilton Fish Recreation Center Championship Court Annex, New York, NY',
        courtNote: 'Bring both balls, wipe the lane; backboard is slick\\damp\nArrive early for the south gate.',
      },
    )

    const physicalLines = longEvent.split('\r\n').filter((line) => line.length > 0)
    const unfoldedLines = unfoldIcs(longEvent)
    const summaryLine = unfoldedLines.find((line) => line.startsWith('SUMMARY:'))
    const locationLine = unfoldedLines.find((line) => line.startsWith('LOCATION:'))
    const descriptionLine = unfoldedLines.find((line) => line.startsWith('DESCRIPTION:'))

    expect(physicalLines.every((line) => textEncoder.encode(line).length <= 75)).toBe(true)
    expect(longEvent).toContain('\r\n ')
    expect(summaryLine).toBe('SUMMARY:CHECKBALL Demo Run Card: Miles Carter vs Zoë Alvarez International Range Artist Deluxe')
    expect(summaryLine).not.toContain('\\:')
    expect(locationLine).toBe('LOCATION:Hamilton Fish Recreation Center Championship Court Annex\\, Lower East Side Waterfront Corridor\\, Manhattan')
    expect(descriptionLine).toContain('Court note: Bring both balls\\, wipe the lane\\; backboard is slick\\\\damp\\nArrive early for the south gate.')
    expect(unfoldedLines).toContain('DTSTART:20260803T220000Z')
    expect(unfoldedLines).toContain('DTEND:20260803T230000Z')
    expect(unfoldedLines.at(0)).toBe('BEGIN:VCALENDAR')
    expect(unfoldedLines.at(-1)).toBe('END:VCALENDAR')
  })
})

describe('buildDirectionsUrl', () => {
  it('encodes the Google Maps destination query correctly', () => {
    expect(buildDirectionsUrl(court)).toBe('https://www.google.com/maps/dir/?api=1&destination=McCarren%20Park%20Courts%2C%2050%20Bedford%20Ave%2C%20Brooklyn%2C%20NY')
  })
})

describe('buildMatchupShareText', () => {
  it('returns a truthful matchup brief for clipboard sharing', () => {
    expect(buildMatchupShareText(match, opponent, court, {
      compatibility: 84,
      winProbabilityPercent: 38,
      projectedWinDelta: 15,
      projectedLossDelta: -9,
      projectedEloOnWin: 1443,
      projectedEloOnLoss: 1419,
    })).toContain('CHECKBALL demo matchup brief')
    expect(buildMatchupShareText(match, opponent, court, {
      compatibility: 84,
      winProbabilityPercent: 38,
      projectedWinDelta: 15,
      projectedLossDelta: -9,
      projectedEloOnWin: 1443,
      projectedEloOnLoss: 1419,
    })).toContain('Miles Carter vs Devon Lee')
    expect(buildMatchupShareText(match, opponent, court, {
      compatibility: 84,
      winProbabilityPercent: 38,
      projectedWinDelta: 15,
      projectedLossDelta: -9,
      projectedEloOnWin: 1443,
      projectedEloOnLoss: 1419,
    })).toContain('Compatibility at McCarren: 84%')
    expect(buildMatchupShareText(match, opponent, court, {
      compatibility: 84,
      winProbabilityPercent: 38,
      projectedWinDelta: 15,
      projectedLossDelta: -9,
      projectedEloOnWin: 1443,
      projectedEloOnLoss: 1419,
    })).toContain('Win probability: 38%')
    expect(buildMatchupShareText(match, opponent, court, {
      compatibility: 84,
      winProbabilityPercent: 38,
      projectedWinDelta: 15,
      projectedLossDelta: -9,
      projectedEloOnWin: 1443,
      projectedEloOnLoss: 1419,
    })).toContain('Projected Elo: 1443 on a win (+15), 1419 on a loss (-9)')
    expect(buildMatchupShareText(match, opponent, court, {
      compatibility: 84,
      winProbabilityPercent: 38,
      projectedWinDelta: 15,
      projectedLossDelta: -9,
      projectedEloOnWin: 1443,
      projectedEloOnLoss: 1419,
    })).toContain('Demo credits only. No cash value.')
  })
})
