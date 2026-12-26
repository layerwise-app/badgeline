import { createFileRoute } from '@tanstack/react-router';
import { sitemapPaths, siteUrl } from '~/lib/site';
import { getProgram } from '~/server/program.server';

/** The fixed pages, and 1 for each session and speaker in the database. */
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const { sessions, speakers } = await getProgram();
        const urls = [
          ...sitemapPaths,
          ...sessions.filter((s) => s.kind !== 'break').map((s) => `/sessions/${s.id}`),
          ...speakers.map((s) => `/speakers/${s.id}`)
        ]
          .map((path) => `  <url><loc>${escapeXml(siteUrl(path))}</loc></url>`)
          .join('\n');
        return new Response(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
          { headers: { 'content-type': 'application/xml; charset=utf-8' } }
        );
      }
    }
  }
});

const escapeXml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
