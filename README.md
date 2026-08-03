# CHECKBALL

CHECKBALL is a frontend-only premium demo for arranging local 1-on-1 basketball games in New York City. The product is built around one operating surface: **The Run Card for NYC 1v1**. The first screen is a dark Live Court Radar that carries a game from discovery to scouting to challenge to game day, while the ledger sections below preserve match operations, Elo education, leaderboard context, and local demo history.

This prototype is **18+ and uses demo credits only**. Demo credits have no cash value. There are no deposits, purchases, withdrawals, prizes, payment rails, or real-money wagering.

## Setup

Requires Node.js 20.19+ or 22.12+ (Vite 8 requirement) and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Scripts

- `npm run dev` — start the Vite development server
- `npm test` — run the domain test suite once with Vitest
- `npm run lint` — run ESLint across the project
- `npm run build` — create the production bundle in `dist/`

## Architecture

- `src/domain/game.js` contains pure matchmaking, compatibility, Elo, and final-score validation rules.
- `src/domain/runCard.js` contains pure Game Day export/share helpers for calendar, directions, and matchup briefing.
- `src/domain/state.js` contains persisted-state normalization, temporal eligibility, and immutable challenge/result transitions.
- The domain tests cover filters/ranking, win probability, matchup projections, quick-match selection, calendar/share helpers, score rules, persisted-state fallbacks, timing boundaries, and settlement mutations.
- `src/data/demoData.js` defines the NYC player, court, leaderboard, scouting, and initial-ledger fixtures.
- `src/hooks/usePersistentState.js` owns defensive localStorage hydration and persistence.
- `src/components/` contains the Live Court Radar, opponent dossier, NYC route map, Game Day run card, challenge dialog, reporting dialog, rankings, history, and shared accessible UI.
- `src/App.jsx` coordinates the persisted ledger and cross-component actions.
- `src/styles.css` owns the responsive dark-to-cream product system, CSS/SVG court scene, focus states, and restrained motion.

## Functional experience

- **Live Court Radar** opens the app with fixed CHECKBALL demo scouting data, compatible-run counts, filters, and a deterministic `Find my run` action.
- **Quick Match** always selects the top compatible opponent under the current filters, visibly reveals that opponent, and supports a real no-match state without fake backend behavior.
- **Opponent dossier** replaces the old footer-map selection with Miles vs opponent matchup intel, Elo-derived win probability, projected Elo changes, form, archetype, strengths, pressure point, and court context.
- **Signature NYC map** is a CSS/SVG scene with borough labels, route vectors from Tompkins, accessible court pins, and reduced-motion-safe pulse/scan treatment.
- **Game Day run card** promotes the next accepted future match with a live countdown, directions link, `.ics` export, and a truthful copyable matchup brief.
- **Challenge board, leaderboard, history, and result settlement** remain fully functional and continue to use local browser persistence only.

## Prototype limits

- State is stored only in this browser's localStorage and can be reset from the header.
- There are no accounts, server, realtime notifications, chat, identity checks, location verification, payments, live telemetry, or external APIs.
- Challenge responses are locally simulated interactions; another player does not receive them.
- Result reporting is single-device. There is no dual confirmation, evidence upload, moderator review, or dispute resolution.
- Elo and demo-credit changes are deterministic but are not authoritative beyond this browser.
- Court distances, availability, scouting reports, route context, and exported matchup details are fixed demo data, not live location, occupancy, traffic, or weather data.

## Requirements before any real-money version

A cash-stakes product would be a materially different, regulated system. It should not be built or launched without jurisdiction-specific counsel and a complete compliance and risk program, including:

- verified identity, KYC, sanctions screening, and robust 18+/legal-age checks;
- precise geofencing, prohibited-jurisdiction blocking, licensing analysis, and ongoing local-law review;
- licensed custody/payment partners, segregated funds, reconciliation, chargeback handling, tax reporting, and audited financial controls;
- dual result confirmation, evidence retention, appeals, trained dispute operations, and enforceable contest rules;
- anti-collusion, multi-accounting, device and payment fraud controls, integrity monitoring, and account limits;
- responsible-gaming controls, self-exclusion, cooling-off periods, loss/time limits, risk interventions, and support resources;
- privacy, security, incident response, accessibility, insurance, venue safety, and comprehensive terms.

None of those production systems are included in this frontend MVP.
