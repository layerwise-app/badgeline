import { createFileRoute } from '@tanstack/react-router';
import { Portrait } from '~/components/site/Photo';
import { SessionList } from '~/components/site/SessionList';
import { event } from '~/event.config';
import { fetchSpeaker } from '~/lib/public.functions';
import { shareKey, sharePicture } from '~/lib/share';
import { siteUrl } from '~/lib/site';
import { seo } from '~/utils/seo';
import { hash } from '~/lib/rng';

export const Route = createFileRoute('/_site/speakers/$id')({
  loader: ({ params }) => fetchSpeaker({ data: params.id }),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const p = loaderData.speaker;
    return seo({
      title: `${p.name}, ${p.role}: ${event.name}`,
      description: `${p.bio.split(/(?<=\.)\s/)[0]} At ${event.name}: ${loaderData.sessions.map((s) => s.title).join(', ')}.`.slice(0, 200),
      path: `/speakers/${p.id}`,
      image: sharePicture('speaker', p.id, shareKey(p.name, p.role)),
      imageAlt: `${p.name}, ${p.role}, at ${event.name}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: p.name,
        jobTitle: p.role,
        image: p.photo ? siteUrl(`/photos/people/${p.photo}-720.webp`) : undefined,
        performerIn: { '@type': 'Event', name: event.name, url: siteUrl('/') }
      }
    });
  },
  component: SpeakerPage
});

function SpeakerPage() {
  const { speaker: p, sessions } = Route.useLoaderData();
  return (
    <article className='who'>
      <Portrait
        photo={p.photo}
        alt={p.photoAlt}
        index={hash(p.id) % 2}
        sizes='(min-width: 900px) 46vw, 100vw'
        className='who-photo'
        eager
      />
      <div className='who-text'>
        <h1 aria-label={p.name}>
          {p.name.split(' ').map((word) => (
            <span key={word}>{word}</span>
          ))}
        </h1>
        <p className='who-role'>
          {p.role}
          <br />
          {p.place}
        </p>
        <div className='who-bio'>
          {p.bio.split(/\n{2,}/).map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        </div>
        <h2>On the program</h2>
        <SessionList list={sessions} />
      </div>
    </article>
  );
}
