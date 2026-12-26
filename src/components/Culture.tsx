import { useMemo } from 'react';
import { culture } from '~/lib/culture';
import { cn } from '~/lib/utils';

/** The round drawing of a ticket. New parts grow in; the rest stays put. */
export function Culture({
  name,
  sessions,
  className,
  still,
  label
}: {
  name: string;
  sessions: { id: string; topic?: string | null }[];
  className?: string;
  still?: boolean;
  label?: string;
}) {
  const key = sessions.map((s) => s.id).join();
  // oxlint-disable-next-line react/memo-dependencies, react-hooks/exhaustive-deps -- `key` stands for `sessions`
  const c = useMemo(() => culture(name, sessions), [name, key]);
  const color = {
    ink: `var(--${c.ink})`,
    second: `var(--${c.second})`,
    agar: `var(--${c.agar})`
  };
  return (
    <svg
      viewBox='0 0 1000 1000'
      className={cn('culture', still && 'culture-still', className)}
      role='img'
      aria-label={label ?? `The culture grown from the name ${name || 'on this ticket'}`}
    >
      <circle className='culture-dish' cx='500' cy='500' r='498' fill={color.agar} />
      {c.marks.map((m) => (
        <g key={m.id}>
          {m.threads.map((t, i) => (
            <path
              key={i}
              d={t.d}
              pathLength={1}
              fill='none'
              stroke={color.ink}
              strokeWidth={t.width}
              strokeLinecap='round'
            />
          ))}
          <g className='colony' style={{ transformOrigin: `${m.at[0]}px ${m.at[1]}px` }}>
            {m.shapes.map((s, i) => (
              <circle
                key={i}
                cx={s.x}
                cy={s.y}
                r={s.r}
                fill={s.ring ? 'none' : color[s.ink]}
                stroke={s.ring ? color[s.ink] : undefined}
                strokeWidth={s.ring || undefined}
              />
            ))}
          </g>
        </g>
      ))}
    </svg>
  );
}
