import { createFileRoute } from '@tanstack/react-router';
import { questions } from '~/content/questions';
import { event } from '~/event.config';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/_site/questions')({
  head: () =>
    seo({
      title: `Questions: ${event.name}`,
      description:
        'What it costs, how waiting lists work, what to bring, and whether you will smell of cheese. 14 questions with answers.',
      path: '/questions',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: questions.map((q) => ({
          '@type': 'Question',
          name: q.q,
          acceptedAnswer: { '@type': 'Answer', text: q.a }
        }))
      }
    }),
  component: () => (
    <div className='on-mustard'>
      <header className='page-head'>
        <h1>Questions</h1>
        <p style={{ paddingBottom: 26 }}>
          {questions.length} of them, with answers. For the next one, write to{' '}
          <a className='link' href={`mailto:${event.contactEmail}`}>
            {event.contactEmail}
          </a>
          .
        </p>
      </header>
      <div className='faq'>
        {questions.map((q, i) => (
          <details key={q.id} id={q.id} open={i < 2}>
            <summary>{q.q}</summary>
            <p>{q.a}</p>
          </details>
        ))}
      </div>
    </div>
  )
});
