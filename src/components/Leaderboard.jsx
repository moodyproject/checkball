export function Leaderboard({ leaders, profile }) {
  const rows = [...leaders, { id: profile.id, name: profile.name, neighborhood: 'East Village', elo: profile.elo, movement: profile.movement }]
    .sort((a, b) => b.elo - a.elo)
    .slice(0, 7)

  const movementLabel = (movement) => movement > 0
    ? `Up ${movement} ${movement === 1 ? 'place' : 'places'}`
    : movement < 0
      ? `Down ${Math.abs(movement)} ${movement === -1 ? 'place' : 'places'}`
      : 'No rank movement'

  return (
    <section className="leaderboard" id="leaderboard" aria-labelledby="leaderboard-title">
      <div className="section-heading">
        <div><p className="eyebrow">NYC weekly ladder</p><h2 id="leaderboard-title">City rankings</h2></div>
        <span className="updated-label">Updates after each confirmed result</span>
      </div>
      <div className="leaderboard-table" role="table" aria-label="New York City Elo leaderboard">
        <div className="leaderboard-head" role="row"><span role="columnheader">Rank</span><span role="columnheader">Player</span><span role="columnheader">Neighborhood</span><span role="columnheader">Move</span><span role="columnheader">Elo</span></div>
        {rows.map((player, index) => (
          <div className={`leaderboard-row ${player.id === profile.id ? 'is-you' : ''}`} role="row" key={player.id}>
            <span className="rank-number" role="cell">{String(index + 1).padStart(2, '0')}</span>
            <strong role="cell">{player.name}{player.id === profile.id && <small>You</small>}</strong>
            <span role="cell">{player.neighborhood}</span>
            <span role="cell" aria-label={movementLabel(player.movement)} className={player.movement > 0 ? 'positive' : player.movement < 0 ? 'negative' : ''}>{player.movement > 0 ? `↑ ${player.movement}` : player.movement < 0 ? `↓ ${Math.abs(player.movement)}` : '—'}</span>
            <b role="cell">{player.elo}</b>
          </div>
        ))}
      </div>
    </section>
  )
}
