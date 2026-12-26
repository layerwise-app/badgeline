import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex
} from 'drizzle-orm/sqlite-core';

// Better Auth tables. After adding an auth plugin, run
// `pnpm run auth:generate --yes`, copy only its new tables and columns from the
// generated `auth-schema.ts` into this section, then delete that file.

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' })
    .notNull()
    .default(false),
  image: text('image'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .$defaultFn(() => new Date()),
  role: text('role'),
  banned: integer('banned', { mode: 'boolean' }).default(false),
  banReason: text('ban_reason'),
  banExpires: integer('ban_expires', { mode: 'timestamp' })
});

export const session = sqliteTable('session', {
  id: text('id').primaryKey(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  impersonatedBy: text('impersonated_by')
});

export const account = sqliteTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: integer('access_token_expires_at', {
    mode: 'timestamp'
  }),
  refreshTokenExpiresAt: integer('refresh_token_expires_at', {
    mode: 'timestamp'
  }),
  scope: text('scope'),
  password: text('password'),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
});

export const verification = sqliteTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: integer('expires_at', { mode: 'timestamp' }).notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).$defaultFn(
    () => new Date()
  ),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).$defaultFn(
    () => new Date()
  )
});

// ---------------------------------------------------------------------------
// Badgeline tables. Times are UTC milliseconds since 1970.
// ---------------------------------------------------------------------------

export const room = sqliteTable('room', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  sort: integer('sort').notNull().default(0)
});

export const speaker = sqliteTable('speaker', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  place: text('place').notNull().default(''),
  bio: text('bio').notNull(),
  photo: text('photo').notNull().default(''),
  photoAlt: text('photo_alt').notNull().default('')
});

export const programSession = sqliteTable(
  'program_session',
  {
    id: text('id').primaryKey(),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    description: text('description').notNull().default(''),
    topic: text('topic'),
    level: text('level').notNull().default('everyone'),
    roomId: text('room_id')
      .notNull()
      .references(() => room.id),
    startsAt: integer('starts_at').notNull(),
    endsAt: integer('ends_at').notNull(),
    /** Null means anyone with a ticket can walk in. */
    seats: integer('seats'),
    photo: text('photo').notNull().default(''),
    link: text('link').notNull().default(''),
    linkLabel: text('link_label').notNull().default(''),
    updatedAt: integer('updated_at').notNull().default(0)
  },
  (t) => [index('program_session_starts_idx').on(t.startsAt)]
);

export const sessionSpeaker = sqliteTable(
  'session_speaker',
  {
    sessionId: text('session_id')
      .notNull()
      .references(() => programSession.id, { onDelete: 'cascade' }),
    speakerId: text('speaker_id')
      .notNull()
      .references(() => speaker.id, { onDelete: 'cascade' }),
    sort: integer('sort').notNull().default(0)
  },
  (t) => [
    primaryKey({ columns: [t.sessionId, t.speakerId] }),
    index('session_speaker_speaker_idx').on(t.speakerId)
  ]
);

