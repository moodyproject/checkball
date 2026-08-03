import { useEffect, useMemo, useRef, useState } from 'react'
import { COURTS, LEADERBOARD, PLAYERS, createInitialState } from './data/demoData.js'
import {
  acceptChallengeTransition,
  createUniqueId,
  getCommittedStake,
  getReportEligibility,
  getUncommittedCredits,
  normalizePersistedState,
  reportResultTransition,
  selectGameDayMatch,
  selectNextTipoff,
} from './domain/state.js'
import { usePersistentState } from './hooks/usePersistentState.js'
import { ChallengeDialog } from './components/ChallengeDialog.jsx'
import { DiscoveryBoard } from './components/DiscoveryBoard.jsx'
import { EloExplainer } from './components/EloExplainer.jsx'
import { GameDaySection } from './components/GameDaySection.jsx'
import { Header } from './components/Header.jsx'
import { HistorySection } from './components/HistorySection.jsx'
import { Leaderboard } from './components/Leaderboard.jsx'
import { MatchesSection } from './components/MatchesSection.jsx'
import { ProfileRail } from './components/ProfileRail.jsx'
import { ReportDialog } from './components/ReportDialog.jsx'
import { Icon } from './components/Icon.jsx'

const STORAGE_KEY = 'checkball-demo-v1'

