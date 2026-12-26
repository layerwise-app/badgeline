import { useMemo } from 'react';
import { encode } from 'uqr';

/** 1 path for all dark squares, so a sheet of badges stays light. */
export function qrPath(text: string) {
  const { data, size } = encode(text.toUpperCase(), { ecc: 'M', border: 0 });
  let d = '';
  data.forEach((row, y) => {
    for (let x = 0; x < size; x++) {
      if (!row[x]) continue;
      let end = x;
      while (row[end + 1]) end++;
      d += `M${x} ${y}h${end - x + 1}v1h${x - end - 1}z`;
      x = end;
    }
  });
  return { d, size };
}

/** The code at the door. It holds only the random value. */
export function Qr({ code, className }: { code: string; className?: string }) {
  const { d, size } = useMemo(() => qrPath(code), [code]);
  return (
    <svg
      className={className}
      viewBox={`-3 -3 ${size + 6} ${size + 6}`}
      shapeRendering='crispEdges'
      role='img'
      aria-label='Code for the door'
    >
      <path d={`M-3 -3h${size + 6}v${size + 6}h${-size - 6}z`} fill='#fff' />
      <path d={d} fill='#000' />
    </svg>
  );
}
