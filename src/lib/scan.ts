/**
 * Reads codes from the camera or from a picture. Uses the browser's own
 * BarcodeDetector where it exists, and the bundled jsQR elsewhere (Safari).
 */
type Detector = { detect: (image: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorClass = {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats: () => Promise<string[]>;
};

let native: Promise<Detector | null> | undefined;
const nativeDetector = () =>
  (native ??= (async () => {
    const Class = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
    try {
      if (Class && (await Class.getSupportedFormats()).includes('qr_code'))
        return new Class({ formats: ['qr_code'] });
    } catch {
      // Falls through to the bundled reader.
    }
    return null;
  })());

let bundled: Promise<typeof import('jsqr').default> | undefined;
const reader = () => (bundled ??= import('jsqr').then((m) => m.default));

/** Loads the reader early, so it is there when the network isn't. */
export async function prepareReader() {
  if (!(await nativeDetector())) await reader();
}

const canvas = () => document.createElement('canvas');
let shared: HTMLCanvasElement | undefined;

async function readBundled(source: CanvasImageSource, w: number, h: number, max: number) {
  const jsqr = await reader();
  const scale = Math.min(1, max / Math.max(w, h));
  const c = (shared ??= canvas());
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(source, 0, 0, c.width, c.height);
  const { data } = g.getImageData(0, 0, c.width, c.height);
  return jsqr(data, c.width, c.height, { inversionAttempts: 'dontInvert' })?.data ?? '';
}

/** 1 look at the camera. Empty when there is no code. */
export async function readFrame(video: HTMLVideoElement) {
  if (video.readyState < 2 || !video.videoWidth) return '';
  const detector = await nativeDetector();
  if (detector) {
    try {
      return (await detector.detect(video))[0]?.rawValue ?? '';
    } catch {
      native = Promise.resolve(null);
    }
  }
  return readBundled(video, video.videoWidth, video.videoHeight, 640);
}

/** A code from a picture, such as a screenshot of a ticket. */
export async function readPicture(file: Blob) {
  const image = await createImageBitmap(file);
  try {
    const detector = await nativeDetector();
    if (detector) {
      const [hit] = await detector.detect(image).catch(() => []);
      if (hit) return hit.rawValue;
    }
    for (const max of [1000, 600, 1800]) {
      const text = await readBundled(image, image.width, image.height, max);
      if (text) return text;
    }
    return '';
  } finally {
    image.close();
  }
}
