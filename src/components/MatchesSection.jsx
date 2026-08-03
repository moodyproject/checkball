import { formatMatchDate } from '../domain/game.js'
import { getAcceptEligibility, getReportEligibility } from '../domain/state.js'
import { Icon } from './Icon.jsx'

const statusMeta = {
  accepted: {
    title: 'Accepted',
    subtitle: 'Locked run cards',
    label: 'Game on',
  },
  incoming: {
    title: 'Incoming',
    subtitle: 'Response needed',
    label: 'Needs response',
  },
  outgoing: {
    title: 'Outgoing',
    subtitle: 'Waiting on opponent',
    label: 'Awaiting reply',
  },
}

export function MatchesSection({ challenges, profile, players, courts, now, onAccept, onCancel, onReport }) {
  const grouped = ['accepted', 'incoming', 'outgoing'].map((status) => ({
    status,
    ...statusMeta[status],
    matches: challenges.filter((match) => match.status === status),
  })).filter((group) => group.matches.length)

  return (
    <section className="matches-section" id="matches" aria-labelledby="matches-title">
      <div className="section-heading">
        <div><p className="eyebrow">Challenge board</p><h2 id="matches-title">Active matches</h2></div>
        <span className="shot-clock"><small>LIVE</small>{String(challenges.length).padStart(2, '0')}</span>
      </div>
      {challenges.length ? (
        <div className="match-groups">
          {grouped.map((group) => (
            <section className={`match-group match-group--${group.status}`} key={group.status} aria-labelledby={`match-group-${group.status}`}>
              <div className="match-group__header">
                <div>
                  <p className="eyebrow">{group.subtitle}</p>
                  <h3 id={`match-group-${group.status}`}>{group.title}</h3>
                </div>
                <span>{String(group.matches.length).padStart(2, '0')}</span>
              </div>
              <div className="match-list">
                {group.matches.map((match) => {
                  const opponent = players.find((player) => player.id === match.opponentId)
                  const court = courts.find((item) => item.id === match.courtId)
                  if (!opponent || !court) return null
                  const eligibility = match.status === 'incoming'
                    ? getAcceptEligibility(match, now, { profile, challenges })
                    : match.status === 'accepted'
                      ? getReportEligibility(match, now)
                      : { allowed: false, reason: '' }
                  const explanationId = `match-action-${match.id}`
                  return (
                    <article className={`match-row match-row--${match.status}`} key={match.id}>
                      <div className="match-status"><i /><span>{statusMeta[match.status].label}</span></div>
                      <div className="match-opponent"><span className="avatar">{opponent.initials}</span><div><strong>{opponent.name}</strong><span>{opponent.elo} Elo · {opponent.wins}–{opponent.losses}</span></div></div>
                      <div className="match-facts">
                        <span><Icon name="calendar" size={17} />{formatMatchDate(match.dateTime)}</span>
                        <span><Icon name="pin" size={17} />{court.shortName}</span>
                      </div>
                      <div className="match-rules"><strong>To {match.target}</strong><span>{match.scoringMode === 'ones' ? '1s + 2s' : '2s + 3s'} · {match.winByTwo ? 'win by 2' : 'straight'}</span></div>
                      <div className="match-stake"><strong>{match.stake} CR</strong><span>demo stake</span></div>
                      <div className="match-actions">
                        {match.status === 'incoming' && (
                          <div className="match-primary-action">
                            <button className="button button--dark" type="button" onClick={() => onAccept(match.id)} disabled={!eligibility.allowed} aria-describedby={!eligibility.allowed ? explanationId : undefined}>Accept</button>
                            {!eligibility.allowed && <span className="match-action-note" id={explanationId}>{eligibility.reason}</span>}
                          </div>
                        )}
                        {match.status === 'accepted' && (
                          <div className="match-primary-action">
                            <button className="button button--primary" type="button" onClick={() => onReport(match)} disabled={!eligibility.allowed} aria-describedby={!eligibility.allowed ? explanationId : undefined}>Report result</button>
                            {!eligibility.allowed && <span className="match-action-note" id={explanationId}>{eligibility.reason}</span>}
                          </div>
                        )}
                        <button className="text-button" type="button" onClick={() => onCancel(match.id)}>{match.status === 'incoming' ? 'Decline' : 'Cancel'}</button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="matches-empty"><p>No active matches.</p><a href="#discover">Find a nearby player <Icon name="arrow" size={16} /></a></div>
      )}
    </section>
  )
}
