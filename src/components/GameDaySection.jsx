import { calculateRunCardCompatibility, getMatchupIntel } from '../domain/game.js'
import { buildCalendarEvent, buildDirectionsUrl, buildMatchupShareText } from '../domain/runCard.js'
import { Icon } from './Icon.jsx'

const countdownParts = (target, now) => {
  const diff = Math.max(0, new Date(target).getTime() - now)
  const totalSeconds = Math.floor(diff / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60

  return [
    { label: 'Days', value: days },
    { label: 'Hours', value: hours },
    { label: 'Minutes', value: minutes },
    { label: 'Seconds', value: seconds },
  ]
}

function downloadFile(filename, content) {
  const blob = new window.Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => window.URL.revokeObjectURL(url), 0)
}

async function copyText(text) {
  if (window.navigator.clipboard?.writeText) {
    await window.navigator.clipboard.writeText(text)
    return true
  }

  const input = document.createElement('textarea')
  input.value = text
  input.setAttribute('readonly', '')
  input.style.position = 'absolute'
  input.style.left = '-9999px'
  document.body.append(input)
  input.select()
  const success = document.execCommand('copy')
  input.remove()
  if (!success) throw new Error('Copy failed')
  return true
}

const formatSignedDelta = (value) => `${value >= 0 ? '+' : ''}${value}`

export function GameDaySection({ match, opponent, court, profile, now, onNotice }) {
  if (!match || !opponent || !court) {
    return (
      <section className="game-day game-day--empty" id="game-day" aria-labelledby="game-day-title">
        <div className="section-heading">
          <div><p className="eyebrow">Game day</p><h2 id="game-day-title">No accepted future run</h2></div>
        </div>
        <p className="game-day__empty-copy">Accept a future challenge to generate a live run card with countdown, directions, calendar export, and a demo matchup brief.</p>
      </section>
    )
  }

  const intel = getMatchupIntel(profile, opponent)
  const hasTippedOff = new Date(match.dateTime).getTime() <= now
  const compatibility = calculateRunCardCompatibility(profile, opponent, {
    distanceOverride: court.distanceFromHome,
  })
  const mapsUrl = buildDirectionsUrl(court)
  const shareText = buildMatchupShareText(match, opponent, court, { ...intel, compatibility })

  const downloadCalendar = () => {
    try {
      downloadFile(`checkball-${match.id}.ics`, buildCalendarEvent(match, opponent, court))
      onNotice('Run card calendar downloaded.')
    } catch {
      onNotice('Calendar download is unavailable in this browser.')
    }
  }

  const copyBrief = async () => {
    try {
      await copyText(shareText)
      onNotice('Matchup brief copied.')
    } catch {
      onNotice('Clipboard copy is unavailable in this browser.')
    }
  }

  return (
    <section className="game-day" id="game-day" aria-labelledby="game-day-title">
      <div className="section-heading">
        <div><p className="eyebrow">Game day</p><h2 id="game-day-title">{hasTippedOff ? 'Live accepted run card' : 'Next accepted run card'}</h2></div>
        <span className="updated-label">Client-side countdown and exports only</span>
      </div>

      <div className="game-day__grid">
        <div className="game-day__countdown" aria-label="Countdown to tipoff">
          <p className="eyebrow">{hasTippedOff ? 'Result window open' : 'Countdown'}</p>
          <h3>{opponent.name}</h3>
          <span>{court.name} · {new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(match.dateTime))}</span>
          <div className="countdown-grid">
            {countdownParts(match.dateTime, now).map((part) => (
              <div key={part.label}>
                <strong>{String(part.value).padStart(2, '0')}</strong>
                <span>{part.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="game-day__details">
          <div className="game-day__meta">
            <div><span>Rules</span><strong>To {match.target} · {match.scoringMode === 'ones' ? '1s + 2s' : '2s + 3s'} · {match.winByTwo ? 'win by 2' : 'straight'}</strong></div>
            <div><span>Stake</span><strong>{match.stake} demo CR each</strong></div>
            <div><span>Compatibility here</span><strong>{compatibility}%</strong></div>
            <div><span>Win probability</span><strong>{intel.winProbabilityPercent}%</strong></div>
            <div>
              <span>Projected Elo</span>
              <div className="metric-stack">
                <strong>{intel.projectedEloOnWin} / {intel.projectedEloOnLoss}</strong>
                <small>Win {formatSignedDelta(intel.projectedWinDelta)} · Loss {formatSignedDelta(intel.projectedLossDelta)}</small>
              </div>
            </div>
          </div>
          <p className="game-day__note">Directions open Google Maps with the selected court destination. Compatibility, calendar export, and copied brief are generated locally from the selected CHECKBALL demo court and matchup. No live occupancy, weather, or traffic claims.</p>
          <div className="game-day__actions">
            <a className="button button--primary" href={mapsUrl} target="_blank" rel="noreferrer">
              <Icon name="pin" size={17} />
              Directions
            </a>
            <button className="button button--dark" type="button" onClick={downloadCalendar}>
              <Icon name="calendar" size={17} />
              Download .ics
            </button>
            <button className="button button--ghost" type="button" onClick={() => void copyBrief()}>
              <Icon name="copy" size={17} />
              Copy brief
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
