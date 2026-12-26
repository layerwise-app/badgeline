import type { RoomId } from '~/event.config';

export const topics = [
  { id: 'bread', name: 'Bread' },
  { id: 'cheese', name: 'Cheese' },
  { id: 'beer', name: 'Beer' },
  { id: 'pickles', name: 'Pickles' },
  { id: 'microbes', name: 'Microbes' }
] as const;
export type TopicId = (typeof topics)[number]['id'];

export const levels = [
  { id: 'everyone', name: 'Everyone' },
  { id: 'home', name: 'Home makers' },
  { id: 'pro', name: 'Working pros' }
] as const;
export type LevelId = (typeof levels)[number]['id'];

export const kinds = [
  { id: 'talk', name: 'Talk' },
  { id: 'panel', name: 'Panel' },
  { id: 'workshop', name: 'Workshop' },
  { id: 'dinner', name: 'Dinner' },
  { id: 'break', name: 'Break' }
] as const;
export type KindId = (typeof kinds)[number]['id'];

export type SpeakerFile = {
  id: string;
  name: string;
  role: string;
  place: string;
  /** File name in `public/photos/people/`, without the size and extension. */
  photo: string;
  photoAlt: string;
  bio: string;
};

export type SessionFile = {
  id: string;
  kind: KindId;
  title: string;
  summary?: string;
  /** 60 to 140 words. Leave a blank line between paragraphs. */
  description?: string;
  topic?: TopicId;
  level?: LevelId;
  room: RoomId;
  /** Local date and times at the venue. */
  day: string;
  from: string;
  to: string;
  speakers?: string[];
  /** Leave it out when anyone can walk in. */
  seats?: number;
  /** File name in `public/photos/`, without the size and extension. */
  photo?: string;
};
