const ICS_LINE_BREAK = '\r\n'
const ICS_LINE_OCTET_LIMIT = 75
const ONE_HOUR_MS = 60 * 60 * 1000
const TEXT_ENCODER = new globalThis.TextEncoder()

const formatUtcIcsDate = (value) => new Date(value)
  .toISOString()
  .replace(/[-:]/g, '')
  .replace(/\.\d{3}Z$/, 'Z')

const getUtf8Length = (value) => TEXT_ENCODER.encode(value).length

const escapeIcsText = (value) => String(value)
  .replace(/\\/g, '\\\\')
  .replace(/\r\n|\r|\n/g, '\\n')
  .replace(/,/g, '\\,')
  .replace(/;/g, '\\;')

const foldIcsLine = (line) => {
  if (getUtf8Length(line) <= ICS_LINE_OCTET_LIMIT) return [line]

  const segments = []
  let current = ''

  for (const character of Array.from(line)) {
    const prefix = segments.length === 0 ? '' : ' '
    const candidate = `${current}${character}`

    if (current && getUtf8Length(`${prefix}${candidate}`) > ICS_LINE_OCTET_LIMIT) {
      segments.push(`${prefix}${current}`)
      current = character
      continue
    }

    current = candidate
  }

  if (current) {
    const prefix = segments.length === 0 ? '' : ' '
    segments.push(`${prefix}${current}`)
  }

  return segments
}

const resolveCourtLabel = (court) => [court.name, court.neighborhood, court.borough].filter(Boolean).join(', ')

const describeRules = (match) => `First to ${match.target}, ${match.scoringMode === 'ones' ? '1s and 2s' : '2s and 3s'}, ${match.winByTwo ? 'win by 2' : 'straight finish'}`
const formatSignedDelta = (value) => `${value >= 0 ? '+' : ''}${value}`

export function buildCalendarEvent(match, opponent, court) {
  const start = new Date(match.dateTime)
  const end = new Date(start.getTime() + ONE_HOUR_MS)
  const description = [
    `CHECKBALL demo scouting run card.`,
    `Matchup: Miles Carter vs ${opponent.name}.`,
    `Court: ${resolveCourtLabel(court)}.`,
    `Rules: ${describeRules(match)}.`,
    `Stake: ${match.stake} demo credits each.`,
    court.courtNote ? `Court note: ${court.courtNote}` : null,
    'Demo credits only. No cash value.',
  ].filter(Boolean).join('\n')

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CHECKBALL//Demo Run Card//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${match.id}@checkball.demo`,
    `DTSTAMP:${formatUtcIcsDate(Date.now())}`,
    `DTSTART:${formatUtcIcsDate(start)}`,
    `DTEND:${formatUtcIcsDate(end)}`,
    `SUMMARY:${escapeIcsText(`CHECKBALL Demo Run Card: Miles Carter vs ${opponent.name}`)}`,
    `LOCATION:${escapeIcsText(resolveCourtLabel(court))}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .flatMap(foldIcsLine)
    .join(ICS_LINE_BREAK) + ICS_LINE_BREAK
}

export function buildDirectionsUrl(court) {
  const destination = court.mapsQuery ?? resolveCourtLabel(court)
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
}

export function buildMatchupShareText(match, opponent, court, intel) {
  const compatibilityLabel = court.shortName ?? resolveCourtLabel(court)

  return [
    'CHECKBALL demo matchup brief',
    `Miles Carter vs ${opponent.name}`,
    `${resolveCourtLabel(court)} · ${new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(match.dateTime))}`,
    `Rules: ${describeRules(match)}`,
    `Compatibility at ${compatibilityLabel}: ${intel.compatibility}%`,
    `Win probability: ${intel.winProbabilityPercent}%`,
    `Projected Elo: ${intel.projectedEloOnWin} on a win (${formatSignedDelta(intel.projectedWinDelta)}), ${intel.projectedEloOnLoss} on a loss (${formatSignedDelta(intel.projectedLossDelta)})`,
    `Stake: ${match.stake} demo credits each`,
    'CHECKBALL demo scouting data only. Demo credits only. No cash value.',
  ].join('\n')
}
