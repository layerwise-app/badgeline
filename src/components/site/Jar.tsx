import { useEffect, useRef, type ReactNode } from 'react';
import { event } from '~/event.config';

/** Height of the surface as a share of the jar, from the top. */
export const surfaceAt = (level: number) => 0.56 - level * 0.4;

type Bubble = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** How big it will get before it breaks at the surface. */
  full: number;
  life: number;
};

/**
 * The first screen is a jar of starter. The surface stands as high as the
 * event is full, the big word floats in it, and bubbles rise, push each other
 * aside, and break. A finger or a pointer pushes them too.
 */
export function Jar({
  level,
  total,
  children
}: {
  level: number;
  total: number | null;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const goal = useRef(level);
  useEffect(() => {
    goal.current = level;
    // Without motion the frame is drawn once per change.
    box.current?.dispatchEvent(new Event('level'));
  }, [level]);

  useEffect(() => {
    const jar = box.current!;
    const view = canvas.current!;
    const g = view.getContext('2d')!;
    const dry = jar.querySelector<HTMLElement>('.jar-dry')!;
    const word = jar.querySelector<HTMLElement>('.jar-words')!;
    const css = getComputedStyle(document.documentElement);
    const color = (name: string) => css.getPropertyValue(`--${name}`).trim();
    const [mustard, milk, rye] = [color('mustard'), color('milk'), color('rye')];
    const calm = matchMedia('(prefers-reduced-motion: reduce)');

    let w = 0;
    let h = 0;
    /** Where the foam ends: the line of the scale, so its numbers stay clear. */
    let wall = 0;
    let shown = calm.matches ? goal.current : Math.max(0, goal.current - 0.75);
    let bubbles: Bubble[] = [];
    let wave: number[] = [];
    let speed: number[] = [];
    const STEP = 24;
    let rocks: DOMRect[] = [];
    const pointer = { x: -999, y: -999, vx: 0, vy: 0, on: false };
    let frame = 0;
    let last = 0;
    let visible = true;

    const top = () => surfaceAt(shown) * h;
    const surface = (x: number) => {
      const i = Math.max(0, Math.min(wave.length - 1.001, x / STEP));
      const a = Math.floor(i);
      return top() + wave[a]! + (wave[a + 1]! - wave[a]!) * (i - a);
    };
    const splash = (x: number, power: number) => {
      const i = Math.round(x / STEP);
      for (let k = -2; k <= 2; k++)
        if (speed[i + k] !== undefined) speed[i + k]! += power / (1 + Math.abs(k));
    };
    const born = (anywhere: boolean): Bubble => {
      const phone = w < 700;
      const full = (phone ? 7 : 9) + Math.random() ** 2.4 * (phone ? 34 : 62);
      let x = 0;
      let y = 0;
      // Bubbles start beside the text, and otherwise from its upper edge.
      for (let i = 0; i < 12; i++) {
        x = full + Math.random() * (wall - full * 2);
        y = anywhere ? top() + full + Math.random() * (h - top() - full) : h + full;
        const rock = rocks.find((r) => x > r.left - 14 && x < r.right + 14);
        if (!rock || y < rock.top) break;
        if (i === 11) y = rock.top - 4;
      }
      return {
        x,
        y,
        vx: 0,
        vy: 0,
        r: anywhere ? full * (0.4 + Math.random() * 0.6) : 2,
        full,
        life: 0
      };
    };

    const size = () => {
      const rect = jar.getBoundingClientRect();
      const ratio = Math.min(2, devicePixelRatio || 1);
      if (Math.abs(rect.width - w) < 1 && Math.abs(rect.height - h) < 1) return;
      w = rect.width;
      h = rect.height;
      wall = w - (jar.querySelector<HTMLElement>('.jar-scale')?.offsetWidth ?? 0) - 3;
      view.width = Math.round(w * ratio);
      view.height = Math.round(h * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      wave = Array.from({ length: Math.ceil(w / STEP) + 2 }, () => 0);
      speed = wave.map(() => 0);
      rocks = [...jar.querySelectorAll('.jar-tag, .jar-when, .jar-act > *')].map((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        const r = e.matches('.btn') ? e.getBoundingClientRect() : range.getBoundingClientRect();
        return new DOMRect(r.x - rect.x, r.y - rect.y, r.width, r.height);
      });
      const count = Math.round(Math.min(110, 26 + (w * h) / 15_000));
      bubbles = Array.from({ length: count }, () => born(true));
      for (let i = 0; i < 60; i++) move(1 / 60, false);
      draw();
    };

    function move(dt: number, live = true) {
      const k = dt * 60;
      if (live) shown += (goal.current - shown) * Math.min(1, dt * 0.9);
      // The surface is a string of springs.
      for (let i = 0; i < wave.length; i++) {
        const left = wave[i - 1] ?? wave[i]!;
        const right = wave[i + 1] ?? wave[i]!;
        speed[i]! += (-wave[i]! * 0.012 + (left + right - 2 * wave[i]!) * 0.16) * k;
        speed[i]! *= 0.965 ** k;
      }
      for (let i = 0; i < wave.length; i++)
        wave[i] = Math.max(-34, Math.min(34, wave[i]! + speed[i]! * k));

      for (const b of bubbles) {
        b.r += (b.full - b.r) * 0.012 * k;
        b.vy -= (0.008 + b.r * 0.0011) * k;
        b.vx += (Math.random() - 0.5) * 0.05 * k;
        if (pointer.on) {
          const dx = b.x - pointer.x;
          const dy = b.y - pointer.y;
          const d = Math.hypot(dx, dy) || 1;
          const reach = b.r + 90;
          if (d < reach) {
            const push = (1 - d / reach) * 1.5 * k;
            b.vx += (dx / d) * push + pointer.vx * 0.035;
            b.vy += (dy / d) * push + pointer.vy * 0.035;
          }
        }
        b.vx *= 0.94 ** k;
        b.vy *= 0.94 ** k;
        b.x += b.vx * k;
        b.y += b.vy * k;
        if (b.x < b.r) [b.x, b.vx] = [b.r, Math.abs(b.vx) * 0.5];
        if (b.y > h + b.full) b.y = h + b.full;
        // The text is solid: bubbles find their way around it.
        for (const r of rocks) {
          const nx = Math.max(r.left, Math.min(r.right, b.x));
          const ny = Math.max(r.top, Math.min(r.bottom, b.y));
          const dx = b.x - nx;
          const dy = b.y - ny;
          const d = Math.hypot(dx, dy);
          const min = b.r + 7;
          if (d >= min) continue;
          if (d < 0.5) b.y = r.top - min;
          else {
            b.x = nx + (dx / d) * min;
            b.y = ny + (dy / d) * min;
          }
        }
      }
      // 3 rounds of pushing apart are enough for a tight foam.
      for (let round = 0; round < 3; round++)
        for (let i = 0; i < bubbles.length; i++)
          for (let j = i + 1; j < bubbles.length; j++) {
            const a = bubbles[i]!;
            const b = bubbles[j]!;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const min = a.r + b.r + 2;
            if (Math.abs(dx) > min || Math.abs(dy) > min) continue;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d >= min) continue;
            const share = (b.r * b.r) / (a.r * a.r + b.r * b.r);
            const push = (min - d) * 0.5;
            a.x -= (dx / d) * push * share;
            a.y -= (dy / d) * push * share;
            b.x += (dx / d) * push * (1 - share);
            b.y += (dy / d) * push * (1 - share);
          }
      for (const b of bubbles) {
        // After the pushing, so that no bubble is ever drawn past the scale.
        if (b.x > wall - b.r) [b.x, b.vx] = [wall - b.r, -Math.abs(b.vx) * 0.5];
        const roof = surface(b.x);
        if (b.y - b.r >= roof) continue;
        // It rests under the skin for a while, and then it breaks.
        b.y = roof + b.r;
        b.vy *= 0.3;
        b.life += dt;
        if (live && b.life > 0.8 + b.full * 0.05) {
          splash(b.x, 0.5 + b.r * 0.05);
          Object.assign(b, born(false));
        }
      }
    }

    function draw() {
      g.clearRect(0, 0, w, h);
      const edge: [number, number][] = wave.map((_, i) => [i * STEP, top() + wave[i]!]);
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, edge[0]![1]);
      for (let i = 0; i < edge.length - 1; i++) {
        const [x, y] = edge[i]!;
        const [nx, ny] = edge[i + 1]!;
        g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      g.lineTo(w, h);
      g.closePath();
      g.fillStyle = mustard;
      g.fill();
      for (const b of bubbles) {
        g.beginPath();
        g.arc(b.x, b.y, Math.max(0.5, b.r), 0, 7);
        g.fillStyle = `color-mix(in srgb, ${milk} 34%, ${mustard})`;
        g.fill();
        g.lineWidth = b.r > 24 ? 2.5 : 1.75;
        g.strokeStyle = rye;
        g.stroke();
        if (b.r > 11) {
          g.beginPath();
          g.arc(b.x, b.y, b.r * 0.68, 3.5, 4.4);
          g.lineWidth = Math.max(2, b.r * 0.09);
          g.strokeStyle = milk;
          g.lineCap = 'round';
          g.stroke();
        }
      }
      // The word floats, and the part above the surface has another color.
      jar.style.setProperty('--surface', `${top().toFixed(1)}px`);
      const rect = word.getBoundingClientRect();
      const base = jar.getBoundingClientRect();
      const x0 = rect.left - base.left;
      const y0 = rect.top - base.top;
      const points = ['0 -40px'];
      for (let x = 0; x <= rect.width + STEP; x += STEP)
        points.push(`${x}px ${(surface(x0 + x) - y0).toFixed(1)}px`);
      points.push(`${rect.width + STEP}px -40px`);
      dry.style.clipPath = `polygon(${points.join(',')})`;
    }

    const loop = (time: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(0.034, (time - last) / 1000 || 0.016);
      last = time;
      move(dt);
      draw();
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (calm.matches) {
        shown = goal.current;
        draw();
      } else if (visible && !document.hidden) {
        last = 0;
        frame = requestAnimationFrame(loop);
      }
    };

    const at = (e: PointerEvent) => {
      const rect = jar.getBoundingClientRect();
      const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
      if (pointer.on) {
        pointer.vx = Math.max(-40, Math.min(40, x - pointer.x));
        pointer.vy = Math.max(-40, Math.min(40, y - pointer.y));
        const roof = surface(x);
        if ((pointer.y - roof) * (y - roof) < 0) splash(x, pointer.vy * 0.16);
      }
      [pointer.x, pointer.y, pointer.on] = [x, y, true];
    };
    const off = () => {
      pointer.on = false;
      pointer.vx = pointer.vy = 0;
    };

    size();
    jar.classList.add('jar-live');
    const observer = new ResizeObserver(() => {
      size();
      if (calm.matches) draw();
    });
    observer.observe(jar);
    const eye = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      start();
    });
    eye.observe(jar);
    jar.addEventListener('pointermove', at);
    jar.addEventListener('pointerdown', at);
    jar.addEventListener('pointerleave', off);
    jar.addEventListener('pointerup', off);
    jar.addEventListener('level', start);
    document.addEventListener('visibilitychange', start);
    calm.addEventListener('change', start);
    void document.fonts.ready.then(() => {
      w = 0;
      size();
    });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      eye.disconnect();
      jar.removeEventListener('pointermove', at);
      jar.removeEventListener('pointerdown', at);
      jar.removeEventListener('pointerleave', off);
      jar.removeEventListener('pointerup', off);
      jar.removeEventListener('level', start);
      document.removeEventListener('visibilitychange', start);
      calm.removeEventListener('change', start);
    };
  }, []);

  const half = Math.ceil(event.wordmark.length / 2) - 1;
  const letters = (
    <>
      <span>{event.wordmark.slice(0, half)}</span>
      <span>{event.wordmark.slice(half)}</span>
    </>
  );
  const marks = [0, 100, 200, 300, event.capacity].filter(
    (m, i, all) => m <= event.capacity && all.indexOf(m) === i && (m === event.capacity || event.capacity - m > 25 || m === 0)
  );
  return (
    <section
      ref={box}
      className='jar'
      style={
        {
          '--surface': `${surfaceAt(level) * 100}%`,
          '--letters': event.wordmark.length
        } as React.CSSProperties
      }
    >
      <div className='jar-still' />
      <canvas ref={canvas} aria-hidden='true' />
      <div className='jar-words'>
        <h1 className='d' aria-label={event.name}>
          {letters}
        </h1>
        <div className='jar-dry d' aria-hidden='true'>
          {letters}
        </div>
      </div>
      {total !== null && (
        <div className='jar-scale' aria-hidden='true'>
          {marks.map((m) => (
            <span key={m} style={{ top: `${surfaceAt(m / event.capacity) * 100}%` }}>
              {m}
            </span>
          ))}
        </div>
      )}
      <div className='jar-info'>{children}</div>
    </section>
  );
}