export const registration = sqliteTable(
  'registration',
  {
    /** Counts up, so it is also the order of the waiting list. */
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    groupId: text('group_id').notNull(),
    /** 128 random bits: opens the ticket page. Never sent to the dashboard. */
    token: text('token').notNull().unique(),
    /** 128 other random bits: the only thing inside the code at the door. */
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    badgeName: text('badge_name').notNull(),
    /** Null when a guest shares the address of the person who registered them. */
    email: text('email'),
    contactEmail: text('contact_email').notNull(),
    ticketType: text('ticket_type').notNull(),
    status: text('status', {
      enum: ['confirmed', 'waiting', 'canceled']
    }).notNull(),
    /**
     * Set when the address already had a ticket. The row behaves like a normal
     * ticket for the person who filled in the form, but holds no place, shows
     * up nowhere, and its code opens the door as the first ticket.
     */
    shadowOf: text('shadow_of'),
    diet: text('diet', { mode: 'json' }).$type<string[]>().notNull(),
    dietNote: text('diet_note').notNull().default(''),
    access: text('access', { mode: 'json' }).$type<string[]>().notNull(),
    accessNote: text('access_note').notNull().default(''),
    notes: text('notes').notNull().default(''),
    source: text('source').notNull().default('site'),
    sample: integer('sample', { mode: 'boolean' }).notNull().default(false),
    printedAt: integer('printed_at'),
    canceledAt: integer('canceled_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull()
  },
  (t) => [
    uniqueIndex('registration_email_live_idx')
      .on(t.email)
      .where(
        sql`email IS NOT NULL AND status <> 'canceled' AND shadow_of IS NULL`
      ),
    index('registration_status_idx').on(t.status, t.shadowOf),
    index('registration_group_idx').on(t.groupId)
  ]
);

export const choice = sqliteTable(
  'choice',
  {
    /** Counts up, so it is also the order of a workshop's waiting list. */
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    registrationId: text('registration_id')
      .notNull()
      .references(() => registration.id, { onDelete: 'cascade' }),
    sessionId: text('session_id')
      .notNull()
      .references(() => programSession.id, { onDelete: 'cascade' }),
    /** `going` is for sessions without a seat limit. */
    state: text('state', { enum: ['going', 'seat', 'waiting'] }).notNull(),
    /** Copies whether the registration is a shadow, so counts stay fast. */
    shadow: integer('shadow', { mode: 'boolean' }).notNull().default(false),
    /** When a seat came from the waiting list. */
    movedUpAt: integer('moved_up_at'),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    uniqueIndex('choice_once_idx').on(t.registrationId, t.sessionId),
    index('choice_session_idx').on(t.sessionId, t.state)
  ]
);

/**
 * Every scan is kept. The earliest scan that wasn't undone is the check-in, so
 * 2 offline doors agree in whatever order they sync.
 */
export const checkIn = sqliteTable(
  'check_in',
  {
    /** Made on the phone, so sending a scan twice stores it once. */
    id: text('id').primaryKey(),
    registrationId: text('registration_id')
      .notNull()
      .references(() => registration.id, { onDelete: 'cascade' }),
    /** `day:2027-05-14` or `session:<id>`. */
    list: text('list').notNull(),
    door: text('door').notNull(),
    scannedAt: integer('scanned_at').notNull(),
    receivedAt: integer('received_at').notNull(),
    staffId: text('staff_id').notNull().default(''),
    undoneAt: integer('undone_at')
  },
  (t) => [index('check_in_list_idx').on(t.list, t.registrationId, t.scannedAt)]
);

export const message = sqliteTable('message', {
  id: text('id').primaryKey(),
  /** `all`, `ticket:<type>`, or `session:<id>`. */
  audience: text('audience').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  createdBy: text('created_by').notNull(),
  createdAt: integer('created_at').notNull()
});

/** The outbox. Everything the app wants to send waits here first. */
export const email = sqliteTable(
  'email',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    id: text('id').notNull().unique(),
    kind: text('kind').notNull(),
    /** Lower goes first: 0 tickets, 1 seats and changes, 5 announcements. */
    priority: integer('priority').notNull(),
    to: text('to_address').notNull(),
    registrationId: text('registration_id'),
    messageId: text('message_id'),
    subject: text('subject').notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    state: text('state', {
      enum: ['queued', 'sending', 'sent', 'failed']
    }).notNull(),
    error: text('error').notNull().default(''),
    claimedAt: integer('claimed_at'),
    sentAt: integer('sent_at'),
    createdAt: integer('created_at').notNull()
  },
  (t) => [
    index('email_state_idx').on(t.state, t.priority, t.seq),
    index('email_message_idx').on(t.messageId)
  ]
);

export const emailDay = sqliteTable('email_day', {
  day: text('day').primaryKey(),
  count: integer('count').notNull()
});

export const setting = sqliteTable('setting', {
  key: text('key').primaryKey(),
  value: text('value').notNull()
});

/** People who may open the dashboard. Owners come from the config file. */
export const member = sqliteTable('member', {
  email: text('email').primaryKey(),
  role: text('role', { enum: ['organizer', 'door'] }).notNull(),
  createdAt: integer('created_at').notNull()
});

export const invitation = sqliteTable('invitation', {
  id: text('id').primaryKey(),
  tokenHash: text('token_hash').notNull().unique(),
  email: text('email').notNull(),
  role: text('role', { enum: ['organizer', 'door'] }).notNull(),
  invitedBy: text('invited_by').notNull(),
  createdAt: integer('created_at').notNull(),
  expiresAt: integer('expires_at').notNull(),
  acceptedAt: integer('accepted_at')
});

export const rateLimit = sqliteTable('rate_limit', {
  /** Hash of the visitor, the action, and a salt that changes every day. */
  key: text('key').primaryKey(),
  count: integer('count').notNull(),
  resetsAt: integer('resets_at').notNull()
});
