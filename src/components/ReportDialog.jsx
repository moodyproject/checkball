import { useMemo, useState } from 'react'
import { calculateElo, validateFinalScore } from '../domain/game.js'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'

export function ReportDialog({ match, opponent, profile, court, onClose, onSubmit }) {
  const [winner, setWinner] = useState('me')
  const [myScore, setMyScore] = useState(match.target)
  const [theirScore, setTheirScore] = useState(Math.max(match.target - 3, 0))
  const validation = validateFinalScore({
    scoreA: myScore,
    scoreB: theirScore,
    winner: winner === 'me' ? 'a' : 'b',
    target: match.target,
    winByTwo: match.winByTwo,
    scoringMode: match.scoringMode,
  })
  const eloPreview = useMemo(
    () => calculateElo(profile.elo, opponent.elo, winner === 'me' ? 'a' : 'b'),
    [profile.elo, opponent.elo, winner],
  )

  const submit = (event) => {
    event.preventDefault()
    if (!validation.valid) return
    onSubmit({ winner, myScore: Number(myScore), theirScore: Number(theirScore) })
  }

  return (
    <Dialog title="Report final score" eyebrow={`${court.shortName} · Game to ${match.target}`} onClose={onClose}>
      <form className="report-form" onSubmit={submit}>
        <fieldset className="form-section">
          <legend>Who won?</legend>
          <div className="winner-choice">
            <label className={winner === 'me' ? 'is-selected' : ''}><input type="radio" name="winner" checked={winner === 'me'} onChange={() => setWinner('me')} /><span className="avatar">{profile.initials}</span><span><strong>{profile.name}</strong><small>You</small></span><Icon name="check" /></label>
            <label className={winner === 'opponent' ? 'is-selected' : ''}><input type="radio" name="winner" checked={winner === 'opponent'} onChange={() => setWinner('opponent')} /><span className="avatar">{opponent.initials}</span><span><strong>{opponent.name}</strong><small>Opponent</small></span><Icon name="check" /></label>
          </div>
        </fieldset>
        <fieldset className="form-section score-entry">
          <legend>Final score</legend>
          <p>{match.scoringMode === 'ones' ? 'Baskets count as 1s and 2s.' : 'Baskets count as 2s and 3s.'} {match.winByTwo ? 'Win by 2 is on.' : `The game stops at ${match.target}.`}</p>
          <div className="scoreboard-input">
            <label><span>You</span><input type="number" min="0" inputMode="numeric" value={myScore} onChange={(event) => setMyScore(event.target.value)} required /></label>
            <b>:</b>
            <label><span>{opponent.name.split(' ')[0]}</span><input type="number" min="0" inputMode="numeric" value={theirScore} onChange={(event) => setTheirScore(event.target.value)} required /></label>
          </div>
        </fieldset>
        {!validation.valid ? <p className="form-error" role="alert">{validation.message}</p> : (
          <div className="result-preview">
            <span>On confirmation</span>
            <strong className={eloPreview.deltaA >= 0 ? 'positive' : 'negative'}>{eloPreview.deltaA >= 0 ? '+' : ''}{eloPreview.deltaA} Elo</strong>
            <strong className={winner === 'me' ? 'positive' : 'negative'}>{winner === 'me' ? '+' : '-'}{match.stake} demo CR</strong>
          </div>
        )}
        <p className="micro-disclaimer">Reporting updates this browser’s local demo ledger only. It does not move money.</p>
        <div className="dialog-actions"><button className="button button--ghost" type="button" onClick={onClose}>Cancel</button><button className="button button--primary" type="submit" disabled={!validation.valid}>Confirm result</button></div>
      </form>
    </Dialog>
  )
}
