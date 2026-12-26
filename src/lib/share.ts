import manifest from '~/content/share-manifest.json';
import { hash } from './rng';

/**
 * The share picture of a page, made by `pnpm share-pictures`. The manifest
 * remembers what each picture says. After an edit in the dashboard the text no
 * longer matches, and the page uses the picture of the event instead.
 */
export const shareKey = (...parts: string[]) => hash(parts.join('|')).toString(36);

export function sharePicture(kind: 'session' | 'speaker', id: string, key: string) {
  return (manifest as Record<string, string>)[`${kind}-${id}`] === key
    ? `/og/${kind}-${id}.jpg`
    : undefined;
}
