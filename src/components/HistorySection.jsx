import { Icon } from './Icon.jsx'
import { formatHistoryDate } from '../domain/state.js'
import { PERSISTENCE_STATUS } from '../hooks/usePersistentState.js'

export function HistorySection({ history, persistenceStatus }) {
  const isPersistent = persistenceStatus === PERSISTENCE_STATUS.HEALTHY
  const persistenceFailure = persistenceStatus === PERSISTENCE_STATUS.FAILED

  return (
    <section className="history-section" id="history" aria-labelledby="history-title">
      <div className="section-heading">
        <div><p className="eyebrow">Local demo ledger</p><h2 id="history-title">Match history</h2></div>
        <span className={`updated-label ${isPersistent ? '' : 'updated-label--warning'}`}>
          {isPersistent ? 'Local storage active' : 'Session only'}
        </span>
      </div>
      <p className={`persistence-note ${isPersistent ? '' : 'persistence-note--warning'}`} role="status">
        {isPersistent
          ? 'This demo ledger is stored in this browser’s local storage.'
          : `${persistenceFailure ? 'Local storage could not be updated.' : 'Local storage is unavailable.'} Changes only last for this tab/session and will not survive reload.`}
      </p>
      <div className="history-list">
        {history.map((match) => (
          <article className="history-row" key={match.id}>
            <span className={`result-stamp result-stamp--${match.result.toLowerCase()}`}>{match.result}</span>
            <div><strong>{match.opponent}</strong><span><Icon name="pin" size={14} />{match.court}</span></div>
            <span className="history-date">{formatHistoryDate(match.date)}</span>
            <strong className="history-score">{match.score}</strong>
            <span className={match.eloDelta > 0 ? 'positive' : 'negative'}>{match.eloDelta > 0 ? '+' : ''}{match.eloDelta} Elo</span>
            <span className={match.creditDelta > 0 ? 'positive' : 'negative'}>{match.creditDelta > 0 ? '+' : ''}{match.creditDelta} demo CR</span>
          </article>
        ))}
      </div>
    </section>
  )
}
