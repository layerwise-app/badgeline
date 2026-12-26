/** Splits a name into lines and finds the largest type that fits a box. */
export function fitName(
  name: string,
  width: number,
  height: number,
  measure: (text: string) => number,
  { max = Infinity, lead = 0.8 } = {}
): { lines: string[]; size: number } {
  // A hyphen is a place to break too, without a space after it.
  const words = name.trim().split(/\s+|(?<=-)(?=\S)/).filter(Boolean);
  const join = (a: string, b: string) => (a.endsWith('-') ? a + b : `${a} ${b}`);
  if (!words.length) return { lines: [''], size: 0 };
  let best = { lines: [words.reduce(join)], size: 0 };
  // Try every way to break the words into up to 4 lines.
  const breaks = Math.min(words.length - 1, 9);
  for (let mask = 0; mask < 1 << breaks; mask++) {
    const lines = [words[0]!];
    for (let i = 1; i < words.length; i++) {
      if (i <= breaks && mask & (1 << (i - 1))) lines.push(words[i]!);
      else lines[lines.length - 1] = join(lines.at(-1)!, words[i]!);
    }
    if (lines.length > 4) continue;
    const widest = Math.max(...lines.map(measure));
    const size = Math.min(width / widest, height / (lines.length * lead), max);
    if (size > best.size * 1.001) best = { lines, size };
  }
  return best;
}

/** Width of a text in the display face, for type of size 1. */
export function measureWith(family: string) {
  const g = document.createElement('canvas').getContext('2d')!;
  g.font = `1000 100px '${family}'`;
  return (text: string) => g.measureText(text.toUpperCase()).width / 100;
}
