interface CloudDynastyEmblemProps {
  size?: number;
  className?: string;
}

export function CloudDynastyEmblem({ size = 40, className = '' }: CloudDynastyEmblemProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="cd-emblem-silver" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4F3EF" />
          <stop offset="50%" stopColor="#D9E0E8" />
          <stop offset="100%" stopColor="#AAB7C8" />
        </linearGradient>
        <linearGradient id="cd-emblem-gold" x1="12" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E4CAA0" />
          <stop offset="55%" stopColor="#C8A96B" />
          <stop offset="100%" stopColor="#8A6F3A" />
        </linearGradient>
        <linearGradient id="cd-emblem-blue" x1="4" y1="24" x2="44" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#315D91" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#AAB7C8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#6550A0" stopOpacity="0.25" />
        </linearGradient>
      </defs>

      {/* Outer Sovereign Ring */}
      <circle cx="24" cy="24" r="20.5" stroke="url(#cd-emblem-silver)" strokeOpacity="0.32" strokeWidth="0.9" />

      {/* Subtle Orbital Arc */}
      <g className="cd-emblem-orbit">
        <path
          d="M24 3.5A20.5 20.5 0 0 1 42.6 15.4"
          stroke="url(#cd-emblem-gold)"
          strokeWidth="1.25"
          strokeLinecap="round"
        />
        <circle cx="42.6" cy="15.4" r="1.4" fill="#C8A96B" />
      </g>

      {/* Celestial Horizon Line */}
      <line x1="7" y1="29" x2="41" y2="29" stroke="url(#cd-emblem-blue)" strokeWidth="0.9" />

      {/* Twin Sovereign Wings / Cloud Horizon */}
      <path
        d="M11 29C14.2 21.8 18.4 18.2 24 14.5C29.6 18.2 33.8 21.8 37 29"
        stroke="url(#cd-emblem-silver)"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 33.5C18.6 31.2 21.3 30 24 30C26.7 30 29.4 31.2 32 33.5"
        stroke="url(#cd-emblem-gold)"
        strokeWidth="1"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />

      {/* Inner Diamond Core */}
      <path
        d="M24 17.5L28.8 24L24 30.5L19.2 24L24 17.5Z"
        stroke="url(#cd-emblem-gold)"
        strokeWidth="1.15"
        fill="rgba(200, 169, 107, 0.14)"
      />
      <circle cx="24" cy="24" r="1.6" fill="#F4F3EF" />
    </svg>
  );
}
