/** Flat educational illustration: a ruled notebook page (binary + checklist) beside a terminal and a tiny network. */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 420"
      className={className}
      role="img"
      aria-label="تصویر: یک برگ دفتر با عدد دودویی و فهرست کارها، کنار پنجرهٔ ترمینال و یک شبکهٔ کوچک"
    >
      <rect x="30" y="40" width="460" height="340" rx="10" fill="#E8F0EC" />

      {/* network */}
      <g stroke="#245B50" strokeWidth="2.5" strokeLinecap="round">
        <line x1="352" y1="318" x2="410" y2="292" />
        <line x1="410" y1="292" x2="452" y2="338" />
        <line x1="352" y1="318" x2="392" y2="360" />
        <line x1="392" y1="360" x2="452" y2="338" />
      </g>
      <g fill="#245B50">
        <circle cx="352" cy="318" r="9" />
        <circle cx="452" cy="338" r="9" />
        <circle cx="392" cy="360" r="9" />
      </g>
      <circle cx="410" cy="292" r="11" fill="#D6A65C" />

      {/* terminal */}
      <rect x="214" y="66" width="268" height="196" rx="8" fill="#19211E" />
      <path d="M214 74a8 8 0 0 1 8-8h252a8 8 0 0 1 8 8v20H214z" fill="#2A3530" />
      <circle cx="232" cy="80" r="4.5" fill="#8FBFAE" />
      <circle cx="248" cy="80" r="4.5" fill="#D6A65C" />
      <circle cx="264" cy="80" r="4.5" fill="#5F6A64" />
      <path d="M234 124l12 9-12 9" fill="none" stroke="#D6A65C" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="258" y="128" width="130" height="8" rx="4" fill="#E8EFE9" />
      <rect x="234" y="156" width="170" height="8" rx="4" fill="#8FBFAE" />
      <rect x="234" y="176" width="110" height="8" rx="4" fill="#8FBFAE" opacity=".6" />
      <rect x="234" y="196" width="148" height="8" rx="4" fill="#8FBFAE" opacity=".6" />
      <rect x="234" y="224" width="11" height="18" fill="#D6A65C" />

      {/* notebook page */}
      <rect x="64" y="130" width="236" height="232" rx="6" fill="#FFFFFF" stroke="#CBD4CE" />
      <g stroke="#E2E7E3" strokeWidth="1.5">
        <line x1="64" y1="196" x2="300" y2="196" />
        <line x1="64" y1="232" x2="300" y2="232" />
        <line x1="64" y1="268" x2="300" y2="268" />
        <line x1="64" y1="304" x2="300" y2="304" />
        <line x1="64" y1="340" x2="300" y2="340" />
      </g>
      <line x1="272" y1="130" x2="272" y2="362" stroke="#D6A65C" strokeWidth="1.5" opacity=".7" />
      <text x="88" y="178" style={{ direction: 'ltr', unicodeBidi: 'bidi-override' }} textAnchor="start" fontFamily="ui-monospace, Menlo, Consolas, monospace" fontSize="20" fontWeight="700" fill="#19453C">
        1011 = 11
      </text>
      {[216, 252, 288, 324].map((y, i) => (
        <g key={y}>
          <rect x="88" y={y - 12} width="16" height="16" rx="3" fill={i < 2 ? '#245B50' : '#FFFFFF'} stroke="#245B50" strokeWidth="2" />
          {i < 2 && <path d={`M91 ${y - 4}l4 4 7-8`} fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="116" y={y - 7} width={[110, 84, 120, 70][i]} height="7" rx="3.5" fill="#CBD4CE" />
        </g>
      ))}
    </svg>
  )
}
