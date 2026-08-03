import { Icon } from './Icon.jsx'

const navItems = [
  { href: '#discover', label: 'Run card', icon: 'search' },
  { href: '#game-day', label: 'Game day', icon: 'calendar' },
  { href: '#matches', label: 'Matches', icon: 'calendar' },
  { href: '#leaderboard', label: 'Rankings', icon: 'chart' },
]

export function Header({ profile, availableCredits, committedStake, onReset, resetArmed }) {
  return (
    <>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="CHECKBALL home">
          <span className="brand__ball" aria-hidden="true"><i /></span>
          <span>CHECKBALL</span>
        </a>
        <nav className="desktop-nav" aria-label="Primary navigation">
          {navItems.map((item) => <a key={item.href} href={item.href}>{item.label}</a>)}
        </nav>
        <div className="header-actions">
          <button className={`reset-button ${resetArmed ? 'is-armed' : ''}`} type="button" onClick={onReset}>
            <Icon name="reset" size={16} />
            {resetArmed ? 'Confirm reset' : 'Reset demo'}
          </button>
          <div className="credit-balance" aria-label={`${availableCredits} uncommitted demo credits available from a ${profile.credits} credit balance`}>
            <span>{committedStake > 0 ? `${committedStake} CR committed` : 'Available demo'}</span>
            <strong>{availableCredits} CR</strong>
          </div>
          <span className="avatar avatar--small" aria-label={profile.name}>{profile.initials}</span>
        </div>
      </header>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navItems.map((item) => (
          <a key={item.href} href={item.href}><Icon name={item.icon} size={19} /><span>{item.label}</span></a>
        ))}
        <button
          className={`mobile-nav__reset ${resetArmed ? 'is-armed' : ''}`}
          type="button"
          onClick={onReset}
          aria-label={resetArmed ? 'Confirm reset demo data' : 'Reset demo data'}
        >
          <Icon name="reset" size={19} />
          <span>{resetArmed ? 'Confirm reset' : 'Reset demo'}</span>
        </button>
      </nav>
    </>
  )
}
