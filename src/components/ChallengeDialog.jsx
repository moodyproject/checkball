import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from './Dialog.jsx'
import { Icon } from './Icon.jsx'

const toLocalInputValue = (date) => {
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

export function ChallengeDialog({ player, courts, balance, initialStake, onClose, onConfirm }) {
  const reviewHeadingRef = useRef(null)
  const tomorrow = useMemo(() => {
    const date = new Date(Date.now() + 24 * 60 * 60 * 1000)
    date.setHours(19, 0, 0, 0)
    return toLocalInputValue(date)
  }, [])
  const [step, setStep] = useState('setup')
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    courtId: player.courtId,
    stake: player.preferredStakes.includes(initialStake) ? initialStake : player.preferredStakes[0],
    scoringMode: 'ones',
    winByTwo: true,
    target: 11,
    dateTime: tomorrow,
  })

  const court = courts.find((item) => item.id === form.courtId)
  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }))

  useEffect(() => {
    if (step !== 'review') return undefined
    const frameId = window.requestAnimationFrame(() => reviewHeadingRef.current?.focus())
    return () => window.cancelAnimationFrame(frameId)
  }, [step])

  const validate = () => {
    if (!court) return 'Choose a court.'
    if (!player.preferredStakes.includes(Number(form.stake))) return `${player.name} does not accept that demo stake.`
    if (Number(form.stake) > balance) return `Your ${balance} uncommitted demo CR cannot cover this stake.`
    if (!form.dateTime || new Date(form.dateTime).getTime() <= Date.now()) return 'Choose a future date and time.'
    if (![11, 15, 21].includes(Number(form.target))) return 'Choose a valid target score.'
    return ''
  }

  const review = (event) => {
    event.preventDefault()
    const message = validate()
    if (message) {
      setError(message)
      return
    }
    setError('')
    setStep('review')
  }

  const confirm = () => {
    const message = validate()
    if (message) {
      setError(message)
      setStep('setup')
      return
    }
    onConfirm({
      ...form,
      stake: Number(form.stake),
      target: Number(form.target),
      dateTime: new Date(form.dateTime).toISOString(),
    })
  }

  return (
    <Dialog title={step === 'setup' ? `Challenge ${player.name}` : 'Review challenge'} eyebrow={`Elo ${profileDeltaLabel(player.elo)} · ${player.distance} mi away`} onClose={onClose} size="wide">
      <div className="dialog-progress" aria-label="Challenge progress">
        <span className="is-active">01 Match terms</span>
        <i />
        <span className={step === 'review' ? 'is-active' : ''}>02 Review</span>
      </div>

      {step === 'setup' ? (
        <form className="challenge-form" onSubmit={review} noValidate>
          <div className="opponent-ticket">
            <span className="avatar avatar--large">{player.initials}</span>
            <div><p>Opponent</p><strong>{player.name}</strong><span>{player.wins}–{player.losses} · {player.style}</span></div>
            <b>{player.elo}<small>Elo</small></b>
          </div>

          <div className="form-grid">
            <label className="field field--wide">
              <span>Court</span>
              <select value={form.courtId} onChange={(event) => setField('courtId', event.target.value)} required>
                {courts.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.neighborhood}</option>)}
              </select>
            </label>
            <label className="field field--wide">
              <span>Date and time</span>
              <input type="datetime-local" min={toLocalInputValue(new Date(Date.now() + 5 * 60_000))} value={form.dateTime} onChange={(event) => setField('dateTime', event.target.value)} required />
            </label>
          </div>

          <fieldset className="form-section">
            <legend>Demo-credit stake</legend>
            <p>Uncommitted balance: {balance} demo CR. No cash value.</p>
            <div className="segmented">
              {player.preferredStakes.map((amount) => (
                <label key={amount} className={Number(form.stake) === amount ? 'is-selected' : ''}>
                  <input type="radio" name="challenge-stake" checked={Number(form.stake) === amount} onChange={() => setField('stake', amount)} />
                  <strong>{amount}</strong><span>CR</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-grid form-grid--rules">
            <fieldset className="form-section">
              <legend>Scoring</legend>
              <div className="choice-stack">
                <label className={form.scoringMode === 'ones' ? 'is-selected' : ''}><input type="radio" name="scoring" checked={form.scoringMode === 'ones'} onChange={() => setField('scoringMode', 'ones')} /><span><strong>1s + 2s</strong><small>Pickup standard</small></span></label>
                <label className={form.scoringMode === 'twos' ? 'is-selected' : ''}><input type="radio" name="scoring" checked={form.scoringMode === 'twos'} onChange={() => setField('scoringMode', 'twos')} /><span><strong>2s + 3s</strong><small>Full-value scoring</small></span></label>
              </div>
            </fieldset>
            <fieldset className="form-section">
              <legend>Target score</legend>
              <div className="segmented segmented--scores">
                {[11, 15, 21].map((target) => <label key={target} className={Number(form.target) === target ? 'is-selected' : ''}><input type="radio" name="target" checked={Number(form.target) === target} onChange={() => setField('target', target)} />{target}</label>)}
              </div>
              <label className="toggle-row"><span><strong>Win by 2</strong><small>Game continues past target if needed</small></span><input type="checkbox" checked={form.winByTwo} onChange={(event) => setField('winByTwo', event.target.checked)} /></label>
            </fieldset>
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button className="button button--ghost" type="button" onClick={onClose}>Cancel</button><button className="button button--primary" type="submit">Review challenge <Icon name="arrow" size={17} /></button></div>
        </form>
      ) : (
        <div className="review-sheet">
          <h3 ref={reviewHeadingRef} className="visually-hidden" tabIndex="-1">Challenge review details</h3>
          <div className="versus-lockup">
            <div><span className="avatar avatar--large">MC</span><strong>You</strong></div>
            <span className="versus-mark">VS</span>
            <div><span className="avatar avatar--large">{player.initials}</span><strong>{player.name}</strong></div>
          </div>
          <dl className="review-list">
            <div><dt>Court</dt><dd>{court.name}<small>{court.neighborhood}, {court.borough}</small></dd></div>
            <div><dt>Tip-off</dt><dd>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(form.dateTime))}</dd></div>
            <div><dt>Rules</dt><dd>To {form.target} · {form.scoringMode === 'ones' ? '1s + 2s' : '2s + 3s'} · {form.winByTwo ? 'win by 2' : 'straight finish'}</dd></div>
            <div><dt>Demo stake</dt><dd className="orange">{form.stake} CR each<small>Demo credits only · no cash value</small></dd></div>
          </dl>
          <div className="review-notice"><Icon name="shield" /><p><strong>Single-device demo settlement</strong><span>One browser report immediately settles an eligible accepted match and updates this device’s local ledger. Mutual confirmation and dispute handling are not implemented. Demo credits only; no cash value.</span></p></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button className="button button--ghost" type="button" onClick={() => setStep('setup')}>Edit terms</button><button className="button button--primary" type="button" onClick={confirm}>Send challenge <Icon name="bolt" size={17} /></button></div>
        </div>
      )}
    </Dialog>
  )
}

function profileDeltaLabel(opponentElo) {
  return opponentElo >= 1500 ? `${opponentElo} · tough draw` : `${opponentElo} · fair draw`
}
