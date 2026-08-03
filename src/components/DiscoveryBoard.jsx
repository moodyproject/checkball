import { useEffect, useMemo, useRef, useState } from 'react'
import { DEMO_COURT_ID } from '../data/demoIds.js'
import { calculateWinRate, filterAndRankPlayers, getMatchupIntel, selectQuickMatch } from '../domain/game.js'
import { Icon } from './Icon.jsx'
import { CourtMap } from './CourtMap.jsx'

const stakeOptions = [10, 20, 40, 60]
const formatSignedDelta = (value) => `${value >= 0 ? '+' : ''}${value}`

export function DiscoveryBoard({ profile, players, courts, onChallenge }) {
  const [filters, setFilters] = useState({ maxDistance: 4, eloTolerance: 150, stake: 20 })
  const [quickMatchState, setQuickMatchState] = useState('idle')
  const [lineupMode, setLineupMode] = useState('lineup')
  const [selectedId, setSelectedId] = useState(null)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)
  const revealTimerRef = useRef(null)
  const revealVersionRef = useRef(0)
  const dossierRef = useRef(null)
  const matches = useMemo(
    () => filterAndRankPlayers(players, profile.elo, filters),
    [players, profile.elo, filters],
  )
  const selectedPlayer = matches.find((player) => player.id === selectedId) ?? matches[0] ?? null
  const selectedCourt = courts.find((court) => court.id === selectedPlayer?.courtId) ?? null
  const matchupIntel = selectedPlayer ? getMatchupIntel(profile, selectedPlayer) : null
  const comparisonRows = selectedPlayer ? [
    ['Offense', profile.scouting?.offense, selectedPlayer.scouting?.offense],
    ['Defense', profile.scouting?.defense, selectedPlayer.scouting?.defense],
    ['Pace', profile.scouting?.pace, selectedPlayer.scouting?.pace],
  ] : []

  const cancelPendingReveal = () => {
    revealVersionRef.current += 1
    if (revealTimerRef.current !== null) {
      window.clearTimeout(revealTimerRef.current)
      revealTimerRef.current = null
    }
  }

  const resetQuickMatch = () => {
    cancelPendingReveal()
    setQuickMatchState('idle')
  }

  const updateFilter = (key, value) => {
    resetQuickMatch()
    setFilters((current) => ({ ...current, [key]: Number(value) }))
  }

  useEffect(() => {
    if (selectedId && matches.some((player) => player.id === selectedId)) return
    setSelectedId(matches[0]?.id ?? null)
  }, [matches, selectedId])

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setPrefersReducedMotion(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])

  useEffect(() => () => {
    cancelPendingReveal()
  }, [])

  const focusDossier = () => {
    window.requestAnimationFrame(() => dossierRef.current?.focus())
  }

  const revealSelection = (player, state) => {
    cancelPendingReveal()
    setSelectedId(player?.id ?? null)
    setQuickMatchState(state)
    setLineupMode('lineup')
    focusDossier()
  }

  const runQuickMatch = () => {
    cancelPendingReveal()
    const candidate = selectQuickMatch(players, profile.elo, filters)
    if (prefersReducedMotion) {
      revealSelection(candidate, candidate ? 'found' : 'empty')
      return
    }

    const revealVersion = revealVersionRef.current
    setQuickMatchState('scanning')
    revealTimerRef.current = window.setTimeout(() => {
      if (revealVersionRef.current !== revealVersion) return
      revealSelection(candidate, candidate ? 'found' : 'empty')
      revealTimerRef.current = null
    }, 520)
  }

  const broadenSearch = () => {
    resetQuickMatch()
    setFilters({ maxDistance: 6, eloTolerance: 300, stake: 20 })
  }

  const statusMessage = quickMatchState === 'found'
    ? `Quick Match locked ${selectedPlayer?.name} at ${selectedCourt?.shortName}.`
    : quickMatchState === 'empty'
      ? 'No compatible run in the current filter window.'
      : quickMatchState === 'scanning'
        ? 'Scanning the current run card.'
        : selectedPlayer
          ? `${matches.length} compatible NYC runs in the current filter window.`
          : 'Adjust filters to bring a live opponent into range.'

  return (
    <section className="discovery" id="discover" aria-labelledby="discover-title">
      <div className="radar-hero">
        <div className="radar-copy">
          <p className="eyebrow">Live Court Radar</p>
          <h2 id="discover-title">Find the one clean run.</h2>
          <p>The opening card answers the whole question at once: who is playable, where the run happens, what the matchup says, and what the Elo swing looks like.</p>
        </div>
        <div className="radar-snapshot" aria-label="Current run overview">
          <div><span>Live runs</span><strong>{String(matches.length).padStart(2, '0')}</strong></div>
          <div><span>Selected</span><strong>{selectedPlayer?.initials ?? '—'}</strong></div>
          <div><span>Court</span><strong>{selectedCourt?.shortName ?? 'Reset'}</strong></div>
        </div>
      </div>

      <div className="filter-bar filter-bar--radar" aria-label="Match filters">
        <div className="filter-stack">
          <label>
            <span>Maximum distance <strong>{filters.maxDistance} mi</strong></span>
            <input type="range" min="1" max="6" step="0.5" value={filters.maxDistance} onChange={(event) => updateFilter('maxDistance', event.target.value)} />
          </label>
          <label>
            <span>Elo tolerance <strong>±{filters.eloTolerance}</strong></span>
            <input type="range" min="25" max="300" step="25" value={filters.eloTolerance} onChange={(event) => updateFilter('eloTolerance', event.target.value)} />
          </label>
          <fieldset>
            <legend>Demo stake</legend>
            <div className="segmented segmented--compact">
              {stakeOptions.map((amount) => (
                <label key={amount} className={filters.stake === amount ? 'is-selected' : ''}>
                  <input type="radio" name="stake-filter" value={amount} checked={filters.stake === amount} onChange={(event) => updateFilter('stake', event.target.value)} />
                  {amount} CR
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="radar-action-rail">
          <button className="button button--primary button--hero" type="button" onClick={runQuickMatch}>
            Find my run <Icon name="arrow" size={18} />
          </button>
          <p className="radar-status" role="status" aria-live="polite">{statusMessage}</p>
          <p className="radar-note">CHECKBALL demo scouting only. No live occupancy, weather, traffic, or money movement.</p>
        </div>
      </div>

      <div className="radar-workspace">
        <article
          ref={dossierRef}
          className={`opponent-dossier opponent-dossier--${quickMatchState}`}
          aria-labelledby="selected-opponent-title"
          tabIndex="-1"
        >
          {selectedPlayer && selectedCourt && matchupIntel ? (
            <>
              <div className="dossier-header">
                <div>
                  <p className="eyebrow">{selectedPlayer.scouting.label}</p>
                  <h3 id="selected-opponent-title">Miles vs {selectedPlayer.name}</h3>
                  <p>{selectedPlayer.scouting.report}</p>
                </div>
                <button className="button button--primary button--hero" type="button" onClick={() => onChallenge(selectedPlayer, filters.stake)}>
                  Challenge now <Icon name="arrow" size={18} />
                </button>
              </div>

              <div className="dossier-topline">
                <div className="versus-chip">
                  <span className="avatar avatar--small">{profile.initials}</span>
                  <strong>VS</strong>
                  <span className="avatar avatar--small">{selectedPlayer.initials}</span>
                </div>
                <div><span>Compatibility</span><strong>{selectedPlayer.compatibility}%</strong></div>
                <div><span>Win probability</span><strong>{matchupIntel.winProbabilityPercent}%</strong></div>
                <div>
                  <span>Projected Elo</span>
                  <div className="metric-stack">
                    <strong>{matchupIntel.projectedEloOnWin} / {matchupIntel.projectedEloOnLoss}</strong>
                    <small>Win {formatSignedDelta(matchupIntel.projectedWinDelta)} · Loss {formatSignedDelta(matchupIntel.projectedLossDelta)}</small>
                  </div>
                </div>
              </div>

              <div className="dossier-grid">
                <section className="dossier-panel">
                  <div className="dossier-panel__heading">
                    <strong>Matchup board</strong>
                    <span>{selectedPlayer.scouting.archetype} · {selectedPlayer.style}</span>
                  </div>
                  <div className="comparison-list">
                    {comparisonRows.map(([label, mine, theirs]) => (
                      <div key={label} className="comparison-row">
                        <b>{mine}</b>
                        <span>{label}</span>
                        <b>{theirs}</b>
                      </div>
                    ))}
                  </div>
                  <div className="form-strip" aria-label={`${selectedPlayer.name} recent form`}>
                    <span>Form</span>
                    {selectedPlayer.scouting.form.map((result, index) => (
                      <i key={`${selectedPlayer.id}-${index}`} className={`form-pill form-pill--${result.toLowerCase()}`}>{result}</i>
                    ))}
                    <small>{calculateWinRate(selectedPlayer.wins, selectedPlayer.losses)}% win rate</small>
                  </div>
                </section>

                <section className="dossier-panel">
                  <div className="dossier-panel__heading">
                    <strong>Scouting strengths</strong>
                    <span>Pressure point included</span>
                  </div>
                  <ul className="strength-list">
                    {selectedPlayer.scouting.strengths.map((strength) => <li key={strength}>{strength}</li>)}
                  </ul>
                  <p className="pressure-point"><strong>Pressure point:</strong> {selectedPlayer.scouting.pressurePoint}</p>
                </section>

                <section className="dossier-panel dossier-panel--court">
                  <div className="dossier-panel__heading">
                    <strong>Court context</strong>
                    <span>{selectedCourt.shortName}</span>
                  </div>
                  <dl className="court-facts">
                    <div><dt>Court</dt><dd>{selectedCourt.name}</dd></div>
                    <div><dt>Distance</dt><dd>{selectedPlayer.distance} mi</dd></div>
                    <div><dt>Availability</dt><dd>{selectedPlayer.availability}</dd></div>
                    <div><dt>Surface</dt><dd>{selectedCourt.surface}</dd></div>
                    <div><dt>Lights</dt><dd>{selectedCourt.lights}</dd></div>
                    <div><dt>Crowd</dt><dd>{selectedCourt.crowd}</dd></div>
                  </dl>
                </section>
              </div>
            </>
          ) : (
            <div className="empty-state empty-state--radar">
              <span className="empty-ball" aria-hidden="true" />
              <h3>No clean match in range.</h3>
              <p>Increase distance or Elo tolerance, or reset the run card to a 20 credit search.</p>
              <button type="button" onClick={broadenSearch}>Broaden search</button>
            </div>
          )}
        </article>

        <CourtMap
          courts={courts}
          players={matches}
          selectedPlayer={selectedPlayer}
          selectedCourt={selectedCourt}
          originCourtId={profile.homeCourtId ?? DEMO_COURT_ID.TOMPKINS}
          onSelectPlayer={(player) => revealSelection(player, 'found')}
          scanState={quickMatchState}
        />
      </div>

      <div className="lineup-board">
        <div className="lineup-board__header">
          <div>
            <p className="eyebrow">Full lineup</p>
            <h3>Compatible opponents</h3>
          </div>
          <div className="lineup-toggle" role="group" aria-label="Opponent board mode">
            <button type="button" className={lineupMode === 'lineup' ? 'is-active' : ''} aria-pressed={lineupMode === 'lineup'} onClick={() => setLineupMode('lineup')}>Lineup</button>
            <button type="button" className={lineupMode === 'poster' ? 'is-active' : ''} aria-pressed={lineupMode === 'poster'} onClick={() => { setLineupMode('poster'); focusDossier() }}>Poster</button>
          </div>
        </div>
        {lineupMode === 'poster' ? (
          <p className="lineup-board__poster-note">Poster mode keeps the selected opponent and challenge CTA in focus. Switch back to lineup to browse the full queue.</p>
        ) : matches.length ? (
          <div className="player-list player-list--radar">
            {matches.map((player, index) => {
              const court = courts.find((item) => item.id === player.courtId)
              return (
                <article
                  key={player.id}
                  className={`player-row ${selectedPlayer?.id === player.id ? 'is-selected' : ''}`}
                  onMouseEnter={() => setSelectedId(player.id)}
                >
                  <button
                    className="player-row__select"
                    type="button"
                    onClick={() => revealSelection(player, 'found')}
                    aria-label={`Show ${player.name} on the run card. Elo ${player.elo}, record ${player.wins} wins and ${player.losses} losses, ${player.distance} miles away, ${player.compatibility} percent compatibility.`}
                  >
                    <span className="player-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="avatar">{player.initials}</span>
                    <span className="player-name"><strong>{player.name}</strong><small>{player.scouting.archetype}</small></span>
                    <span className="player-rating"><strong>{player.elo}</strong><small>Elo</small></span>
                    <span className="player-record"><strong>{player.wins}–{player.losses}</strong><small>record</small></span>
                    <span className="player-location"><strong>{court?.shortName}</strong><small>{player.distance} mi · {player.availability}</small></span>
                    <span className="compat-score"><strong>{player.compatibility}</strong><small>match</small></span>
                  </button>
                  <button className="challenge-button" type="button" onClick={() => onChallenge(player, filters.stake)} aria-label={`Challenge ${player.name}`}>
                    Challenge <Icon name="arrow" size={17} />
                  </button>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="empty-state empty-state--lineup">
            <span className="empty-ball" aria-hidden="true" />
            <h3>No lineup to rank.</h3>
            <p>Change distance, Elo tolerance, or demo stake to rebuild the queue.</p>
          </div>
        )}
      </div>
    </section>
  )
}
