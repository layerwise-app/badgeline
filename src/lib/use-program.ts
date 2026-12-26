import { queryOptions } from '@tanstack/react-query';
import { fetchProgram, fetchSite } from './public.functions';

export const programQuery = queryOptions({
  queryKey: ['program'],
  queryFn: () => fetchProgram(),
  staleTime: 30_000
});
export const siteQuery = queryOptions({
  queryKey: ['site'],
  queryFn: () => fetchSite(),
  staleTime: 30_000
});
