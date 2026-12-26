import { event } from '~/event.config';
import { culture, cultureSvg } from './culture';
import { eventDates } from './time';

/** Draws the picture to share: the culture, the name, and the event. */
export async function sharePictureOf(
  name: string,
  sessions: { id: string; topic?: string | null }[]
): Promise<Blob> {
  const c = culture(name, sessions);
  const { colors, fonts } = event;
  const ground = c.agar === 'mustard' ? 'beet' : 'mustard';
  const ink = ground === 'beet' ? colors.milk : colors.rye;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1350;
  const g = canvas.getContext('2d')!;
  g.fillStyle = colors[ground];
  g.fillRect(0, 0, 1080, 1350);

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cultureSvg(c, colors))}`;
  await image.decode();
  g.drawImage(image, 150, 124, 780, 780);

  const display = (size: number) => `1000 ${size}px "${fonts.display}"`;
  await document.fonts.load(display(100));
  g.fillStyle = ink;
  g.textBaseline = 'alphabetic';
  const fit = (text: string, max: number, width: number) => {
    g.font = display(max);
    return Math.min(max, (max * width) / g.measureText(text).width);
  };
  const words = name.toUpperCase().split(' ');
  // The most even split into 2 lines.
  let lines = [name.toUpperCase()];
  if (words.length > 1) {
    const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
    lines = splits.sort((a, b) => Math.max(a[0]!.length, a[1]!.length) - Math.max(b[0]!.length, b[1]!.length))[0]!;
  }
  const size = Math.min(...lines.map((l) => fit(l, 210, 980)));
  g.font = display(size);
  lines.forEach((l, i) => g.fillText(l, 50, 1235 - (lines.length - 1 - i) * size * 0.78));
  g.font = `700 34px "${fonts.body}"`;
  g.fillText(`I’m going to ${event.name}`, 50, 90);
  g.fillText(`${eventDates}, ${event.venue.city}`, 50, 1300);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No picture'))), 'image/png')
  );
}
