/** A car from above with a camera that walks round it: rotate ".cam" to move it (0 is straight ahead of the nose). */
export const AngleCar = ({ className = '' }: { className?: string }) => (
  <svg className={`angle-car ${className}`} viewBox="-110 -110 220 220" aria-hidden="true">
    <circle r="92" fill="none" stroke="var(--line)" strokeWidth="2.5" strokeDasharray="3 9" strokeLinecap="round" />
    <g className="cam"><path d="M0-92-26-38A46 46 0 0 1 26-38z" fill="var(--accent)" opacity="0.2" /><circle cy="-92" r="11" fill="var(--accent)" /></g>
    <rect x="-25" y="-54" width="50" height="108" rx="17" fill="var(--surface)" />
    <path d="M-19-24c12-7 26-7 38 0l-4 13c-9-4-21-4-30 0zM-17 33h34v7c-11 5-23 5-34 0zM-21-14h3v40h-3zM18-14h3v40h-3z" fill="var(--fill)" />
  </svg>
);
