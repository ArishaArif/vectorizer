
type LogoProps = {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
};

export default function Logo({
  size = "md",
  showText = true,
}: LogoProps) {
  const dimensions = {
    sm: 30,
    md: 38,
    lg: 48,
  };

  const dimension = dimensions[size];

  return (
    <div className="flex items-center gap-3">
      <svg
        width={dimension}
        height={dimension}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Vector AI logo"
      >
        <defs>
          <linearGradient id="vector-logo-gradient" x1="5" y1="5" x2="43" y2="43">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>

        <path
          d="M9 10L23 38L39 10"
          stroke="url(#vector-logo-gradient)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17 10L24 24L31 10"
          stroke="url(#vector-logo-gradient)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.55"
        />
      </svg>

      {showText && (
        <span className="text-xl font-semibold tracking-tight text-white">
          Vector<span className="text-cyan-400"> AI</span>
        </span>
      )}
    </div>
  );
}
