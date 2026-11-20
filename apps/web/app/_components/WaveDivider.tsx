const PATH = 'M0 36 C 240 0, 480 0, 720 36 S 1200 72, 1440 36 V 72 H 0 Z';

function Strip({ fill }: { fill: string }) {
  return (
    <>
      {[0, 1].map((i) => (
        <svg
          aria-hidden="true"
          key={i}
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          className="block h-full w-1/2 flex-none"
        >
          <path d={PATH} fill={fill} />
        </svg>
      ))}
    </>
  );
}

/** Two drifting wave layers that lead into the next section's colour. */
export function WaveDivider({ fill, className = '' }: { fill: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none relative h-12 overflow-hidden md:h-[72px] ${className}`}>
      <div className="absolute bottom-2 left-0 flex h-[88%] w-[200%] motion-safe:animate-[jlpwave_19s_linear_infinite_reverse] opacity-45">
        <Strip fill={fill} />
      </div>
      <div className="absolute -bottom-px left-0 flex h-[72%] w-[200%] motion-safe:animate-[jlpwave_12s_linear_infinite]">
        <Strip fill={fill} />
      </div>
    </div>
  );
}
