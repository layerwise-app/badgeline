/**
 * Everything that makes this site YOUR event is in this file: names, dates,
 * places, colors, fonts, capacity, tickets, the form, and which parts are on.
 * The program itself starts in `src/content/`.
 */

export type RoomConfig = {
  id: string;
  name: string;
  /** Shown where space is tight, such as badges. */
  short: string;
  kind: 'stage' | 'kitchen' | 'yard';
  /** Block color on the program. The day sets the ground, the room the block. */
  color: ColorName;
  places: number;
  about: string;
};
export type ColorName = 'rye' | 'beet' | 'mustard' | 'pickle' | 'milk';
export type TicketType = {
  id: string;
  name: string;
  note: string;
  /** Dates this ticket opens the door on. Leave it out for every day. */
  days?: string[];
};
export type FormQuestion = {
  id: 'diet' | 'access';
  label: string;
  help: string;
  options: { id: string; label: string }[];
  /** Label of the free-text line under the options. */
  other: string;
};
export type EventConfig = typeof event;

const ticketTypes: TicketType[] = [
  { id: 'regular', name: 'Regular', note: 'For anyone who eats.' },
  {
    id: 'student',
    name: 'Student',
    note: 'Any school, any age. Bring proof that you study.'
  },
  {
    id: 'speaker',
    name: 'Speaker',
    note: 'For people on the program and their crew.'
  }
];

const questions: FormQuestion[] = [
  {
    id: 'diet',
    label: 'What should the kitchen know?',
    help: 'Breakfast, lunch, and coffee are included on both days.',
    options: [
      { id: 'vegetarian', label: 'Vegetarian' },
      { id: 'vegan', label: 'Vegan' },
      { id: 'gluten-free', label: 'Gluten-free' },
      { id: 'dairy-free', label: 'Dairy-free' },
      { id: 'nut-allergy', label: 'Nut allergy' },
      { id: 'halal', label: 'Halal' },
      { id: 'kosher', label: 'Kosher' },
      { id: 'no-alcohol', label: 'No alcohol' }
    ],
    other: 'Anything else about food'
  },
  {
    id: 'access',
    label: 'What would make the 2 days work for you?',
    help: 'Only the organizers and the door team see this.',
    options: [
      { id: 'step-free', label: 'Step-free route' },
      { id: 'seat', label: 'A kept seat near the front' },
      { id: 'captions', label: 'Seat with a view of the captions' },
      { id: 'asl', label: 'ASL interpreter' },
      { id: 'quiet', label: 'Quiet room' },
      { id: 'companion', label: 'I come with a companion' }
    ],
    other: 'Anything else about access'
  }
];

const rooms: RoomConfig[] = [
  {
    id: 'beamhouse',
    name: 'Beamhouse',
    short: 'Beam',
    kind: 'stage',
    color: 'beet',
    places: 340,
    about:
      'The big hall on the ground floor, where hides were once soaked and scraped. Now it holds 340 chairs and the main stage.'
  },
  {
    id: 'loft',
    name: 'Drying Loft',
    short: 'Loft',
    kind: 'stage',
    color: 'milk',
    places: 140,
    about:
      'Up 1 floor by elevator or stairs. Leather hung here to dry, so the windows are tall and the air is good.'
  },
  {
    id: 'kitchen',
    name: 'Vat Kitchen',
    short: 'Kitchen',
    kind: 'kitchen',
    color: 'rye',
    places: 24,
    about:
      'A working kitchen between the old brick vats, with 6 benches, 2 of them at seated height.'
  },
  {
    id: 'yard',
    name: 'Tan Yard',
    short: 'Yard',
    kind: 'yard',
    color: 'mustard',
    places: 360,
    about:
      'The covered courtyard. Breakfast, lunch, coffee, and the long dinner table are here.'
  }
];

export const event = {
  name: 'Ferment 2027',
  /** The big word on the home page, and the year beside it. */
  wordmark: 'Ferment',
  edition: '2027',
  tagline: '2 days about bread, cheese, beer, pickles, and who does the work.',
  description:
    'Ferment 2027 is a 2-day conference about bread, cheese, beer, pickles, and the microbes behind them. May 14 and 15, 2027, in a former tannery in Milwaukee.',
  organizer: 'The Ferment Society',
  /** Shown to people who need a human. */
  contactEmail: 'hello@ferment.example',

  /** IANA time zone of the venue. Every time on the site is shown in it. */
  timeZone: 'America/Chicago',
  /** Said in words next to times. */
  timeZoneName: 'Central Time (Milwaukee)',
  /** Local dates and hours. `ground` is the color of that day. */
  days: [
    {
      date: '2027-05-14',
      name: 'Friday',
      ground: 'mustard' as ColorName,
      opens: '08:30',
      closes: '22:00'
    },
    {
      date: '2027-05-15',
      name: 'Saturday',
      ground: 'pickle' as ColorName,
      opens: '08:45',
      closes: '17:30'
    }
  ],

  venue: {
    name: 'The Old Barkhouse Tannery',
    street: '611 South Barkhouse Street',
    city: 'Milwaukee',
    region: 'WI',
    postalCode: '53204',
    country: 'US'
  },
  rooms,

  /** People the building holds. The database never lets in 1 more. */
  capacity: 340,
  maxGroup: 5,
  /** Registration closes by itself when the event starts. */
  ticketTypes,
  questions,

  /** Names of the doors that door staff can stand at. */
  doors: ['Front door', 'Yard door'],

  /**
   * Flat colors of the site. Text colors are chosen to pass 4.5:1 on them:
   * milk on rye and beet, rye on mustard, pickle, and milk.
   */
  colors: {
    rye: '#2e1a10',
    beet: '#a3123f',
    mustard: '#e9ae1b',
    pickle: '#8fa83a',
    milk: '#fbf9f2'
  } satisfies Record<ColorName, string>,
  /** Family names. The files are loaded in `src/styles/design-system.css`. */
  fonts: {
    display: 'Sofia Sans Extra Condensed Variable',
    body: 'Schibsted Grotesk Variable'
  },

  /** Which parts are on. */
  parts: {
    registration: true,
    /** The total on the home page, rounded down to the nearest 10. */
    publicTotal: true,
    waitingLists: true,
    /** The public, read-only sample dashboard at /demo. */
    demo: true,
    /**
     * Fills an empty database once with 312 made-up registrations, so the jar,
     * the full workshops, and the dashboard have something to show. An owner
     * removes them under Setup. No email is ever sent to them.
     * Set this to false before your own event.
     */
    samplePeople: true
  },

  email: {
    /** App emails per day, counted in the database in the event's time zone. */
    perDay: 100,
    /** Of those, this many are kept for tickets and never go to announcements. */
    keptForTickets: 20
  },

  /**
   * These people run the event and can invite others. They sign in with a code
   * sent to this address. Replace the sample address with your own.
   */
  owners: ['owner@ferment.example']
};

export type RoomId = string;
export const dayByDate = (date: string) =>
  event.days.find((d) => d.date === date);
export const roomById = (id: string) => event.rooms.find((r) => r.id === id);
export const ticketTypeById = (id: string) =>
  event.ticketTypes.find((t) => t.id === id);
