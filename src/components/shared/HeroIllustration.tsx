/**
 * Flat educational illustration: a ruled notebook page (binary + checklist) beside a terminal and a tiny network.
 * Colours come from the theme tokens so the drawing adapts to light and dark mode; the terminal is always dark.
 */
export function HeroIllustration({ className }: { className?: string }) {
  const primary = 'var(--color-primary)'
  const primaryDark = 'var(--color-primary-dark)'
  const accent = 'var(--color-accent)'
  const surface = 'var(--color-surface)'
  const line = 'var(--color-line)'
  const lineStrong = 'var(--color-line-strong)'
  return (
    <svg
      viewBox="0 0 520 420"
      className={className}
      role="img"
      aria-label="تصویر: یک برگ دفتر با عدد دودویی و فهرست کارها، کنار پنجرهٔ ترمینال و یک شبکهٔ کوچک"
    >
      <rect x="30" y="40" width="460" height="340" rx="18" fill="var(--color-primary-soft)" />

      {/* network */}
      <g stroke={primary} strokeWidth="2.5" strokeLinecap="round">
        <line x1="352" y1="318" x2="410" y2="292" />
        <line x1="410" y1="292" x2="452" y2="338" />
        <line x1="352" y1="318" x2="392" y2="360" />
        <line x1="392" y1="360" x2="452" y2="338" />
      </g>
      <g fill={primary}>
        <circle cx="352" cy="318" r="9" />
        <circle cx="452" cy="338" r="9" />
        <circle cx="392" cy="360" r="9" />
      </g>
      <circle cx="410" cy="292" r="11" fill={accent} />

      {/* terminal (always dark) */}
      <rect x="214" y="66" width="268" height="196" rx="12" fill="var(--color-code-bg)" />
      <path d="M214 78a12 12 0 0 1 12-12h244a12 12 0 0 1 12 12v16H214z" fill="var(--color-code-ink)" opacity=".08" />
      <circle cx="232" cy="80" r="4.5" fill="#F87171" />
      <circle cx="248" cy="80" r="4.5" fill={accent} />
      <circle cx="264" cy="80" r="4.5" fill="#4ADE80" />
      <path d="M234 124l12 9-12 9" fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="258" y="128" width="130" height="8" rx="4" fill="var(--color-code-ink)" />
      <rect x="234" y="156" width="170" height="8" rx="4" fill="#A5B4FC" />
      <rect x="234" y="176" width="110" height="8" rx="4" fill="#A5B4FC" opacity=".55" />
      <rect x="234" y="196" width="148" height="8" rx="4" fill="#A5B4FC" opacity=".55" />
      <rect x="234" y="224" width="11" height="18" fill={accent} />

      {/* notebook page */}
      <rect x="64" y="130" width="236" height="232" rx="10" fill={surface} stroke={lineStrong} strokeOpacity=".6" />
      <g stroke={line} strokeWidth="1.5">
        <line x1="64" y1="196" x2="300" y2="196" />
        <line x1="64" y1="232" x2="300" y2="232" />
        <line x1="64" y1="268" x2="300" y2="268" />
        <line x1="64" y1="304" x2="300" y2="304" />
        <line x1="64" y1="340" x2="300" y2="340" />
      </g>
      <line x1="272" y1="130" x2="272" y2="362" stroke={accent} strokeWidth="1.5" opacity=".7" />
      <text x="88" y="178" style={{ direction: 'ltr', unicodeBidi: 'bidi-override' }} textAnchor="start" fontFamily="ui-monospace, Menlo, Consolas, monospace" fontSize="20" fontWeight="700" fill={primaryDark}>
        1011 = 11
      </text>
      {[216, 252, 288, 324].map((y, i) => (
        <g key={y}>
          <rect x="88" y={y - 12} width="16" height="16" rx="4" fill={i < 2 ? primary : surface} stroke={primary} strokeWidth="2" />
          {i < 2 && <path d={`M91 ${y - 4}l4 4 7-8`} fill="none" stroke="var(--color-primary-fg)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="116" y={y - 7} width={[110, 84, 120, 70][i]} height="7" rx="3.5" fill={lineStrong} opacity=".45" />
        </g>
      ))}
    </svg>
  )
}
