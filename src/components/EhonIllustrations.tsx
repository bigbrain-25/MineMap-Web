export function PaperPlaneIllustration({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      className={`animate-float-gentle ${className}`}
      aria-hidden="true"
    >
      <circle
        cx="40"
        cy="40"
        r="34"
        fill="#F6D27A"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
      />
      <path
        d="M18 41L60 22L47 58L38 45L18 41Z"
        fill="var(--ehon-illus-fill)"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M60 22L38 45V56L45 48"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="24"
        cy="24"
        r="3"
        fill="#F2A497"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="2.5"
      />
    </svg>
  )
}

export function CompassIllustration({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      className={`animate-wiggle-gentle ${className}`}
      aria-hidden="true"
    >
      <circle
        cx="36"
        cy="36"
        r="28"
        fill="#A8D3E6"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
      />
      <circle
        cx="36"
        cy="36"
        r="20"
        fill="var(--ehon-illus-fill)"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
      />
      <polygon
        points="36,19 42,36 36,33 30,36"
        fill="#F2A497"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <polygon
        points="36,53 42,36 36,39 30,36"
        fill="#B9DAA5"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <circle cx="36" cy="36" r="3.5" fill="var(--ehon-illus-stroke)" />
    </svg>
  )
}

export function TicketStampIllustration({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      className={`animate-float-gentle ${className}`}
      aria-hidden="true"
    >
      <rect
        x="10"
        y="20"
        width="52"
        height="32"
        rx="10"
        fill="#B9DAA5"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
      />
      <line
        x1="28"
        y1="20"
        x2="28"
        y2="52"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
        strokeDasharray="4 4"
      />
      <circle
        cx="45"
        cy="36"
        r="7"
        fill="#F6D27A"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="2.5"
      />
      <path
        d="M16 32H22M16 40H22"
        stroke="var(--ehon-illus-stroke)"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}
