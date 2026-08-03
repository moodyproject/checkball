import { Icon } from './Icon.jsx'

export function EloExplainer() {
  return (
    <section className="elo-explainer" aria-labelledby="elo-title">
      <div className="elo-copy">
        <p className="eyebrow">Fair-match system</p>
        <h2 id="elo-title">Every run sharpens the line.</h2>
        <p>Elo estimates matchup strength from confirmed results. Beat a higher-rated player and you gain more; lose to one and you give up less.</p>
      </div>
      <div className="elo-formula" aria-label="Example Elo calculation">
        <span className="formula-rating">1428<small>your Elo</small></span>
        <span className="formula-op">+</span>
        <span className="formula-delta">14<small>upset win</small></span>
        <span className="formula-op">=</span>
        <span className="formula-result">1442<small>new Elo</small></span>
      </div>
      <div className="elo-principles">
        <div><Icon name="users" /><strong>Comparable opponents</strong><span>Filters keep the expected game competitive.</span></div>
        <div><Icon name="shield" /><strong>Result integrity</strong><span>Production would need dual confirmation and disputes.</span></div>
        <div><Icon name="bolt" /><strong>Demo stakes only</strong><span>Credits have no cash value and cannot be purchased.</span></div>
      </div>
    </section>
  )
}
