export function MachineVisual() {
  return (
    <div className="machine-visual machine-float" aria-hidden="true">
      <svg viewBox="0 0 560 250" fill="none">
        <defs>
          <linearGradient id="machineStroke" x1="80" y1="40" x2="470" y2="220" gradientUnits="userSpaceOnUse">
            <stop stopColor="#aeb8ca" stopOpacity="0.92" />
            <stop offset="0.55" stopColor="#ff3a55" stopOpacity="0.95" />
            <stop offset="1" stopColor="#48d9e6" stopOpacity="0.65" />
          </linearGradient>
          <radialGradient id="coreGlow" cx="0" cy="0" r="1" gradientTransform="translate(339 144) rotate(90) scale(74)">
            <stop stopColor="#ff405c" stopOpacity="0.54" />
            <stop offset="1" stopColor="#ff405c" stopOpacity="0" />
          </radialGradient>
          <filter id="softGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <ellipse cx="339" cy="144" rx="89" ry="78" fill="url(#coreGlow)" />
        <g transform="rotate(-29 300 130)" stroke="url(#machineStroke)" strokeWidth="2">
          <g className="rotor-ring" style={{ transformOrigin: '328px 130px' }}>
            <circle cx="328" cy="130" r="65" strokeDasharray="7 9" opacity="0.72" />
            <circle cx="328" cy="130" r="54" strokeDasharray="34 8 5 8" opacity="0.88" />
            {Array.from({ length: 12 }, (_, index) => {
              const angle = index * 30 * Math.PI / 180;
              const x1 = 328 + Math.cos(angle) * 47;
              const y1 = 130 + Math.sin(angle) * 47;
              const x2 = 328 + Math.cos(angle) * 69;
              const y2 = 130 + Math.sin(angle) * 69;
              return <line key={index} x1={x1} y1={y1} x2={x2} y2={y2} opacity="0.75" />;
            })}
          </g>
          <g className="rotor-core" style={{ transformOrigin: '328px 130px' }}>
            <circle cx="328" cy="130" r="38" />
            <circle cx="328" cy="130" r="27" strokeDasharray="8 5" />
            <path d="M305 130H351M328 107V153M312 114L344 146M344 114L312 146" opacity="0.65" />
          </g>
          <path d="M60 105H238L267 77H294" />
          <path d="M60 155H238L268 184H301" />
          <rect x="205" y="89" width="63" height="83" rx="17" />
          <path d="M216 95V166M228 92V170M241 91V171M254 94V168" opacity="0.6" />
          <path d="M371 106H432L477 130L432 154H371" />
          <path d="M390 116H430L455 130L430 144H390" opacity="0.66" />
          <circle cx="328" cy="130" r="12" fill="#070a10" filter="url(#softGlow)" />
          <circle cx="328" cy="130" r="6" fill="#ff3a55" stroke="none" filter="url(#softGlow)" />
        </g>
        <path className="circuit-draw" d="M18 208H156L188 176H245" stroke="#42dce7" strokeOpacity="0.38" strokeWidth="1.5" />
        <path className="circuit-draw" d="M418 51H485L515 81H556" stroke="#ff3a55" strokeOpacity="0.45" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
