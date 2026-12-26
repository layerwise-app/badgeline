import { env } from 'cloudflare:workers';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { db } from '~/db';
import * as schema from '~/db/schema';
import { sendAuthEmail } from '~/lib/auth-email';
import { roleOf } from '~/server/team.server';

/**
 * Only the team signs in, with a code sent by email. Owners come from
 * `src/event.config.ts` and everyone else from an accepted invitation. There
 * is no open sign-up: an account is only made for an address with a role.
 */
export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL || undefined,
  secret: env.BETTER_AUTH_SECRET || undefined,
  advanced: {
    ipAddress: { disableIpTracking: true },
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
      partitioned: true
    }
  },
  database: drizzleAdapter(db, { provider: 'sqlite', schema }),
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ((await roleOf(user.email)) ? undefined : false)
      }
    }
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      // The sign-in email says 5 minutes.
      expiresIn: 300,
      allowedAttempts: 5,
      async sendVerificationOTP({ email, otp, type }) {
        // The page says the same either way, so nobody learns who is on the
        // team, and strangers get no email.
        if (!(await roleOf(email))) return;
        await sendAuthEmail({
          email,
          otp,
          type: type === 'change-email' ? 'email-verification' : type
        });
      }
    }),
    admin(),
    // Must be the last plugin so it can attach Set-Cookie to responses.
    tanstackStartCookies()
  ]
});
