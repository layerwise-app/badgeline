import { photos } from '~/content/photos';
import { cn } from '~/lib/utils';

const WIDTHS = [480, 960, 1600];

/** A photo from `public/photos/`, cropped around its focal point. */
export function Photo({
  name,
  sizes,
  className,
  eager,
  alt
}: {
  name: string;
  /** How wide it is on screen, like `(min-width: 900px) 50vw, 100vw`. */
  sizes: string;
  className?: string;
  eager?: boolean;
  /** Pass '' when the picture repeats what the text says. */
  alt?: string;
}) {
  const photo = photos[name];
  if (!photo) return null;
  return (
    <img
      className={cn('photo', className)}
      src={`/photos/${name}-960.webp`}
      srcSet={WIDTHS.map((w) => `/photos/${name}-${w}.webp ${w}w`).join(', ')}
      sizes={sizes}
      width={960}
      height={Math.round(960 / photo.ratio)}
      alt={alt ?? photo.alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding='async'
      style={{ objectPosition: photo.focus }}
    />
  );
}

const grounds = ['mustard', 'pickle', 'beet', 'milk', 'rye'] as const;

export function Portrait({
  photo,
  alt,
  index,
  sizes,
  className,
  eager
}: {
  photo: string;
  alt: string;
  /** Picks the flat color behind the person. */
  index: number;
  sizes: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    <span className={cn('duo', `on-${grounds[index % 4]}`, className)}>
      {photo && (
        <img
          src={`/photos/people/${photo}-320.webp`}
          srcSet={`/photos/people/${photo}-320.webp 320w, /photos/people/${photo}-720.webp 720w`}
          sizes={sizes}
          width={320}
          height={400}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding='async'
        />
      )}
    </span>
  );
}
