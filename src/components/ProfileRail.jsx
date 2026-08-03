import { calculateWinRate } from '../domain/game.js'
import { Icon } from './Icon.jsx'

export function ProfileRail({
  profile,
  availableCredits,
  committedStake,
  gameDayMatch,
  gameDayOpponent,
  gameDayCourt,
  nextTipoff,
  nextTipoffOpponent,
  nextTipoffCourt,
  now,
}) {
  const winRate = calculateWinRate(profile.wins, profile.losses)
  const scouting = profile.scouting
  const gameDayIsLive = gameDayMatch && new Date(gameDayMatch.dateTime).getTime() <= now
  const featuredMatch = gameDayIsLive ? gameDayMatch : nextTipoff ?? gameDayMatch
  const featuredOpponent = gameDayIsLive ? gameDayOpponent : nextTipoffOpponent ?? gameDayOpponent
  const featuredCourt = gameDayIsLive ? gameDayCourt : nextTipoffCourt ?? gameDayCourt

  return (
    <aside className="profile-rail" aria-label="Player profile">
      <p className="profile-rail__eyebrow">The Run Card for NYC 1v1</p>
      <div className="profile-lockup">
        <span className="avatar avatar--large">{profile.initials}</span>
        <div>
          <p className="eyebrow">Live from {profile.homeCourt}</p>
          <h1>{profile.name}</h1>
          <p className="muted">{scouting?.label ?? 'CHECKBALL demo scouting'} · Demo credits only</p>
        </div>
      </div>

      <div className="rating-display">
        <div>
          <span>Current Elo</span>
          <strong>{profile.elo}</strong>
        </div>
        <div className="rating-ring" style={{ '--rating': `${winRate * 3.6}deg` }}>
          <span>{winRate}%</span>
          <small>win rate</small>
        </div>
      </div>

      <dl className="profile-stats">
        <div><dt>Record</dt><dd>{profile.wins}–{profile.losses}</dd></div>
        <div><dt>Streak</dt><dd>{profile.streak > 0 ? `W${profile.streak}` : '—'}</dd></div>
        <div><dt>Available credits</dt><dd title={`${profile.credits} CR balance · ${committedStake} CR committed`}>{availableCredits} CR</dd></div>
      </dl>

      {scouting && (
        <div className="profile-scouting">
          <div className="section-kicker"><Icon name="users" size={16} /> Miles report</div>
          <p>{scouting.report}</p>
          <div className="profile-badges">
            <span>{scouting.archetype}</span>
            <span>{scouting.style}</span>
          </div>
        </div>
      )}

      {featuredMatch && featuredOpponent && featuredCourt ? (
        <div className="next-tipoff">
          <div className="section-kicker"><Icon name="clock" size={16} /> {gameDayIsLive ? 'Game live now' : 'Next tip-off'}</div>
          <strong>{featuredOpponent.name}</strong>
          <span>{featuredCourt.shortName} · {new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(featuredMatch.dateTime))}</span>
          <a href="#game-day">{gameDayIsLive ? 'Open live run card' : 'Open run card'} <Icon name="arrow" size={16} /></a>
        </div>
      ) : (
        <div className="next-tipoff next-tipoff--empty">
          <div className="section-kicker">Schedule open</div>
          <strong>No accepted game</strong>
          <a href="#discover">Find a matchup <Icon name="arrow" size={16} /></a>
        </div>
      )}
    </aside>
  )
}