export default function App() {
  const [state, setState, persistenceStatus, clearStoredState] = usePersistentState(
    STORAGE_KEY,
    createInitialState,
    normalizePersistedState,
  )
  const [challengeTarget, setChallengeTarget] = useState(null)
  const [challengeStake, setChallengeStake] = useState(20)
  const [reportTarget, setReportTarget] = useState(null)
  const [notice, setNotice] = useState('')
  const [resetArmed, setResetArmed] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const toastTimerRef = useRef(null)
  const resetTimerRef = useRef(null)

  const gameDayMatch = useMemo(
    () => selectGameDayMatch(state.challenges, now),
    [state.challenges, now],
  )
  const nextMatch = useMemo(
    () => selectNextTipoff(state.challenges, now),
    [state.challenges, now],
  )
  const nextOpponent = gameDayMatch && PLAYERS.find((player) => player.id === gameDayMatch.opponentId)
  const nextCourt = gameDayMatch && COURTS.find((court) => court.id === gameDayMatch.courtId)
  const nextTipoffOpponent = nextMatch && PLAYERS.find((player) => player.id === nextMatch.opponentId)
  const nextTipoffCourt = nextMatch && COURTS.find((court) => court.id === nextMatch.courtId)
  const committedStake = useMemo(() => getCommittedStake(state.challenges), [state.challenges])
  const uncommittedCredits = useMemo(
    () => getUncommittedCredits(state.profile, state.challenges),
    [state.profile, state.challenges],
  )

  const flash = (message) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    setNotice(message)
    const timerId = window.setTimeout(() => {
      if (toastTimerRef.current !== timerId) return
      toastTimerRef.current = null
      setNotice('')
    }, 4200)
    toastTimerRef.current = timerId
  }

  useEffect(() => () => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current)
    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
  }, [])

  useEffect(() => {
    const timerId = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timerId)
  }, [])

  const openChallenge = (player, stake) => {
    setChallengeTarget(player)
    setChallengeStake(stake)
  }

  const createChallenge = (terms) => {
    const target = challengeTarget
    setState((current) => {
      const challenge = {
        id: createUniqueId('challenge', current.challenges.map((item) => item.id)),
        opponentId: target.id,
        status: 'outgoing',
        ...terms,
      }
      return { ...current, challenges: [challenge, ...current.challenges] }
    })
    setChallengeTarget(null)
    flash(`Challenge sent to ${target.name}.`)
  }

  const acceptChallenge = (id) => {
    const result = acceptChallengeTransition(state, id, Date.now())
    if (!result.ok) {
      flash(result.reason)
      return
    }
    setState(result.state)
    flash('Challenge accepted. Game on.')
  }

  const cancelChallenge = (id) => {
    const match = state.challenges.find((item) => item.id === id)
    const opponent = PLAYERS.find((player) => player.id === match?.opponentId)
    setState((current) => ({ ...current, challenges: current.challenges.filter((item) => item.id !== id) }))
    flash(`${match?.status === 'incoming' ? 'Challenge declined' : 'Match canceled'}${opponent ? ` with ${opponent.name}` : ''}.`)
  }

  const reportResult = ({ winner, myScore, theirScore }) => {
    const opponent = PLAYERS.find((player) => player.id === reportTarget.opponentId)
    const court = COURTS.find((item) => item.id === reportTarget.courtId)
    const result = reportResultTransition(state, {
      matchId: reportTarget.id,
      winner,
      myScore,
      theirScore,
      opponent,
      court,
      now: Date.now(),
    })
    if (!result.ok) {
      flash(result.reason)
      return
    }

    setState(result.state)
    setReportTarget(null)
    const { eloDelta, creditDelta } = result.settlement
    flash(`Result confirmed: ${eloDelta >= 0 ? '+' : ''}${eloDelta} Elo and ${creditDelta >= 0 ? '+' : ''}${creditDelta} demo CR.`)
  }

  const openReport = (match) => {
    const eligibility = getReportEligibility(match, Date.now())
    if (!eligibility.allowed) {
      flash(eligibility.reason)
      return
    }
    setReportTarget(match)
  }

  const resetDemo = () => {
    if (!resetArmed) {
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current)
      setResetArmed(true)
      const timerId = window.setTimeout(() => {
        if (resetTimerRef.current !== timerId) return
        resetTimerRef.current = null
        setResetArmed(false)
      }, 5000)
      resetTimerRef.current = timerId
      return
    }
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current)
      resetTimerRef.current = null
    }
    const freshState = createInitialState()
    clearStoredState()
    setState(freshState)
    setResetArmed(false)
    flash('Demo data reset.')
  }

  const reportingOpponent = reportTarget && PLAYERS.find((player) => player.id === reportTarget.opponentId)
  const reportingCourt = reportTarget && COURTS.find((court) => court.id === reportTarget.courtId)

  return (
    <div className="app-shell" id="top">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <div className="legal-strip"><strong>18+ demo</strong><span>Demo credits only. No cash value, deposits, withdrawals, prizes, or real-money wagering. Follow local laws and court rules.</span></div>
      <Header profile={state.profile} availableCredits={uncommittedCredits} committedStake={committedStake} onReset={resetDemo} resetArmed={resetArmed} />

      <main id="main-content" tabIndex="-1">
        <div className="dashboard-frame">
          <ProfileRail
            profile={state.profile}
            availableCredits={uncommittedCredits}
            committedStake={committedStake}
            gameDayMatch={gameDayMatch}
            gameDayOpponent={nextOpponent}
            gameDayCourt={nextCourt}
            nextTipoff={nextMatch}
            nextTipoffOpponent={nextTipoffOpponent}
            nextTipoffCourt={nextTipoffCourt}
            now={now}
          />
          <div className="dashboard-main">
            <DiscoveryBoard profile={state.profile} players={PLAYERS} courts={COURTS} onChallenge={openChallenge} />
          </div>
        </div>

        <GameDaySection match={gameDayMatch} opponent={nextOpponent} court={nextCourt} profile={state.profile} now={now} onNotice={flash} />
        <MatchesSection challenges={state.challenges} profile={state.profile} players={PLAYERS} courts={COURTS} now={now} onAccept={acceptChallenge} onCancel={cancelChallenge} onReport={openReport} />

        <div className="rankings-frame">
          <Leaderboard leaders={LEADERBOARD} profile={state.profile} />
          <EloExplainer />
        </div>
        <HistorySection history={state.history} persistenceStatus={persistenceStatus} />
      </main>

      <footer>
        <a className="brand brand--footer" href="#top"><span className="brand__ball"><i /></span><span>CHECKBALL</span></a>
        <p><strong>Prototype notice:</strong> CHECKBALL is an 18+ frontend demo. All balances, scouting notes, schedules, and stakes are fixed demo data stored in this browser only. Demo credits have no cash value and no live payments, telemetry, or guarantees.</p>
        <a href="#discover">Back to run card <Icon name="arrow" size={16} /></a>
      </footer>

      {challengeTarget && <ChallengeDialog player={challengeTarget} courts={COURTS} balance={uncommittedCredits} initialStake={challengeStake} onClose={() => setChallengeTarget(null)} onConfirm={createChallenge} />}
      {reportTarget && reportingOpponent && reportingCourt && <ReportDialog match={reportTarget} opponent={reportingOpponent} profile={state.profile} court={reportingCourt} onClose={() => setReportTarget(null)} onSubmit={reportResult} />}
      <div className={`toast ${notice ? 'is-visible' : ''}`} role="status" aria-live="polite"><Icon name="check" size={17} />{notice}</div>
    </div>
  )
}
