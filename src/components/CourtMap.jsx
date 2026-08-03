import { Icon } from './Icon.jsx'

const buildRoutePath = (origin, target) => {
  if (!origin || !target) return ''

  const controlX = (origin.x + target.x) / 2 + (target.x >= origin.x ? 5 : -5)
  const controlY = Math.min(origin.y, target.y) - 9
  return `M ${origin.x} ${origin.y} Q ${controlX} ${controlY} ${target.x} ${target.y}`
}

const networkPairs = [
  ['tompkins', 'west-4th'],
  ['tompkins', 'rucker'],
  ['tompkins', 'brooklyn-bridge'],
  ['brooklyn-bridge', 'mccarren'],
  ['mccarren', 'lincoln-terrace'],
  ['tompkins', 'astoria'],
  ['astoria', 'maurice'],
  ['rucker', 'dyckman'],
]

export function CourtMap({ courts, players, selectedPlayer, selectedCourt, originCourtId, onSelectPlayer, scanState }) {
  const playerByCourt = new Map(players.map((player) => [player.courtId, player]))
  const courtById = new Map(courts.map((court) => [court.id, court]))
  const originCourt = courtById.get(originCourtId)
  const selectedRoute = buildRoutePath(originCourt, selectedCourt)

  return (
    <div className={`court-map ${scanState === 'scanning' ? 'is-scanning' : ''}`} aria-label="Interactive map of New York City basketball courts">
      <div className="court-map__heading">
        <div>
          <p className="eyebrow">Court network</p>
          <h3>Tompkins route grid</h3>
        </div>
        <span className="map-live"><i /> {players.length} live options</span>
      </div>
      <div className="map-canvas">
        <svg viewBox="0 0 100 100" role="img" aria-label="Stylized map showing Manhattan, Brooklyn, and Queens">
          <defs>
            <radialGradient id="mapGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(232,91,36,0.28)" />
              <stop offset="100%" stopColor="rgba(232,91,36,0)" />
            </radialGradient>
          </defs>
          <rect className="map-bg" width="100" height="100" rx="2" />
          <path className="map-land" d="M25 4 41 7 45 21 43 38 48 56 41 69 29 58 31 41 27 24Z" />
          <path className="map-land" d="M43 61 61 48 78 50 94 66 90 92 59 92 38 79Z" />
          <path className="map-land map-land--quiet" d="M60 20 89 18 96 49 76 59 55 47Z" />
          <path className="map-waterline" d="M51 8c4 16 2 33 7 45M35 64c11 5 17 15 23 24" />
          <path className="map-gridline" d="M0 24h100M0 50h100M0 76h100M18 0v100M46 0v100M73 0v100" />
          {networkPairs.map(([fromId, toId]) => {
            const from = courtById.get(fromId)
            const to = courtById.get(toId)
            if (!from || !to) return null
            return <path key={`${fromId}-${toId}`} className="map-network" d={buildRoutePath(from, to)} />
          })}
          {selectedRoute && <path className="map-route" d={selectedRoute} />}
          {selectedCourt && <circle className="map-route-glow" cx={selectedCourt.x} cy={selectedCourt.y} r="10" fill="url(#mapGlow)" />}
          <text x="26" y="35">MANHATTAN</text>
          <text x="60" y="88">BROOKLYN</text>
          <text x="72" y="39">QUEENS</text>
        </svg>
        {courts.map((court) => {
          const player = playerByCourt.get(court.id)
          const isSelected = player?.id === selectedPlayer?.id
          const isOrigin = court.id === originCourtId
          return (
            <button
              key={court.id}
              type="button"
              className={`map-pin ${player ? 'has-player' : ''} ${isSelected ? 'is-selected' : ''} ${isOrigin ? 'is-origin' : ''}`}
              style={{ left: `${court.x}%`, top: `${court.y}%` }}
              onClick={() => player && onSelectPlayer(player)}
              disabled={!player}
              aria-label={player ? `${court.name}: ${player.name}, ${player.compatibility}% compatible` : `${court.name}: no matching player`}
              aria-pressed={isSelected}
            >
              <span>{player ? player.initials : <Icon name="pin" size={12} />}</span>
            </button>
          )
        })}
      </div>
      <div className="map-detail" aria-live="polite">
        {selectedPlayer && selectedCourt ? (
          <>
            <div>
              <p className="map-detail__label">Route locked</p>
              <strong>{originCourt?.shortName} to {selectedCourt.shortName}</strong>
              <span>{selectedCourt.surface} · {selectedCourt.lights} · {selectedCourt.courtNote}</span>
            </div>
            <b>{selectedPlayer.distance} mi</b>
          </>
        ) : (
          <>
            <Icon name="pin" />
            <span>Select a live pin or run Quick Match.</span>
          </>
        )}
      </div>
    </div>
  )
}
