export function BackgroundFX() {
  return (
    <div className="background-fx" aria-hidden="true">
      <div className="ambient-glow ambient-glow-red" />
      <div className="ambient-glow ambient-glow-cyan" />
      <div className="noise-layer" />
      <div className="grid-layer" />
      <svg className="circuit-field circuit-field-left" viewBox="0 0 520 320" fill="none">
        <path className="circuit-draw" d="M0 72H125L162 35H284" />
        <path className="circuit-draw" d="M0 178H72L103 147H242L273 116H408" />
        <path className="circuit-draw" d="M34 300V244L88 190" />
        <path className="circuit-draw" d="M326 0V48L288 86" />
        <circle cx="162" cy="35" r="4" />
        <circle cx="273" cy="116" r="4" />
        <circle cx="88" cy="190" r="4" />
      </svg>
      <svg className="circuit-field circuit-field-right" viewBox="0 0 620 360" fill="none">
        <path className="circuit-draw" d="M620 44H455L414 85H302" />
        <path className="circuit-draw" d="M620 206H516L478 168H365L327 130H194" />
        <path className="circuit-draw" d="M588 330V272L539 223" />
        <path className="circuit-draw" d="M236 360V296L277 255" />
        <circle cx="414" cy="85" r="4" />
        <circle cx="478" cy="168" r="4" />
        <circle cx="277" cy="255" r="4" />
      </svg>
      <div className="streak-field">
        {Array.from({ length: 8 }, (_, index) => (
          <span key={index} className={`energy-streak streak-${index + 1}`} />
        ))}
      </div>
      <div className="particle-field">
        {Array.from({ length: 18 }, (_, index) => (
          <span key={index} className={`ambient-particle particle-${index + 1}`} />
        ))}
      </div>
    </div>
  );
}
